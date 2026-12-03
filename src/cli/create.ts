import { cp, mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RAPIDO_ROOT, readRapidoPackage } from "./package-info.js";

/**
 * The directory of the default template.
 *
 * This module is at `src/cli/` in the tests and at `dist/cli/` in the package. The
 * template is at `templates/default/` in the package root, so both paths are the same.
 */
export const DEFAULT_TEMPLATE = fileURLToPath(new URL("../../templates/default", import.meta.url));

/**
 * The files of the template with a different name in the new app.
 *
 * npm removes a `.gitignore` file from a published package. So the template holds the
 * file as `gitignore`, and the copy gives it its real name.
 */
const RENAMES: Readonly<Record<string, string>> = { gitignore: ".gitignore" };

/** The command cannot create the app. Nothing was copied. */
export class CreateError extends Error {
  override name = "CreateError";
}

/** The options of {@link createApp}. */
export interface CreateOptions {
  /** The absolute path of the new app directory. */
  dir: string;
  /** The template directory. The default is {@link DEFAULT_TEMPLATE}. The tests change it. */
  template?: string;
  /** The version of Rapido for the dependency. The default is the version in Rapido's `package.json`. */
  version?: string;
  /** The npm name of Rapido for the dependency. The default is the name in Rapido's `package.json`. */
  name?: string;
}

/**
 * Make a valid npm package name from a directory name.
 *
 * npm takes lowercase letters, digits, `-`, `.` and `_`. This function changes each
 * other character to `-`.
 */
export function packageName(dir: string): string {
  const name = path
    .basename(dir)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[._-]+/, "")
    .replace(/-+$/, "");
  return name === "" ? "rapido-app" : name;
}

/** Throw a {@link CreateError} if `dir` is a file or a directory with content. */
async function checkTarget(dir: string): Promise<void> {
  let info;
  try {
    info = await stat(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  if (!info.isDirectory()) {
    throw new CreateError(`The target is a file, not a directory: ${dir}.`);
  }
  const entries = await readdir(dir);
  if (entries.length > 0) {
    throw new CreateError(
      `The target directory is not empty: ${dir}. Give a new directory or an empty directory.`,
    );
  }
}

/**
 * Create a new prototype from the template.
 *
 * The function copies the template to `dir`, gives `.gitignore` its name, and writes
 * the package name and the Rapido dependency into `package.json`. It does not install the
 * dependencies.
 *
 * @throws {CreateError} If `dir` is a file or a directory with content.
 */
export async function createApp(options: CreateOptions): Promise<void> {
  const { dir } = options;
  const template = options.template ?? DEFAULT_TEMPLATE;
  const rapido = readRapidoPackage();
  const version = options.version ?? rapido.version;
  const name = options.name ?? rapido.name;

  await checkTarget(dir);
  await mkdir(dir, { recursive: true });
  await cp(template, dir, {
    recursive: true,
    // A template in a local checkout can hold the output of a dev run.
    filter: (source) => !["node_modules", "dist"].includes(path.basename(source)),
  });

  for (const [from, to] of Object.entries(RENAMES)) {
    const source = path.join(dir, from);
    try {
      await rename(source, path.join(dir, to));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  const pkgFile = path.join(dir, "package.json");
  const pkg = JSON.parse(await readFile(pkgFile, "utf8")) as {
    name?: string;
    dependencies?: Record<string, string>;
  };
  pkg.name = packageName(dir);
  pkg.dependencies = { ...pkg.dependencies, [name]: `^${version}` };
  await writeFile(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);
}

/**
 * Return the source that `npm install` must use while Rapido is not on npm.
 *
 * A private package is not on npm. So the new app must install Rapido from the clone
 * that runs this command. If Rapido is on npm, the function returns `undefined`.
 */
export function localSource(): string | undefined {
  return readRapidoPackage().private ? RAPIDO_ROOT.replace(/[\\/]+$/, "") : undefined;
}

/**
 * Quote a path for a POSIX shell, if it holds a character that the shell reads. A user
 * copies each step into a shell.
 */
function shellQuote(text: string): string {
  return /^[\w./-]+$/.test(text) ? text : `'${text.replace(/'/g, "'\\''")}'`;
}

/**
 * Return the text that tells the user the next steps.
 *
 * @param dir The absolute path of the new app.
 * @param cwd The current directory. The `cd` step uses a path relative to it.
 * @param source The local directory of Rapido, if Rapido is not on npm. The text then
 *   tells the user to install Rapido from that directory.
 */
export function nextSteps(dir: string, cwd: string = process.cwd(), source?: string): string {
  const relative = path.relative(cwd, dir);
  const target = relative === "" ? "." : relative.startsWith("..") ? dir : relative;
  const note =
    source === undefined
      ? ""
      : `
Rapido is not on npm yet, so a plain \`npm install\` fails. Until the first release,
install Rapido from its clone in place of \`npm install\`:
  npm install ${shellQuote(source)}
`;
  return `Rapido created a new prototype in ${dir}.

Next steps:
  cd ${shellQuote(target)}
  npm install
  npm run dev

The dev script runs \`rapido dev\`.
${note}`;
}

import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CliArgsError, parseArgs } from "./args.js";
import { runBuild } from "./commands.js";
import { createApp, CreateError, DEFAULT_TEMPLATE, localSource, nextSteps, packageName } from "./create.js";
import { main } from "./index.js";
import { RAPIDO_ROOT, readRapidoPackage } from "./package-info.js";
import { listFiles } from "./routes/manifest.js";

interface AppPackage {
  name: string;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
}

async function readPackage(dir: string): Promise<AppPackage> {
  return JSON.parse(await readFile(path.join(dir, "package.json"), "utf8")) as AppPackage;
}

let work: string;

beforeEach(async () => {
  work = await mkdtemp(path.join(tmpdir(), "rapido-create-"));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(work, { recursive: true, force: true });
});

describe("parseArgs for create", () => {
  const cwd = path.resolve("/work");

  it("resolves the directory from the current directory", () => {
    expect(parseArgs(["create", "my-app"], cwd)).toEqual({
      kind: "create",
      dir: path.join(cwd, "my-app"),
    });
  });

  it("keeps an absolute directory", () => {
    const dir = path.resolve("/other/app");
    expect(parseArgs(["create", dir], cwd)).toEqual({ kind: "create", dir });
  });

  it("refuses a create command with no directory", () => {
    expect(() => parseArgs(["create"], cwd)).toThrow(CliArgsError);
  });

  it("refuses a second directory", () => {
    expect(() => parseArgs(["create", "a", "b"], cwd)).toThrow(/Unexpected argument: b/);
  });

  it("refuses an option of the other commands", () => {
    expect(() => parseArgs(["create", "a", "--port", "4000"], cwd)).toThrow(/takes no options: --port/);
  });

  it("shows the help for create --help", () => {
    expect(parseArgs(["create", "--help"], cwd)).toEqual({ kind: "help" });
  });
});

describe("packageName", () => {
  it("uses the directory name", () => {
    expect(packageName("/work/my-app")).toBe("my-app");
  });

  it("changes the characters that npm refuses", () => {
    expect(packageName("/work/My Cool App!")).toBe("my-cool-app");
  });

  it("removes a dot or a dash at the start", () => {
    expect(packageName("/work/.hidden")).toBe("hidden");
  });

  it("uses a default name if no valid character remains", () => {
    expect(packageName("/work/!!!")).toBe("rapido-app");
  });
});

describe("createApp", () => {
  it("copies each file of the template and renames gitignore", async () => {
    const dir = path.join(work, "my-app");
    await createApp({ dir });

    const expected = (await listFiles(DEFAULT_TEMPLATE))
      .map((file) => (file === "gitignore" ? ".gitignore" : file))
      .sort();
    expect((await listFiles(dir)).sort()).toEqual(expected);
    expect(expected).toEqual(
      expect.arrayContaining([
        ".gitignore",
        "README.md",
        "models.ts",
        "package.json",
        "pages/index.tsx",
        "scenarios/busy.ts",
        "scenarios/empty.ts",
      ]),
    );
    expect(existsSync(path.join(dir, "gitignore"))).toBe(false);
    expect(await readFile(path.join(dir, ".gitignore"), "utf8")).toContain("node_modules/");
  });

  it("writes the package name and the scoped Rapido dependency into package.json", async () => {
    const dir = path.join(work, "My Proto");
    await createApp({ dir });

    const pkg = await readPackage(dir);
    expect(pkg.name).toBe("my-proto");
    expect(pkg.dependencies).toEqual({ "@kontextmachine/rapido": `^${readRapidoPackage().version}` });
    expect(pkg.scripts).toEqual({ dev: "rapido dev", build: "rapido build" });
  });

  it("uses the name and the version that the caller gives", async () => {
    const dir = path.join(work, "app");
    await createApp({ dir, name: "@example/proto-kit", version: "1.2.3" });
    expect((await readPackage(dir)).dependencies).toEqual({
      "@kontextmachine/rapido": "*",
      "@example/proto-kit": "^1.2.3",
    });
  });

  it("reads the name and the version from the package.json of Rapido", async () => {
    const url = new URL("../../package.json", import.meta.url);
    const pkg = JSON.parse(await readFile(url, "utf8")) as { name: string; version: string };
    expect(readRapidoPackage()).toMatchObject({ name: pkg.name, version: pkg.version });
    expect(pkg.name).toBe("@kontextmachine/rapido");
  });

  it("fills an empty directory that exists", async () => {
    await createApp({ dir: work });
    expect(existsSync(path.join(work, "package.json"))).toBe(true);
    expect((await readPackage(work)).name).toBe(packageName(work));
  });

  it("refuses a directory with content and copies nothing", async () => {
    await writeFile(path.join(work, "notes.txt"), "keep me");

    await expect(createApp({ dir: work })).rejects.toThrow(CreateError);
    await expect(createApp({ dir: work })).rejects.toThrow(/not empty/);
    expect(await readdir(work)).toEqual(["notes.txt"]);
  });

  it("refuses a directory that holds only a dotfile", async () => {
    await mkdir(path.join(work, ".git"));
    await expect(createApp({ dir: work })).rejects.toThrow(/not empty/);
    expect(await readdir(work)).toEqual([".git"]);
  });

  it("refuses a target that is a file", async () => {
    const file = path.join(work, "file");
    await writeFile(file, "");
    await expect(createApp({ dir: file })).rejects.toThrow(/is a file/);
  });

  it("does not install the dependencies", async () => {
    const dir = path.join(work, "app");
    await createApp({ dir });
    expect(existsSync(path.join(dir, "node_modules"))).toBe(false);
  });
});

describe("nextSteps", () => {
  it("tells the user to change to the directory, install and start the dev server", () => {
    const text = nextSteps(path.resolve("/work/my-app"), path.resolve("/work"));
    expect(text).toContain("cd my-app");
    expect(text).toContain("npm install");
    expect(text).toContain("npm run dev");
    expect(text).toContain("rapido dev");
  });

  it("quotes a directory with a space", () => {
    expect(nextSteps(path.resolve("/work/my app"), path.resolve("/work"))).toContain("cd 'my app'");
  });

  it("quotes the shell characters in a directory name", () => {
    const text = nextSteps(path.resolve("/work/a;b $(id) it's"), path.resolve("/work"));
    expect(text).toContain(`cd 'a;b $(id) it'\\''s'`);
  });

  it("adds no note about a local install if Rapido is on npm", () => {
    expect(nextSteps(path.resolve("/work/my-app"), path.resolve("/work"))).not.toContain("not on npm");
  });

  it("tells the user to install Rapido from the clone if Rapido is not on npm", () => {
    const text = nextSteps(path.resolve("/work/my-app"), path.resolve("/work"), "/src/rapido clone");
    expect(text).toContain("not on npm yet");
    expect(text).toContain("npm install '/src/rapido clone'");
  });
});

describe("localSource", () => {
  it("returns the root of this clone while the package is private", () => {
    expect(readRapidoPackage().private).toBe(true);
    expect(localSource()).toBe(RAPIDO_ROOT.replace(/[\\/]+$/, ""));
    expect(existsSync(path.join(localSource() ?? "", "package.json"))).toBe(true);
  });
});

describe("rapido create", () => {
  it("creates the app and prints the next steps", async () => {
    const out = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    const dir = path.join(work, "cli-app");

    expect(await main(["create", dir])).toBe(0);
    expect(existsSync(path.join(dir, "pages", "index.tsx"))).toBe(true);
    const text = out.mock.calls.join("");
    expect(text).toContain("npm install");
    expect(text).toContain(`npm install ${localSource() ?? ""}`);
  });

  it("exits with 1 and a clear error for a directory with content", async () => {
    const err = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    await writeFile(path.join(work, "notes.txt"), "keep me");

    expect(await main(["create", work])).toBe(1);
    expect(err.mock.calls.join("")).toMatch(/rapido: The target directory is not empty/);
    expect(await readdir(work)).toEqual(["notes.txt"]);
  });

  it("creates an app that rapido build bundles", async () => {
    const dir = path.join(work, "built-app");
    await createApp({ dir });

    // The Vite config of Rapido maps the import "@kontextmachine/rapido" to the local
    // runtime. So the new app needs no install, and the build uses this checkout.
    await runBuild({ root: dir, silent: true });

    const outDir = path.join(dir, "dist");
    expect(existsSync(path.join(outDir, "index.html"))).toBe(true);
    const assets = await readdir(path.join(outDir, "assets"));
    expect(assets.some((name) => name.endsWith(".js"))).toBe(true);
    expect(assets.some((name) => name.endsWith(".css"))).toBe(true);
    const js = (
      await Promise.all(
        assets
          .filter((name) => name.endsWith(".js"))
          .map((name) => readFile(path.join(outDir, "assets", name), "utf8")),
      )
    ).join("\n");
    expect(js).toContain("Read the Rapido README");
  }, 60_000);
});

import path from "node:path";
import { parseArgs as parseNodeArgs } from "node:util";
import type { RouterMode } from "./routes/plugin.js";

/** A command that the `rapido` CLI runs. */
export type Command = "dev" | "build";

/** The options of the `rapido` CLI after the parse. */
export type CliArgs =
  | { kind: "help" }
  | { kind: "version" }
  | {
      kind: "create";
      /** The absolute path of the new app directory. */
      dir: string;
    }
  | {
      kind: "command";
      command: Command;
      /** The absolute path of the prototype directory. */
      root: string;
      /** The port of the dev server. Only `dev` uses it. */
      port?: number;
      /** The absolute path of the build output directory. Only `build` uses it. */
      outDir?: string;
      /** The history of the default entry. */
      router?: RouterMode;
      /** The URL path where the app starts. It starts with `/`. */
      base?: string;
      /** `false` if `--no-toolbar` is present. The default entry then hides the scenario toolbar. */
      toolbar?: false;
    };

/** The usage text of the `rapido` CLI. */
export const USAGE = `Usage: rapido <command> [options]
       rapido create <dir>

Commands:
  dev           Start the dev server for the prototype.
  build         Write a production build of the prototype.
  create <dir>  Create a new prototype in <dir>. The directory must be new or empty.

Options:
  --root <dir>     The prototype directory. The default is the current directory.
  --port <number>  The port of the dev server (dev only).
  --out-dir <dir>  The build output directory (build only). The default is <root>/dist.
  --router <mode>  Where the router keeps the location: hash or browser.
                   The default is hash for build and browser for dev.
  --base <path>    The URL path where the app starts, for example /my-proto/.
                   The default is ./ for a hash build and / in other cases.
  --no-toolbar     Hide the scenario toolbar, for example for a demo.
                   The ?scenario=<name> URL parameter still works.
  -h, --help       Show this text.
  -v, --version    Show the version.
`;

/** The parse found a problem in the arguments. */
export class CliArgsError extends Error {
  override name = "CliArgsError";
}

function isCommand(value: string): value is Command {
  return value === "dev" || value === "build";
}

/**
 * Parse the arguments of `rapido create <dir>`.
 *
 * @param rest The positional arguments after `create`.
 * @param values The options. The create command takes none of them.
 */
function parseCreate(rest: readonly string[], values: object, cwd: string): CliArgs {
  const options = Object.keys(values);
  if (options.length > 0) {
    throw new CliArgsError(`The create command takes no options: --${options.join(", --")}.`);
  }
  const [dir, ...extra] = rest;
  if (dir === undefined) throw new CliArgsError("Give the directory of the new prototype: rapido create <dir>.");
  if (extra.length > 0) throw new CliArgsError(`Unexpected argument: ${extra.join(" ")}.`);
  return { kind: "create", dir: path.resolve(cwd, dir) };
}

/**
 * Parse the arguments of the `rapido` CLI.
 *
 * @param argv The arguments after the program name, for example `process.argv.slice(2)`.
 * @param cwd The directory that a relative path starts from.
 * @throws {CliArgsError} If an argument is not valid.
 */
export function parseArgs(argv: readonly string[], cwd: string = process.cwd()): CliArgs {
  let parsed;
  try {
    parsed = parseNodeArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        root: { type: "string" },
        port: { type: "string" },
        "out-dir": { type: "string" },
        router: { type: "string" },
        base: { type: "string" },
        "no-toolbar": { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (error) {
    throw new CliArgsError(error instanceof Error ? error.message : String(error));
  }
  const { values, positionals } = parsed;

  if (values.help === true) return { kind: "help" };
  if (values.version === true) return { kind: "version" };

  const [name, ...rest] = positionals;
  if (name === undefined) throw new CliArgsError("Give a command: dev, build or create.");
  if (name === "create") return parseCreate(rest, values, cwd);
  if (!isCommand(name)) throw new CliArgsError(`Unknown command: ${name}.`);
  if (rest.length > 0) throw new CliArgsError(`Unexpected argument: ${rest.join(" ")}.`);

  const root = path.resolve(cwd, values.root ?? ".");
  const result: CliArgs = { kind: "command", command: name, root };

  if (values.port !== undefined) {
    if (name !== "dev") throw new CliArgsError("Only the dev command takes --port.");
    const port = Number(values.port);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      throw new CliArgsError(`The port must be an integer from 0 to 65535: ${values.port}.`);
    }
    result.port = port;
  }

  if (values["out-dir"] !== undefined) {
    if (name !== "build") throw new CliArgsError("Only the build command takes --out-dir.");
    result.outDir = path.resolve(cwd, values["out-dir"]);
  }

  if (values.router !== undefined) {
    if (values.router !== "hash" && values.router !== "browser") {
      throw new CliArgsError(`The router must be hash or browser: ${values.router}.`);
    }
    result.router = values.router;
  }

  if (values.base !== undefined) {
    // A relative base breaks the asset URLs of a deep link in the browser mode.
    if (!values.base.startsWith("/")) {
      throw new CliArgsError(`The base must start with /: ${values.base}.`);
    }
    result.base = values.base;
  }

  if (values["no-toolbar"] === true) result.toolbar = false;

  return result;
}

#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { VERSION } from "../index.js";
import { CliArgsError, parseArgs, USAGE } from "./args.js";
import { runBuild, runDev } from "./commands.js";
import { createApp, CreateError, localSource, nextSteps } from "./create.js";

/**
 * Run the `rapido` CLI.
 *
 * @param argv The arguments after the program name.
 * @returns The exit code. The dev command keeps the process alive after it returns.
 */
export async function main(argv: readonly string[]): Promise<number> {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    if (error instanceof CliArgsError) {
      process.stderr.write(`rapido: ${error.message}\n\n${USAGE}`);
      return 1;
    }
    throw error;
  }

  switch (args.kind) {
    case "help":
      process.stdout.write(USAGE);
      return 0;
    case "version":
      process.stdout.write(`${VERSION}\n`);
      return 0;
    case "create":
      try {
        await createApp({ dir: args.dir });
      } catch (error) {
        if (error instanceof CreateError) {
          process.stderr.write(`rapido: ${error.message}\n`);
          return 1;
        }
        throw error;
      }
      process.stdout.write(nextSteps(args.dir, process.cwd(), localSource()));
      return 0;
    case "command":
      if (args.command === "dev") {
        await runDev({
          root: args.root,
          port: args.port,
          router: args.router,
          base: args.base,
          toolbar: args.toolbar,
        });
      } else {
        await runBuild({
          root: args.root,
          outDir: args.outDir,
          router: args.router,
          base: args.base,
          toolbar: args.toolbar,
        });
      }
      return 0;
  }
}

function isEntryPoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      process.stderr.write(`rapido: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}

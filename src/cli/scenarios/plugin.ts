import { readdir } from "node:fs/promises";
import path from "node:path";
import { normalizePath, type Plugin } from "vite";
import { PAGE_EXTENSIONS } from "../routes/manifest.js";
import { ENTRY_MODULE } from "../routes/plugin.js";

/** The module that exports the scenarios of the prototype. */
export const SCENARIOS_MODULE = "virtual:rapido/scenarios";

const RESOLVED_SCENARIOS = `\0${SCENARIOS_MODULE}`;

/** The directory of the scenarios, relative to the prototype root. */
export const SCENARIOS_DIR = "scenarios";

/** Return `true` if a file name in `scenarios/` is a scenario file. */
function isScenarioFile(name: string): boolean {
  if (name.startsWith("_") || name.startsWith(".")) return false;
  if (name.endsWith(".d.ts") || /\.(test|spec)\.[jt]sx?$/.test(name)) return false;
  return PAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * List the scenario files of a prototype, sorted by name.
 *
 * Each file directly in `scenarios/` is a scenario file, except a file with a name
 * that starts with `_` or `.`, a test file and a declaration file. Rapido ignores the
 * subdirectories. A missing directory gives an empty list.
 */
export async function listScenarioFiles(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  return entries
    .filter((entry) => entry.isFile() && isScenarioFile(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/**
 * Write the source of `virtual:rapido/scenarios`.
 *
 * The module imports each file, and exports the default exports as `scenarios`.
 *
 * @param files The file names, relative to `dir`.
 * @param dir The absolute path of the `scenarios` directory.
 */
export function generateScenariosModule(files: readonly string[], dir: string): string {
  const lines = files.map(
    (file, index) => `import * as M${String(index)} from ${JSON.stringify(normalizePath(path.join(dir, file)))};`,
  );
  const entries = files.map((file, index) => `  [${JSON.stringify(file)}, M${String(index)}],`);
  lines.push(
    `const files = [\n${entries.join("\n")}\n];`,
    "export const scenarios = files.map(([file, module]) => {",
    "  if (module.default === undefined) {",
    // The message names the file, so the developer can find it.
    "    throw new Error(`scenarios/${file} must export a scenario from defineScenario() as its default export.`);",
    "  }",
    "  return module.default;",
    "});",
    "export default scenarios;",
    "",
  );
  return lines.join("\n");
}

/**
 * Write the parts of `virtual:rapido/entry` that mount the scenarios.
 *
 * @param runtime The absolute path of the scenarios runtime module, or `null` if
 *   the prototype has no scenario.
 * @param toolbar If `true`, the entry also shows the `ScenarioToolbar`. The default is `true`.
 * @returns The import lines, and a function that wraps the app expression in a
 *   `ScenarioProvider`. The wrap gives the `history` of the entry to the
 *   provider, so a flow step can open a page in the browser and the hash modes.
 */
export function scenarioEntryParts(
  runtime: string | null,
  toolbar = true,
): {
  imports: string;
  wrap: (app: string) => string;
} {
  if (runtime === null) return { imports: "", wrap: (app) => app };
  const names = toolbar ? "ScenarioProvider, ScenarioToolbar" : "ScenarioProvider";
  return {
    imports: `import { ${names} } from ${JSON.stringify(normalizePath(runtime))};
import scenarios from ${JSON.stringify(SCENARIOS_MODULE)};
`,
    wrap: (app) =>
      toolbar
        ? `createElement(ScenarioProvider, { scenarios, history }, ${app}, createElement(ScenarioToolbar))`
        : `createElement(ScenarioProvider, { scenarios, history }, ${app})`,
  };
}

/** The options of {@link rapidoScenarios}. */
export interface ScenariosPluginOptions {
  /** The absolute path of the prototype directory. */
  root: string;
}

/**
 * Create the Vite plugin for the scenarios.
 *
 * The plugin generates `virtual:rapido/scenarios` from the files in `<root>/scenarios`.
 */
export function rapidoScenarios(options: ScenariosPluginOptions): Plugin {
  const dir = path.join(options.root, SCENARIOS_DIR);

  return {
    name: "rapido:scenarios",

    resolveId(id) {
      return id === SCENARIOS_MODULE ? RESOLVED_SCENARIOS : null;
    },

    async load(id) {
      if (id !== RESOLVED_SCENARIOS) return null;
      return generateScenariosModule(await listScenarioFiles(dir), dir);
    },

    configureServer(server) {
      // A new or a removed scenario file changes the list. It can also add or remove
      // the ScenarioProvider in the default entry, so reload the whole page. The plugin
      // watches the directory here, not with `addWatchFile` in `load`. In dev mode, Vite
      // adds each watch file to the imports of the module, and a directory is not a module.
      server.watcher.add(dir);
      const update = (file: string) => {
        if (path.dirname(file) !== dir || !isScenarioFile(path.basename(file))) return;
        for (const id of [RESOLVED_SCENARIOS, `\0${ENTRY_MODULE}`]) {
          const module = server.moduleGraph.getModuleById(id);
          if (module !== undefined) server.moduleGraph.invalidateModule(module);
        }
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", update);
      server.watcher.on("unlink", update);
    },
  };
}

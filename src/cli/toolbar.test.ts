import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import { parseArgs, USAGE } from "./args.js";
import { runBuild } from "./commands.js";
import { createViteConfig } from "./config.js";
import { ENTRY_MODULE } from "./routes/plugin.js";
import { scenarioEntryParts } from "./scenarios/plugin.js";

const scenariosFixture = fileURLToPath(new URL("./__fixtures__/scenarios", import.meta.url));
const basicFixture = fileURLToPath(new URL("./__fixtures__/basic", import.meta.url));
const cwd = path.resolve("/work/app");

describe("--no-toolbar", () => {
  it("sets toolbar to false for build and for dev", () => {
    expect(parseArgs(["build", "--no-toolbar"], cwd)).toEqual({
      kind: "command",
      command: "build",
      root: cwd,
      toolbar: false,
    });
    expect(parseArgs(["dev", "--no-toolbar"], cwd)).toEqual({
      kind: "command",
      command: "dev",
      root: cwd,
      toolbar: false,
    });
  });

  it("leaves toolbar out by default", () => {
    expect(parseArgs(["build"], cwd)).not.toHaveProperty("toolbar");
  });

  it("appears in the usage text", () => {
    expect(USAGE).toContain("--no-toolbar");
  });
});

describe("scenarioEntryParts and the toolbar", () => {
  it("shows the toolbar in the ScenarioProvider by default", () => {
    const parts = scenarioEntryParts("/rapido/scenarios/index.ts");
    expect(parts.imports).toContain('import { ScenarioProvider, ScenarioToolbar } from "/rapido/scenarios/index.ts";');
    expect(parts.wrap("app")).toBe(
      "createElement(ScenarioProvider, { scenarios, history }, app, createElement(ScenarioToolbar))",
    );
  });

  it("removes the toolbar if toolbar is false", () => {
    const parts = scenarioEntryParts("/rapido/scenarios/index.ts", false);
    expect(parts.imports).not.toContain("ScenarioToolbar");
    expect(parts.wrap("app")).toBe("createElement(ScenarioProvider, { scenarios, history }, app)");
  });
});

describe("the default entry in rapido dev", () => {
  let server: ViteDevServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  async function entryCode(root: string, toolbar?: boolean): Promise<string> {
    const config = createViteConfig({ root, mode: "development", toolbar });
    server = await createServer({
      ...config,
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false, ws: false },
    });
    const entry = await server.transformRequest(`/${ENTRY_MODULE}`);
    return entry?.code ?? "";
  }

  it("includes the toolbar if the prototype has scenarios", async () => {
    const code = await entryCode(scenariosFixture);
    expect(code).toContain("ScenarioProvider");
    expect(code).toContain("createElement(ScenarioToolbar)");
  }, 60_000);

  it("removes the toolbar for --no-toolbar and keeps the ScenarioProvider", async () => {
    const code = await entryCode(scenariosFixture, false);
    expect(code).toContain("ScenarioProvider");
    expect(code).not.toContain("ScenarioToolbar");
  }, 60_000);

  it("adds no toolbar to a prototype with no scenarios", async () => {
    const code = await entryCode(basicFixture);
    expect(code).not.toContain("ScenarioToolbar");
  }, 60_000);
});

describe("the toolbar in rapido build", () => {
  let outDir: string | undefined;

  afterEach(async () => {
    if (outDir !== undefined) await rm(outDir, { recursive: true, force: true });
    outDir = undefined;
  });

  /** Build the fixture, and return all its files in `assets/` that end with `extension`. */
  async function buildAssets(toolbar: boolean | undefined, extension = ".js"): Promise<string> {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-toolbar-"));
    await runBuild({ root: scenariosFixture, outDir, silent: true, toolbar });
    return readAssets(outDir, extension);
  }

  async function readAssets(dir: string, extension: string): Promise<string> {
    const assets = path.join(dir, "assets");
    const names = (await readdir(assets)).filter((name) => name.endsWith(extension));
    const files = await Promise.all(names.map((name) => readFile(path.join(assets, name), "utf8")));
    return files.join("\n");
  }

  it("puts the toolbar and its styles in the bundle by default", async () => {
    expect(await buildAssets(undefined)).toContain("data-rapido-toolbar");
    // Tailwind scans the toolbar source, so the style sheet holds its classes.
    expect(await readAssets(outDir ?? "", ".css")).toContain("2147483000");
  }, 120_000);

  it("leaves the toolbar out of the bundle for --no-toolbar", async () => {
    const code = await buildAssets(false);
    expect(code).not.toContain("data-rapido-toolbar");
    // The ?scenario= parameter still works, so the bundle keeps its code.
    expect(code).toContain("Rapido: no scenario has the name");
  }, 120_000);
});

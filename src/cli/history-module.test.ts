import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import { runBuild } from "./commands.js";
import { createViteConfig, type ViteConfigOptions } from "./config.js";
import { generateHistoryModule, HISTORY_MODULE } from "./routes/plugin.js";

/** A prototype with its own `index.html` and entry. The entry imports the history module. */
const fixture = fileURLToPath(new URL("./__fixtures__/history", import.meta.url));

/** Read all the JS files in `<outDir>/assets`. */
async function readScripts(outDir: string): Promise<string> {
  const names = (await readdir(path.join(outDir, "assets"))).filter((name) => name.endsWith(".js"));
  const files = await Promise.all(names.map((name) => readFile(path.join(outDir, "assets", name), "utf8")));
  return files.join("\n");
}

describe("generateHistoryModule", () => {
  it("creates one hash history in the hash mode", () => {
    const code = generateHistoryModule("/rapido/router/index.ts", "hash", "/proto/");
    expect(code).toContain('import { createHashHistory } from "/rapido/router/index.ts";');
    expect(code).toContain("const history = createHashHistory();");
    expect(code).toContain("export default history;");
    expect(code).not.toContain("createBrowserHistory");
  });

  it("creates one browser history with the base in the browser mode", () => {
    const code = generateHistoryModule("/rapido/router/index.ts", "browser", "/proto/");
    expect(code).toContain('import { createBrowserHistory } from "/rapido/router/index.ts";');
    expect(code).toContain('const history = createBrowserHistory({ base: "/proto/" });');
    expect(code).not.toContain("createHashHistory");
  });

  it("uses the browser mode and the base / by default", () => {
    expect(generateHistoryModule("/r.ts")).toContain('createBrowserHistory({ base: "/" })');
  });
});

describe("virtual:rapido/history in rapido dev", () => {
  let server: ViteDevServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  /** Start a dev server for the fixture with no HTTP port. */
  async function start(options: Pick<ViteConfigOptions, "router" | "base">): Promise<ViteDevServer> {
    const config = createViteConfig({ root: fixture, mode: "development", ...options });
    server = await createServer({
      ...config,
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false, ws: false },
    });
    return server;
  }

  /** Check that the custom entry imports the history module, and return the code of that module. */
  async function historyCode(dev: ViteDevServer): Promise<string> {
    const entry = await dev.transformRequest("/main.tsx");
    expect(entry?.code).toContain(HISTORY_MODULE);
    const history = await dev.transformRequest(HISTORY_MODULE);
    return history?.code ?? "";
  }

  it("gives a custom entry a hash history for --router hash", async () => {
    const code = await historyCode(await start({ router: "hash" }));
    expect(code).toContain("createHashHistory()");
    expect(code).not.toContain("createBrowserHistory");
    expect(code).toContain("export default history");
  }, 60_000);

  it("gives a custom entry a browser history with the base for --router browser --base", async () => {
    const code = await historyCode(await start({ router: "browser", base: "/proto" }));
    expect(code).toContain('createBrowserHistory({ base: "/proto/" })');
    expect(code).not.toContain("createHashHistory");
  }, 60_000);

  it("makes the default entry import the history module", async () => {
    const dev = await start({ router: "hash" });
    const entry = await dev.transformRequest("/virtual:rapido/entry");
    expect(entry?.code).toContain(HISTORY_MODULE);
    expect(entry?.code).not.toContain("createHashHistory");
    expect(entry?.code).not.toContain("createBrowserHistory");
  }, 60_000);
});

describe("virtual:rapido/history in rapido build", () => {
  let outDir: string | undefined;

  afterEach(async () => {
    if (outDir !== undefined) await rm(outDir, { recursive: true, force: true });
    outDir = undefined;
  });

  /** Count the places where `text` occurs in `code`. */
  const count = (code: string, text: string) => code.split(text).length - 1;

  it("gives a custom entry the history of --router hash and --router browser --base", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-history-"));
    const hashOut = path.join(outDir, "hash");
    const browserOut = path.join(outDir, "browser");
    await runBuild({ root: fixture, outDir: hashOut, router: "hash", silent: true });
    await runBuild({ root: fixture, outDir: browserOut, router: "browser", base: "/proto", silent: true });
    const hash = await readScripts(hashOut);
    const browser = await readScripts(browserOut);

    for (const code of [hash, browser]) expect(code).toContain("Rapido history fixture: custom entry");
    // React DOM also holds the name `hashchange`, so the test compares the two bundles.
    // Only the hash bundle holds the hash history. The browser build drops it.
    expect(count(hash, "hashchange")).toBeGreaterThan(count(browser, "hashchange"));
    // The browser history gets the base. The minifier can change the quotes.
    expect(browser).toMatch(/[`"']\/proto\/[`"']/);
  }, 120_000);
});

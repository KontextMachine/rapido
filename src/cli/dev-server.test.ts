import { cp, mkdtemp, rename, rm, unlink, writeFile } from "node:fs/promises";
import { createServer as createNetServer } from "node:net";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import { createViteConfig } from "./config.js";

const scenariosFixture = fileURLToPath(new URL("./__fixtures__/scenarios", import.meta.url));

const ROUTES_URL = "/@id/__x00__virtual:rapido/routes";
const SCENARIOS_URL = "/@id/__x00__virtual:rapido/scenarios";

/** Find a free TCP port on the local host. */
async function freePort(): Promise<number> {
  const probe = createNetServer();
  await new Promise<void>((resolve) => {
    probe.listen(0, "127.0.0.1", resolve);
  });
  const { port } = probe.address() as AddressInfo;
  await new Promise<void>((resolve) => {
    probe.close(() => {
      resolve();
    });
  });
  return port;
}

/** Wait until the file watcher of the server has read the prototype directory. */
async function watcherReady(server: ViteDevServer): Promise<void> {
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 2000);
    server.watcher.once("ready", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Request `url` until its body satisfies `check`. The file watcher reports a change
 * after a short time, so a single request can come too early.
 */
async function waitForBody(
  base: string,
  url: string,
  check: (body: string) => boolean,
): Promise<string> {
  let body = "";
  for (let attempt = 0; attempt < 100; attempt++) {
    const response = await fetch(`${base}${url}`);
    body = await response.text();
    if (response.ok && check(body)) return body;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return body;
}

describe("the dev server", () => {
  let server: ViteDevServer | undefined;
  let root: string | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
    if (root !== undefined) await rm(root, { recursive: true, force: true });
    root = undefined;
  });

  /** Copy the scenarios fixture to a new directory, and start the dev server on it. */
  async function start(prepare?: (dir: string) => Promise<void>): Promise<string> {
    root = await mkdtemp(path.join(tmpdir(), "rapido-dev-"));
    await cp(scenariosFixture, root, { recursive: true });
    if (prepare !== undefined) await prepare(root);
    const port = await freePort();
    const config = createViteConfig({ root, mode: "development", port });
    config.logLevel = "silent";
    server = await createServer(config);
    await server.listen();
    await watcherReady(server);
    return `http://localhost:${String(port)}`;
  }

  it("serves the page and both virtual modules", async () => {
    const base = await start();

    const page = await fetch(`${base}/`, { headers: { Accept: "text/html" } });
    expect(page.status).toBe(200);

    const routes = await fetch(`${base}${ROUTES_URL}`);
    expect(routes.status).toBe(200);
    expect(await routes.text()).toContain("pages/index.tsx");

    const scenarios = await fetch(`${base}${SCENARIOS_URL}`);
    expect(scenarios.status).toBe(200);
    const body = await scenarios.text();
    expect(body).toContain("scenarios/busy.ts");
    expect(body).toContain("scenarios/empty.ts");
  });

  it("serves the routes for a pages directory with no index.tsx", async () => {
    const base = await start((dir) =>
      rename(path.join(dir, "pages", "index.tsx"), path.join(dir, "pages", "about.tsx")),
    );

    const routes = await fetch(`${base}${ROUTES_URL}`);
    expect(routes.status).toBe(200);
    expect(await routes.text()).toContain("pages/about.tsx");
  });

  it("updates the routes when a page file is added or removed", async () => {
    const base = await start();
    expect((await fetch(`${base}${ROUTES_URL}`)).status).toBe(200);
    const page = path.join(root ?? "", "pages", "settings.tsx");

    await writeFile(page, "export default function Settings() { return null; }\n");
    expect(await waitForBody(base, ROUTES_URL, (body) => body.includes("pages/settings.tsx"))).toContain(
      "pages/settings.tsx",
    );

    await unlink(page);
    expect(
      await waitForBody(base, ROUTES_URL, (body) => !body.includes("pages/settings.tsx")),
    ).not.toContain("pages/settings.tsx");
  });

  it("updates the scenarios when a scenario file is added or removed", async () => {
    const base = await start();
    expect((await fetch(`${base}${SCENARIOS_URL}`)).status).toBe(200);
    const scenario = path.join(root ?? "", "scenarios", "late.ts");

    await writeFile(
      scenario,
      'import { defineScenario } from "@kontextmachine/rapido";\nimport { models } from "../models.js";\n' +
        'export default defineScenario({ name: "late", models });\n',
    );
    expect(
      await waitForBody(base, SCENARIOS_URL, (body) => body.includes("scenarios/late.ts")),
    ).toContain("scenarios/late.ts");

    await unlink(scenario);
    expect(
      await waitForBody(base, SCENARIOS_URL, (body) => !body.includes("scenarios/late.ts")),
    ).not.toContain("scenarios/late.ts");
  });
});

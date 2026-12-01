import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { runBuild } from "./commands.js";

const fixture = fileURLToPath(new URL("./__fixtures__/basic", import.meta.url));
const routesFixture = fileURLToPath(new URL("./__fixtures__/routes", import.meta.url));

describe("runBuild", () => {
  let outDir: string | undefined;

  afterEach(async () => {
    if (outDir !== undefined) await rm(outDir, { recursive: true, force: true });
  });

  it("writes index.html and the JS assets of the fixture", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: fixture, outDir, silent: true });

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    const assets = await readdir(path.join(outDir, "assets"));
    const scripts = assets.filter((name) => name.endsWith(".js"));

    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) expect(html).toContain(`/assets/${script}`);

    const code = await Promise.all(
      scripts.map((name) => readFile(path.join(outDir ?? "", "assets", name), "utf8")),
    );
    expect(code.join("\n")).toContain("Hello from the Rapido basic fixture");
  }, 60_000);

  it("writes a default index.html and each page of an app with no index.html", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: routesFixture, outDir, silent: true });

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    expect(html).toContain('<div id="root"></div>');
    const assets = await readdir(path.join(outDir, "assets"));
    const scripts = assets.filter((name) => name.endsWith(".js"));
    // Each page is a lazy import, so the build splits it into its own chunk.
    expect(scripts.length).toBeGreaterThan(4);

    const code = await Promise.all(
      scripts.map((name) => readFile(path.join(outDir ?? "", "assets", name), "utf8")),
    );
    const all = code.join("\n");
    for (const text of [
      "Rapido routes fixture: home page",
      "Rapido routes fixture: about page",
      "Rapido routes fixture: user",
      "Rapido routes fixture: no page here",
      "/users/:id",
    ]) {
      expect(all.includes(text), text).toBe(true);
    }
  }, 60_000);
});

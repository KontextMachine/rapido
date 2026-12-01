import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { runBuild } from "./commands.js";

const fixture = fileURLToPath(new URL("./__fixtures__/basic", import.meta.url));
const routesFixture = fileURLToPath(new URL("./__fixtures__/routes", import.meta.url));
const shadcnFixture = fileURLToPath(new URL("./__fixtures__/shadcn", import.meta.url));
const scenariosFixture = fileURLToPath(new URL("./__fixtures__/scenarios", import.meta.url));

/** Read all the files in `<outDir>/assets` that end with `extension`. */
async function readAssets(outDir: string, extension: string): Promise<string> {
  const names = (await readdir(path.join(outDir, "assets"))).filter((name) =>
    name.endsWith(extension),
  );
  const files = await Promise.all(names.map((name) => readFile(path.join(outDir, "assets", name), "utf8")));
  return files.join("\n");
}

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

    // The entry of the fixture imports `rapido/styles.css`.
    const css = await readAssets(outDir, ".css");
    expect(css).toContain("--primary:");
    expect(html).toMatch(/\/assets\/[^"]+\.css/);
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
    // The fixture has no scenarios/ directory, so the entry does not load the scenarios.
    expect(all).not.toContain("must export a scenario");
  }, 60_000);

  it("writes the Tailwind CSS and the theme of an app that uses a shadcn/ui component", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: shadcnFixture, outDir, silent: true });

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    expect(html).toMatch(/\/assets\/[^"]+\.css/);
    const css = await readAssets(outDir, ".css");

    // The theme variables of shadcn/ui, in the light mode and the dark mode.
    expect(css).toMatch(/:root\s*\{[^}]*--primary:/);
    expect(css).toMatch(/\.dark\s*\{[^}]*--primary:/);
    // Classes that only the Rapido Button holds. Tailwind found them in the package.
    expect(css).toContain(".bg-primary");
    expect(css).toContain(".bg-destructive");
    expect(css).toContain(".shadow-xs");
    // A class that only the page of the fixture holds. Tailwind scans the prototype too.
    expect(css).toContain(".tracking-widest");
  }, 60_000);

  it("puts the scenarios of an app with a scenarios/ directory into the default entry", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: scenariosFixture, outDir, silent: true });

    const all = await readAssets(outDir, ".js");
    expect(all).toContain("Rapido scenarios fixture: pinned task");
    expect(all).toContain("must export a scenario");
    expect(all).not.toContain("Rapido scenarios fixture: ignored file");
  }, 60_000);
});

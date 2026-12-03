import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runBuild } from "./commands.js";
import { createManifest, listFiles } from "./routes/manifest.js";
import { listScenarioFiles } from "./scenarios/plugin.js";

/** The example app in the repository. The package does not publish it. */
const EXAMPLE = fileURLToPath(new URL("../../examples/team-tasks", import.meta.url));

let outDir: string;

beforeEach(async () => {
  outDir = await mkdtemp(path.join(tmpdir(), "rapido-example-"));
});

afterEach(async () => {
  await rm(outDir, { recursive: true, force: true });
});

describe("the team-tasks example", () => {
  it("has a static route, a dynamic route, a nested layout and a 404 page", async () => {
    const manifest = createManifest(await listFiles(path.join(EXAMPLE, "pages")));
    const paths = manifest.routes.map((route) => route.path);
    expect(paths).toEqual(expect.arrayContaining(["/", "/login", "/me", "/projects/:id"]));

    const project = manifest.routes.find((route) => route.path === "/projects/:id");
    expect(project?.layouts).toEqual(["_layout.tsx", "projects/_layout.tsx"]);
    expect(manifest.notFound?.file).toBe("404.tsx");
  });

  it("has two scenarios, and Rapido ignores the shared file", async () => {
    expect(await listScenarioFiles(path.join(EXAMPLE, "scenarios"))).toEqual(["busy.ts", "empty.ts"]);
  });

  it("builds with rapido build", async () => {
    // The Vite config of Rapido maps the import "@kontextmachine/rapido" to the local
    // runtime. So the example needs no install, and the build uses this checkout.
    await runBuild({ root: EXAMPLE, outDir, silent: true });

    expect(existsSync(path.join(outDir, "index.html"))).toBe(true);
    const assets = await readdir(path.join(outDir, "assets"));
    expect(assets.some((name) => name.endsWith(".css"))).toBe(true);
    const js = (
      await Promise.all(
        assets
          .filter((name) => name.endsWith(".js"))
          .map((name) => readFile(path.join(outDir, "assets", name), "utf8")),
      )
    ).join("\n");
    // A string from a scenario, a string from a page and a string from the toolbar.
    expect(js).toContain("Website launch");
    expect(js).toContain("My open tasks");
    expect(js).toContain("Reset data");
    // The flow of the busy scenario and the flow card of the toolbar.
    expect(js).toContain("Finish the launch");
    expect(js).toContain("You finished the flow.");
  }, 60_000);
});

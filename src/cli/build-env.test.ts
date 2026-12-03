import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { runBuild } from "./commands.js";

const fixture = fileURLToPath(new URL("./__fixtures__/basic", import.meta.url));

/** Read all the JS files in `<outDir>/assets`. */
async function readScripts(outDir: string): Promise<string> {
  const names = (await readdir(path.join(outDir, "assets"))).filter((name) => name.endsWith(".js"));
  const files = await Promise.all(names.map((name) => readFile(path.join(outDir, "assets", name), "utf8")));
  return files.join("\n");
}

describe("runBuild and NODE_ENV", () => {
  let outDir: string | undefined;
  const original = process.env.NODE_ENV;

  afterEach(async () => {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
    if (outDir !== undefined) await rm(outDir, { recursive: true, force: true });
    outDir = undefined;
  });

  // Vitest sets NODE_ENV to `test`. A shell or a CI job can also set it.
  for (const value of ["test", "development"]) {
    it(`bundles the production React when NODE_ENV is ${value}`, async () => {
      process.env.NODE_ENV = value;
      outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-env-"));
      await runBuild({ root: fixture, outDir, silent: true });

      const code = await readScripts(outDir);
      expect(code).toContain("Hello from the Rapido basic fixture");
      expect(code).not.toContain("jsxDEV");
      expect(code).not.toContain("react-dom.development");
      // The build gives the value of the caller back.
      expect(process.env.NODE_ENV).toBe(value);
    }, 60_000);
  }

  it("gives back an unset NODE_ENV after the build", async () => {
    delete process.env.NODE_ENV;
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-env-"));
    await runBuild({ root: fixture, outDir, silent: true });

    expect(process.env.NODE_ENV).toBeUndefined();
  }, 60_000);
});

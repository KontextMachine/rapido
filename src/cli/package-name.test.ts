import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Alias } from "vite";
import { describe, expect, it } from "vitest";
import { createViteConfig } from "./config.js";
import { RAPIDO_ROOT, readRapidoPackage } from "./package-info.js";
import { listFiles } from "./routes/manifest.js";

/** The directories with prototype code: the template, the example and the fixtures. */
const PROTOTYPE_DIRS = ["templates/default", "examples/team-tasks", "src/cli/__fixtures__"];

/**
 * The bare name `rapido` belongs to a different package on npm. This pattern finds an
 * import or a type reference of that name, with or without a subpath.
 */
const BARE_IMPORT = /(?:from\s+|import\s+|import\(\s*|types=)["']rapido(?:\/[^"']*)?["']/;

describe("the package name", () => {
  it("is @kontextmachine/rapido, and the CLI command stays rapido", async () => {
    const pkg = JSON.parse(await readFile(path.join(RAPIDO_ROOT, "package.json"), "utf8")) as {
      name: string;
      bin: Record<string, string>;
    };
    expect(pkg.name).toBe("@kontextmachine/rapido");
    // npx runs the one bin of a package, so `npx @kontextmachine/rapido` runs `rapido`.
    expect(Object.keys(pkg.bin)).toEqual(["rapido"]);
  });

  it("gives each bin a path that npm publish keeps", async () => {
    const pkg = JSON.parse(await readFile(path.join(RAPIDO_ROOT, "package.json"), "utf8")) as {
      bin: Record<string, string>;
    };
    // npm 11 removes a bin path with a leading "./" at publish time. `npm pack` keeps
    // it, so only this test finds the problem before a publish.
    for (const target of Object.values(pkg.bin)) {
      expect(target).not.toMatch(/^\.\//);
      expect(target).toMatch(/^dist\//);
    }
  });

  it("has no bare rapido import in the template, the example or the fixtures", async () => {
    const hits: string[] = [];
    for (const dir of PROTOTYPE_DIRS) {
      const root = path.join(RAPIDO_ROOT, dir);
      for (const file of await listFiles(root)) {
        if (/(?:^|\/)(?:node_modules|dist)\//.test(file) || !/\.(?:[cm]?[jt]sx?|html)$/.test(file)) continue;
        const text = await readFile(path.join(root, file), "utf8");
        if (BARE_IMPORT.test(text)) hits.push(path.join(dir, file));
      }
    }
    expect(hits).toEqual([]);
  });

  it("finds a bare rapido import with the pattern of the test above", () => {
    expect(BARE_IMPORT.test('import { Button } from "rapido";')).toBe(true);
    expect(BARE_IMPORT.test('import "rapido/styles.css";')).toBe(true);
    expect(BARE_IMPORT.test('import { Button } from "@kontextmachine/rapido";')).toBe(false);
  });

  it("maps only the scoped name to the runtime in the Vite config", () => {
    const config = createViteConfig({ root: fileURLToPath(new URL(".", import.meta.url)), mode: "production" });
    const aliases = config.resolve?.alias as Alias[];
    const matches = (id: string): Alias | undefined =>
      aliases.find((alias) =>
        typeof alias.find === "string" ? id === alias.find || id.startsWith(`${alias.find}/`) : alias.find.test(id),
      );

    const name = readRapidoPackage().name;
    expect(matches(name)?.replacement).toMatch(/[\\/]index\.[jt]s$/);
    expect(matches(`${name}/styles.css`)?.replacement).toMatch(/[\\/]styles\.css$/);
    expect(matches("rapido")).toBeUndefined();
    expect(matches("rapido/styles.css")).toBeUndefined();
  });
});

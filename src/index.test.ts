import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as root from "./index.js";
import { VERSION } from "./index.js";

describe("VERSION", () => {
  it("equals the version in package.json", () => {
    const url = new URL("../package.json", import.meta.url);
    const pkg = JSON.parse(readFileSync(url, "utf8")) as { version: string };
    expect(VERSION).toBe(pkg.version);
  });
});

describe("the root entry", () => {
  // If two modules export the same name, `export *` drops the name or keeps
  // only one of the two values. So this test reads each `export * from` line in
  // index.ts. It checks that each root name holds the value of its module.
  const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const modules = [...source.matchAll(/^export \* from "(.+)";$/gm)].map(
    (match) => match[1] ?? "",
  );

  it("re-exports at least one module", () => {
    expect(modules.length).toBeGreaterThan(0);
  });

  it.each(modules)("keeps every name of %s", async (path) => {
    const mod = (await import(path)) as Record<string, unknown>;
    const exports = root as Record<string, unknown>;
    const wrong = Object.keys(mod).filter((name) => exports[name] !== mod[name]);
    expect(wrong).toEqual([]);
  });
});

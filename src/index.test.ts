import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VERSION } from "./index.js";

describe("VERSION", () => {
  it("equals the version in package.json", () => {
    const url = new URL("../package.json", import.meta.url);
    const pkg = JSON.parse(readFileSync(url, "utf8")) as { version: string };
    expect(VERSION).toBe(pkg.version);
  });
});

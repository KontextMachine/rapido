import path from "node:path";
import { describe, expect, it } from "vitest";
import { CliArgsError, parseArgs } from "./args.js";

const cwd = path.resolve("/work/app");

describe("parseArgs", () => {
  it("parses the dev command with the current directory as the root", () => {
    expect(parseArgs(["dev"], cwd)).toEqual({ kind: "command", command: "dev", root: cwd });
  });

  it("parses the build command", () => {
    expect(parseArgs(["build"], cwd)).toEqual({ kind: "command", command: "build", root: cwd });
  });

  it("resolves --root and --out-dir from the current directory", () => {
    expect(parseArgs(["build", "--root", "proto", "--out-dir", "out"], cwd)).toEqual({
      kind: "command",
      command: "build",
      root: path.join(cwd, "proto"),
      outDir: path.join(cwd, "out"),
    });
  });

  it("parses --port for dev", () => {
    expect(parseArgs(["dev", "--port=4000"], cwd)).toEqual({
      kind: "command",
      command: "dev",
      root: cwd,
      port: 4000,
    });
  });

  it("parses --router and --base for both commands", () => {
    expect(parseArgs(["build", "--router", "browser", "--base", "/my-proto/"], cwd)).toEqual({
      kind: "command",
      command: "build",
      root: cwd,
      router: "browser",
      base: "/my-proto/",
    });
    expect(parseArgs(["dev", "--router=hash"], cwd)).toEqual({
      kind: "command",
      command: "dev",
      root: cwd,
      router: "hash",
    });
  });

  it("parses --help and --version", () => {
    expect(parseArgs(["--help"], cwd)).toEqual({ kind: "help" });
    expect(parseArgs(["-h"], cwd)).toEqual({ kind: "help" });
    expect(parseArgs(["dev", "-v"], cwd)).toEqual({ kind: "version" });
  });

  it.each([
    [[]],
    [["serve"]],
    [["dev", "extra"]],
    [["dev", "--unknown"]],
    [["dev", "--port", "abc"]],
    [["dev", "--port", "70000"]],
    [["build", "--port", "3000"]],
    [["dev", "--out-dir", "out"]],
    [["build", "--router", "memory"]],
    [["build", "--base", "my-proto/"]],
    [["build", "--base", "./"]],
  ])("rejects %j", (argv) => {
    expect(() => parseArgs(argv, cwd)).toThrow(CliArgsError);
  });
});

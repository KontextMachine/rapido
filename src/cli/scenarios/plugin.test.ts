import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { generateScenariosModule, listScenarioFiles, scenarioEntryParts } from "./plugin.js";

const dir = fileURLToPath(new URL("../__fixtures__/scenarios/scenarios", import.meta.url));

describe("listScenarioFiles", () => {
  it("lists the scenario files by name and skips a file that starts with _", async () => {
    expect(await listScenarioFiles(dir)).toEqual(["busy.ts", "empty.ts"]);
  });

  it("gives an empty list for a missing directory", async () => {
    expect(await listScenarioFiles(`${dir}/missing`)).toEqual([]);
  });
});

describe("generateScenariosModule", () => {
  it("imports each file and exports the default exports", () => {
    const code = generateScenariosModule(["a.ts", "b.tsx"], "/app/scenarios");
    expect(code).toContain('import * as M0 from "/app/scenarios/a.ts";');
    expect(code).toContain('import * as M1 from "/app/scenarios/b.tsx";');
    expect(code).toContain('["b.tsx", M1]');
    expect(code).toContain("export const scenarios");
    expect(code).toContain("export default scenarios;");
  });
});

describe("scenarioEntryParts", () => {
  it("adds nothing for a prototype without scenarios", () => {
    const parts = scenarioEntryParts(null);
    expect(parts.imports).toBe("");
    expect(parts.wrap("app")).toBe("app");
  });

  it("puts a ScenarioProvider around the app", () => {
    // toolbar.test.ts checks the toolbar. This test leaves it out.
    const parts = scenarioEntryParts("/rapido/scenarios/index.ts", false);
    expect(parts.imports).toContain('import { ScenarioProvider } from "/rapido/scenarios/index.ts";');
    expect(parts.imports).toContain('import scenarios from "virtual:rapido/scenarios";');
    expect(parts.wrap("app")).toBe("createElement(ScenarioProvider, { scenarios, history }, app)");
  });
});

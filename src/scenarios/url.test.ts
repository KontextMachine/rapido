import { describe, expect, it } from "vitest";
import { defineModel, f } from "../data/index.js";
import { defineScenario } from "./scenario.js";
import { chooseInitialScenario, readScenarioParam, unknownParamMessage } from "./url.js";

const Item = defineModel("Item", { id: f.id(), name: f.string() });
const first = defineScenario({ name: "first", models: [Item] });
const marked = defineScenario({ name: "marked", models: [Item], default: true });
const other = defineScenario({ name: "other", models: [Item] });
const all = [first, marked, other];

describe("readScenarioParam", () => {
  it("reads the query of the URL", () => {
    expect(readScenarioParam({ search: "?a=1&scenario=empty", hash: "" })).toBe("empty");
  });

  it("reads a query in the fragment of a hash URL", () => {
    expect(readScenarioParam({ search: "", hash: "#/users?scenario=empty" })).toBe("empty");
    expect(readScenarioParam({ search: "", hash: "#/users?scenario=empty#top" })).toBe("empty");
  });

  it("prefers the query of the URL to the query in the fragment", () => {
    expect(readScenarioParam({ search: "?scenario=a", hash: "#/x?scenario=b" })).toBe("a");
  });

  it("returns null if the URL has no value", () => {
    expect(readScenarioParam({ search: "", hash: "#/users" })).toBeNull();
    expect(readScenarioParam({ search: "?scenario=", hash: "" })).toBeNull();
  });
});

describe("chooseInitialScenario", () => {
  it("prefers the URL parameter to the initial prop", () => {
    expect(chooseInitialScenario(all, "other", "first")).toEqual({ scenario: first, unknownParam: null });
  });

  it("uses the initial prop if the URL has no parameter", () => {
    expect(chooseInitialScenario(all, "other", null).scenario).toBe(other);
  });

  it("uses the default scenario, then the first scenario", () => {
    expect(chooseInitialScenario(all, undefined, null).scenario).toBe(marked);
    expect(chooseInitialScenario([first, other], undefined, null).scenario).toBe(first);
  });

  it("ignores an unknown parameter and returns it", () => {
    expect(chooseInitialScenario(all, "other", "nope")).toEqual({ scenario: other, unknownParam: "nope" });
    expect(chooseInitialScenario(all, undefined, "nope").scenario).toBe(marked);
  });

  it("names the unknown value and the valid names in the warning", () => {
    expect(unknownParamMessage("nope", all)).toContain('"nope"');
    expect(unknownParamMessage("nope", all)).toContain('"first", "marked", "other"');
  });
});

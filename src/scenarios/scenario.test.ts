import { describe, expect, it } from "vitest";
import {
  createScenarioBackend,
  defineScenario,
  defineModel,
  f,
  generateScenarioData,
  isScenario,
  pickScenario,
  type FakeStorage,
  type Model,
} from "../index.js";

const User = defineModel("User", {
  id: f.id(),
  name: f.string(),
  tasks: f.hasMany((): Model => Task, "ownerId"),
});

const Task = defineModel("Task", {
  id: f.id(),
  title: f.string(),
  done: f.boolean(),
  ownerId: f.belongsTo(() => User),
});

const models = [User, Task];

const empty = defineScenario({
  name: "empty",
  models,
  seed: 1,
  counts: { User: 1, Task: 0 },
  overrides: { User: [{ id: "me", name: "Ada" }] },
  currentUser: "me",
});

const busy = defineScenario({
  name: "busy",
  models,
  seed: 2,
  counts: { User: 5, Task: 50 },
  default: true,
});

function memoryStorage(): FakeStorage & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    removeItem: (key) => {
      items.delete(key);
    },
  };
}

describe("defineScenario", () => {
  it("returns a frozen scenario", () => {
    expect(isScenario(empty)).toBe(true);
    expect(isScenario({ ...empty })).toBe(false);
    expect(Object.isFrozen(empty)).toBe(true);
  });

  it("rejects a scenario without a name or without models", () => {
    expect(() => defineScenario({ name: " ", models })).toThrow(/name/);
    expect(() => defineScenario({ name: "x", models: [] })).toThrow(/model/);
  });
});

describe("pickScenario", () => {
  it("returns the scenario with the name, the default scenario or the first scenario", () => {
    expect(pickScenario([empty, busy], "empty")).toBe(empty);
    expect(pickScenario([empty, busy])).toBe(busy);
    expect(pickScenario([empty])).toBe(empty);
  });

  it("rejects an unknown name, a duplicate name and two defaults", () => {
    expect(() => pickScenario([empty], "missing")).toThrow(/"missing"/);
    expect(() => pickScenario([empty, empty])).toThrow(/Two scenarios/);
    expect(() => pickScenario([busy, defineScenario({ name: "b", models, default: true })])).toThrow(
      /Only one/,
    );
    expect(() => pickScenario([])).toThrow(/no scenario/);
  });
});

describe("generateScenarioData", () => {
  it("gives different data for two scenarios", () => {
    const a = generateScenarioData(empty);
    const b = generateScenarioData(busy);
    expect(a.User).toHaveLength(2);
    expect(a.Task).toHaveLength(0);
    expect(b.User).toHaveLength(5);
    expect(b.Task).toHaveLength(50);
  });

  it("applies the overrides of the scenario", () => {
    const data = generateScenarioData(empty);
    expect(data.User[1]).toEqual({ id: "me", name: "Ada" });
  });
});

describe("createScenarioBackend", () => {
  it("keeps the data of each scenario apart", async () => {
    const storage = memoryStorage();
    const a = createScenarioBackend(empty, { storage, latency: 0 });
    const b = createScenarioBackend(busy, { storage, latency: 0 });
    expect(a.storageKey).toBe("rapido:fake-backend:scenario:empty");
    expect(b.storageKey).toBe("rapido:fake-backend:scenario:busy");
    await a.collection(User).delete("me");
    expect((await a.collection(User).list()).total).toBe(1);
    expect((await b.collection(User).list()).total).toBe(5);
  });

  it("keeps the saved changes while the scenario stays the same", async () => {
    const storage = memoryStorage();
    await createScenarioBackend(empty, { storage, latency: 0 }).collection(User).delete("me");
    const again = createScenarioBackend(empty, { storage, latency: 0 });
    expect(await again.collection(User).get("me")).toBeUndefined();
  });

  it("loads the new data after the scenario changes", async () => {
    const storage = memoryStorage();
    await createScenarioBackend(empty, { storage, latency: 0 }).collection(User).delete("me");
    const changed = defineScenario({ ...empty, overrides: { User: [{ id: "me", name: "Grace" }] } });
    const backend = createScenarioBackend(changed, { storage, latency: 0 });
    expect((await backend.collection(User).get("me"))?.name).toBe("Grace");
  });

  it("restores the scenario data at a reset", async () => {
    const backend = createScenarioBackend(busy, { persist: false, latency: 0 });
    await backend.collection(Task).create({ title: "New", done: false, ownerId: "x" });
    backend.reset();
    expect((await backend.collection(Task).list()).total).toBe(50);
  });
});

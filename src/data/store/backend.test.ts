import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  createFakeBackend,
  DEFAULT_FAKE_LATENCY,
  defineModel,
  f,
  FakeBackendError,
  type FakeChange,
  type FakeStorage,
  type InferRecord,
  type Model,
} from "../index.js";
import { mulberry32 } from "./random.js";

const User = defineModel("User", {
  id: f.id(),
  name: f.string(),
  age: f.number().optional(),
  bio: f.string().nullable(),
  active: f.boolean().default(true),
  role: f.enum(["admin", "member"]).default("member"),
  createdAt: f.date().default(() => new Date("2026-01-01T00:00:00Z")),
  posts: f.hasMany((): Model => Post, "authorId"),
});

const Post = defineModel("Post", {
  id: f.id(),
  title: f.string(),
  authorId: f.belongsTo(() => User),
});

type UserRecord = InferRecord<typeof User>;

function user(id: string, name: string, age?: number): UserRecord {
  return {
    id,
    name,
    ...(age === undefined ? {} : { age }),
    bio: null,
    active: true,
    role: "member",
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };
}

const initialData = {
  User: [user("u1", "Ada", 36), user("u2", "Grace", 45), user("u3", "Alan")],
  Post: [{ id: "p1", title: "Hello", authorId: "u1" }],
};

/** A storage in memory, with the same interface as `localStorage`. */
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

function makeBackend() {
  return createFakeBackend({
    latency: 0,
    models: [User, Post],
    initialData,
    persist: false,
    seed: 1,
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("create", () => {
  it("fills the id and the default values", async () => {
    const users = makeBackend().collection(User);
    const created = await users.create({ name: "Linus", bio: null });
    expectTypeOf(created).toEqualTypeOf<UserRecord>();
    expect(created.id).toEqual(expect.any(String));
    expect(created).toMatchObject({
      name: "Linus",
      bio: null,
      active: true,
      role: "member",
    });
    expect(created.createdAt).toEqual(new Date("2026-01-01T00:00:00Z"));
    expect(await users.get(created.id)).toEqual(created);
  });

  it("keeps a given id", async () => {
    const users = makeBackend().collection(User);
    const created = await users.create({ id: "u9", name: "Linus", bio: "Hi" });
    expect(created.id).toBe("u9");
  });

  it("rejects a missing required field", async () => {
    const users = makeBackend().collection(User);
    await expect(
      users.create({ name: "Linus" } as never),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("rejects a wrong value, an unknown field and a duplicate id", async () => {
    const users = makeBackend().collection(User);
    await expect(
      users.create({ name: "Linus", bio: null, role: "owner" } as never),
    ).rejects.toBeInstanceOf(FakeBackendError);
    await expect(
      users.create({ name: "Linus", bio: null, posts: [] } as never),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      users.create({ id: "u1", name: "Linus", bio: null }),
    ).rejects.toMatchObject({ code: "invalid" });
  });
});

describe("get", () => {
  it("returns a copy of the record", async () => {
    const users = makeBackend().collection(User);
    const ada = await users.get("u1");
    expect(ada?.name).toBe("Ada");
    if (ada) ada.name = "Changed";
    expect((await users.get("u1"))?.name).toBe("Ada");
  });

  it("returns undefined for an unknown id", async () => {
    const users = makeBackend().collection(User);
    expect(await users.get("nope")).toBeUndefined();
  });
});

describe("update", () => {
  it("changes only the given fields", async () => {
    const users = makeBackend().collection(User);
    const updated = await users.update("u1", { name: "Ada L.", bio: "Math" });
    expect(updated).toMatchObject({ id: "u1", name: "Ada L.", bio: "Math", age: 36 });
    expect(await users.get("u1")).toEqual(updated);
  });

  it("rejects an unknown id, a new id and a wrong value", async () => {
    const users = makeBackend().collection(User);
    await expect(users.update("nope", { name: "X" })).rejects.toMatchObject({
      code: "notFound",
    });
    await expect(users.update("u1", { id: "u7" })).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(
      users.update("u1", { age: "old" } as never),
    ).rejects.toMatchObject({ code: "invalid" });
    expect((await users.get("u1"))?.age).toBe(36);
  });
});

describe("delete", () => {
  it("removes the record", async () => {
    const users = makeBackend().collection(User);
    await users.delete("u2");
    expect(await users.get("u2")).toBeUndefined();
    expect((await users.list()).total).toBe(2);
  });

  it("rejects an unknown id", async () => {
    const users = makeBackend().collection(User);
    await expect(users.delete("nope")).rejects.toMatchObject({ code: "notFound" });
  });
});

describe("list", () => {
  it("returns all records without a query", async () => {
    const users = makeBackend().collection(User);
    const result = await users.list();
    expect(result.total).toBe(3);
    expect(result.items.map((item) => item.id)).toEqual(["u1", "u2", "u3"]);
  });

  it("filters by equality and by a predicate", async () => {
    const backend = makeBackend();
    const posts = backend.collection(Post);
    expect((await posts.list({ where: { authorId: "u1" } })).total).toBe(1);
    expect((await posts.list({ where: { authorId: "u2" } })).total).toBe(0);
    const users = backend.collection(User);
    const older = await users.list({ where: (record) => (record.age ?? 0) > 40 });
    expect(older.items.map((item) => item.name)).toEqual(["Grace"]);
  });

  it("filters a date field by equality", async () => {
    const users = makeBackend().collection(User);
    const result = await users.list({
      where: { createdAt: new Date("2026-01-01T00:00:00Z") },
    });
    expect(result.total).toBe(3);
  });

  it("sorts by one or more fields, and puts a missing value last", async () => {
    const users = makeBackend().collection(User);
    const byAge = await users.list({ orderBy: { field: "age", direction: "desc" } });
    expect(byAge.items.map((item) => item.id)).toEqual(["u2", "u1", "u3"]);
    const byName = await users.list({
      orderBy: [{ field: "role" }, { field: "name", direction: "asc" }],
    });
    expect(byName.items.map((item) => item.name)).toEqual(["Ada", "Alan", "Grace"]);
  });

  it("returns one page and the total count", async () => {
    const users = makeBackend().collection(User);
    const page = await users.list({
      orderBy: { field: "name" },
      offset: 1,
      limit: 1,
    });
    expect(page.items.map((item) => item.name)).toEqual(["Alan"]);
    expect(page.total).toBe(3);
  });
});

describe("persistence", () => {
  it("saves each change and loads it in a new backend", async () => {
    const storage = memoryStorage();
    const options = {
      models: [User, Post],
      initialData,
      latency: 0,
      persist: { storage, namespace: "demo" },
    };
    const first = createFakeBackend(options);
    expect(first.storageKey).toBe("rapido:fake-backend:demo");
    await first.collection(User).update("u1", { name: "Ada L." });
    await first.collection(Post).delete("p1");
    expect(storage.items.has("rapido:fake-backend:demo")).toBe(true);

    const second = createFakeBackend(options);
    const ada = await second.collection(User).get("u1");
    expect(ada?.name).toBe("Ada L.");
    expect(ada?.createdAt).toBeInstanceOf(Date);
    expect(ada?.createdAt).toEqual(new Date("2026-01-01T00:00:00Z"));
    expect((await second.collection(Post).list()).total).toBe(0);
  });

  it("keeps each namespace apart", async () => {
    const storage = memoryStorage();
    const a = createFakeBackend({
      latency: 0,
      models: [User, Post],
      initialData,
      persist: { storage, namespace: "a" },
    });
    await a.collection(User).delete("u1");
    const b = createFakeBackend({
      latency: 0,
      models: [User, Post],
      initialData,
      persist: { storage, namespace: "b" },
    });
    expect(await b.collection(User).get("u1")).toBeDefined();
  });

  it("ignores the saved data if the fingerprint changes", async () => {
    const storage = memoryStorage();
    const options = (fingerprint: string) => ({
      models: [User, Post],
      initialData,
      persist: { storage, namespace: "demo", fingerprint },
    });
    const first = createFakeBackend(options("v1"));
    await first.collection(User).delete("u1");

    const same = createFakeBackend(options("v1"));
    expect(await same.collection(User).get("u1")).toBeUndefined();

    const changed = createFakeBackend(options("v2"));
    expect(await changed.collection(User).get("u1")).toBeDefined();
    // The backend saved the new fingerprint, so the old one no longer matches.
    const old = createFakeBackend(options("v1"));
    expect(await old.collection(User).get("u1")).toBeDefined();
  });

  it("uses the initial data if the saved data does not match the models", () => {
    const storage = memoryStorage();
    storage.setItem(
      "rapido:fake-backend:default",
      JSON.stringify({ format: 1, data: { Ghost: [] } }),
    );
    const backend = createFakeBackend({ latency: 0, models: [User, Post], initialData, persist: { storage } });
    expect(backend.snapshot().User).toHaveLength(3);
  });

  it("keeps the data only in memory if no storage exists", async () => {
    // Node has no `localStorage`.
    const backend = createFakeBackend({ latency: 0, models: [User, Post], initialData });
    expect(backend.storageKey).toBeUndefined();
    await backend.collection(User).delete("u1");
    expect(backend.snapshot().User).toHaveLength(2);
  });
});

describe("reset", () => {
  it("restores the initial data and saves it", async () => {
    const storage = memoryStorage();
    const options = { models: [User, Post], initialData, latency: 0, persist: { storage } };
    const backend = createFakeBackend(options);
    const users = backend.collection(User);
    await users.delete("u1");
    await users.create({ name: "Linus", bio: null });
    backend.reset();
    expect((await users.list()).items.map((item) => item.id)).toEqual(["u1", "u2", "u3"]);
    const reloaded = createFakeBackend(options);
    expect(reloaded.snapshot().User).toHaveLength(3);
  });

  it("replaces the initial data if it gets new data", async () => {
    const backend = makeBackend();
    backend.reset({ User: [user("x1", "Xena")] });
    const users = backend.collection(User);
    expect((await users.list()).items.map((item) => item.id)).toEqual(["x1"]);
    expect((await backend.collection(Post).list()).total).toBe(0);
    await users.delete("x1");
    backend.reset();
    expect((await users.list()).total).toBe(1);
  });
});

describe("changes", () => {
  it("tells the listeners of the model and the global listeners", async () => {
    const backend = makeBackend();
    const users = backend.collection(User);
    const userChanges: FakeChange[] = [];
    const allChanges: FakeChange[] = [];
    const stop = users.subscribe((change) => userChanges.push(change));
    backend.subscribe((change) => allChanges.push(change));

    const before = users.version();
    const created = await users.create({ name: "Linus", bio: null });
    await backend.collection(Post).delete("p1");
    expect(users.version()).toBe(before + 1);
    expect(userChanges).toEqual([{ model: "User", type: "create", id: created.id }]);
    expect(allChanges.map((change) => change.model)).toEqual(["User", "Post"]);

    stop();
    backend.reset();
    expect(userChanges).toHaveLength(1);
    expect(allChanges.slice(2).map((change) => change.type)).toEqual(["reset", "reset"]);
  });
});

describe("simulation", () => {
  it("fails some calls with a configured error rate and a fixed seed", async () => {
    const run = async () => {
      const backend = createFakeBackend({
        latency: 0,
        models: [User, Post],
        initialData,
        persist: false,
        seed: 42,
        errorRate: 0.5,
      });
      const users = backend.collection(User);
      const results: boolean[] = [];
      for (let index = 0; index < 20; index += 1) {
        results.push(
          await users.get("u1").then(
            () => true,
            (error: unknown) => {
              expect(error).toBeInstanceOf(FakeBackendError);
              expect((error as FakeBackendError).code).toBe("simulated");
              return false;
            },
          ),
        );
      }
      return results;
    };
    const first = await run();
    expect(first).toContain(true);
    expect(first).toContain(false);
    expect(await run()).toEqual(first);
  });

  it("changes no data on a failed call", async () => {
    const users = makeBackend().collection(User);
    await expect(users.delete("u1", { errorRate: 1 })).rejects.toMatchObject({
      code: "simulated",
    });
    expect(await users.get("u1")).toBeDefined();
  });

  it("lets a call override the global settings", async () => {
    const backend = createFakeBackend({
      latency: 0,
      models: [User, Post],
      initialData,
      persist: false,
      errorRate: 1,
    });
    const users = backend.collection(User);
    await expect(users.get("u1")).rejects.toBeInstanceOf(FakeBackendError);
    expect(await users.get("u1", { errorRate: 0 })).toBeDefined();
  });

  it("waits for the configured latency", async () => {
    vi.useFakeTimers();
    const backend = createFakeBackend({
      models: [User, Post],
      initialData,
      persist: false,
      latency: 200,
    });
    let done = false;
    const call = backend
      .collection(User)
      .get("u1")
      .then(() => {
        done = true;
      });
    await vi.advanceTimersByTimeAsync(199);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await call;
    expect(done).toBe(true);
  });

  it("picks a latency inside the range", async () => {
    vi.useFakeTimers();
    const users = makeBackend().collection(User);
    let done = false;
    const call = users.list({ latency: [100, 300] }).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(99);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(201);
    await call;
    expect(done).toBe(true);
  });

  it("waits 100 to 300 ms by default", async () => {
    expect(DEFAULT_FAKE_LATENCY).toEqual([100, 300]);
    vi.useFakeTimers();
    const backend = createFakeBackend({ models: [User, Post], initialData, persist: false });
    const users = backend.collection(User);
    for (let index = 0; index < 5; index += 1) {
      let done = false;
      const call = users.get("u1").then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(99);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(201);
      await call;
      expect(done).toBe(true);
    }
  });

  it("waits for no timer with a latency of 0", async () => {
    vi.useFakeTimers();
    const backend = createFakeBackend({
      models: [User, Post],
      initialData,
      persist: false,
      latency: 0,
    });
    let done = false;
    const call = backend
      .collection(User)
      .get("u1")
      .then(() => {
        done = true;
      });
    await vi.advanceTimersByTimeAsync(0);
    await call;
    expect(done).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("models", () => {
  it("rejects an unknown model and two models with one name", () => {
    const Other = defineModel("Other", { id: f.id() });
    expect(() => makeBackend().collection(Other)).toThrow(/does not store/);
    expect(() =>
      createFakeBackend({ latency: 0, models: [Other, Other], persist: false }),
    ).toThrow(/two models/);
  });

  it("rejects initial data for an unknown model", () => {
    expect(() =>
      createFakeBackend({ latency: 0, models: [Post], initialData: { Ghost: [] }, persist: false }),
    ).toThrow(/unknown model/);
  });
});

describe("mulberry32", () => {
  it("gives the same sequence for the same seed", () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const values = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(values);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

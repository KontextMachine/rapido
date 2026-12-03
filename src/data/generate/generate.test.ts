import { describe, expect, expectTypeOf, it } from "vitest";
import {
  defineModel,
  f,
  generateData,
  DEFAULT_GENERATE_COUNT,
  type InferRecord,
  type Model,
} from "../index.js";
import { splitName } from "./infer.js";

const User = defineModel("User", {
  id: f.id(),
  firstName: f.string(),
  lastName: f.string(),
  name: f.string(),
  email: f.string(),
  avatarUrl: f.string(),
  phone: f.string().optional(),
  city: f.string().nullable(),
  age: f.number(),
  active: f.boolean().default(true),
  role: f.enum(["admin", "member"]).default("member"),
  createdAt: f.date(),
  updatedAt: f.date(),
  managerId: f.belongsTo((): Model => User).nullable(),
  posts: f.hasMany((): Model => Post, "authorId"),
});

const Post = defineModel("Post", {
  id: f.id(),
  title: f.string(),
  description: f.string(),
  price: f.number(),
  url: f.string(),
  status: f.enum(["draft", "published"]),
  authorId: f.belongsTo(() => User),
  reviewerId: f.belongsTo(() => User).optional(),
  code: f.string().generate(({ index, record }) => `P-${String(index)}-${String(record["id"]).slice(0, 4)}`),
});

const options = {
  models: [User, Post],
  counts: { User: 5, Post: 20 },
  seed: 42,
} as const;

describe("generateData", () => {
  it("gives equal data for the same seed", () => {
    expect(generateData(options)).toEqual(generateData(options));
  });

  it("gives different data for a different seed", () => {
    expect(generateData({ ...options, seed: 43 })).not.toEqual(generateData(options));
  });

  it("does not use global state between runs", () => {
    const first = generateData(options);
    generateData({ ...options, seed: 7 });
    Math.random();
    expect(generateData(options)).toEqual(first);
  });

  it("keeps the other records when a count changes", () => {
    const small = generateData(options);
    const large = generateData({ ...options, counts: { User: 5, Post: 30 } });
    expect(large.Post.slice(0, 20)).toEqual(small.Post);
    expect(large.User).toEqual(small.User);
  });

  it("makes the given number of records for each model", () => {
    const data = generateData(options);
    expect(data.User).toHaveLength(5);
    expect(data.Post).toHaveLength(20);
    expect(generateData({ models: [User] }).User).toHaveLength(DEFAULT_GENERATE_COUNT);
  });

  it("makes unique string ids", () => {
    const data = generateData(options);
    const ids = data.User.map((user) => user.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("points each foreign key at a generated record", () => {
    const data = generateData({ ...options, counts: { User: 8, Post: 100 } });
    const userIds = new Set(data.User.map((user) => user.id));
    for (const post of data.Post) {
      expect(userIds.has(post.authorId)).toBe(true);
      if (post.reviewerId !== undefined) {
        expect(userIds.has(post.reviewerId)).toBe(true);
      }
    }
    for (const user of data.User) {
      if (user.managerId !== null) {
        expect(userIds.has(user.managerId)).toBe(true);
      }
    }
  });

  it("accepts the models in any order", () => {
    const data = generateData({ ...options, models: [Post, User] });
    const userIds = new Set(data.User.map((user) => user.id));
    expect(data.Post.every((post) => userIds.has(post.authorId))).toBe(true);
  });

  it("infers values from the field names and kinds", () => {
    const data = generateData({ ...options, counts: { User: 50, Post: 50 } });
    for (const user of data.User) {
      expect(user.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
      expect(user.name).toBe(`${user.firstName} ${user.lastName}`);
      expect(user.avatarUrl).toMatch(/^https:\/\//);
      expect(user.age).toBeGreaterThanOrEqual(18);
      expect(user.age).toBeLessThanOrEqual(80);
      expect(typeof user.active).toBe("boolean");
      expect(["admin", "member"]).toContain(user.role);
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt.getTime()).toBeGreaterThanOrEqual(user.createdAt.getTime());
    }
    for (const post of data.Post) {
      expect(post.url).toMatch(/^https?:\/\//);
      expect(post.price).toBeGreaterThan(0);
      expect(["draft", "published"]).toContain(post.status);
    }
    // The generator ignores default values, so both values occur.
    expect(new Set(data.User.map((user) => user.active))).toEqual(new Set([true, false]));
  });

  it("omits some optional fields and sets some nullable fields to null", () => {
    const data = generateData({ ...options, counts: { User: 100, Post: 100 } });
    const phones = data.User.map((user) => "phone" in user);
    expect(phones).toContain(true);
    expect(phones).toContain(false);
    const cities = data.User.map((user) => user.city);
    expect(cities).toContain(null);
    expect(cities.some((city) => typeof city === "string")).toBe(true);
  });

  it("uses a custom generator with the record so far", () => {
    const data = generateData(options);
    data.Post.forEach((post, index) => {
      expect(post.code).toBe(`P-${String(index)}-${post.id.slice(0, 4)}`);
    });
  });

  it("gives a custom generator the seeded faker instance", () => {
    const Tag = defineModel("Tag", {
      id: f.id().generate(({ index }) => `tag-${String(index)}`),
      label: f.string().generate(({ faker }) => faker.lorem.word()),
    });
    const first = generateData({ models: [Tag], counts: { Tag: 3 }, seed: 5 });
    expect(first.Tag.map((tag) => tag.id)).toEqual(["tag-0", "tag-1", "tag-2"]);
    expect(generateData({ models: [Tag], counts: { Tag: 3 }, seed: 5 })).toEqual(first);
  });

  it("returns typed records keyed by model name", () => {
    const data = generateData(options);
    expectTypeOf(data.User).toEqualTypeOf<InferRecord<typeof User>[]>();
    expectTypeOf(data.Post).toEqualTypeOf<InferRecord<typeof Post>[]>();
  });

  it("rejects a belongsTo target outside the models", () => {
    expect(() => generateData({ models: [Post] })).toThrow(/Add "User" to "models"/);
  });

  it("rejects a required foreign key without target records", () => {
    expect(() => generateData({ ...options, counts: { User: 0, Post: 1 } })).toThrow(/count is 0/);
  });

  it("rejects a bad count and an unknown model name", () => {
    expect(() => generateData({ ...options, counts: { User: -1 } })).toThrow(/integer/);
    expect(() =>
      generateData({ models: [User], counts: { Other: 1 } as unknown as { User: number } }),
    ).toThrow(/"Other"/);
  });

  it("rejects duplicate ids from a custom id generator", () => {
    const Tag = defineModel("Tag", { id: f.id().generate(() => "same") });
    expect(() => generateData({ models: [Tag], counts: { Tag: 2 } })).toThrow(/unique/);
  });
});

describe("generateData overrides", () => {
  const Tag = defineModel("Tag", {
    id: f.id().generate(({ index }) => `t${String(index + 1)}`),
    label: f.string(),
    hot: f.boolean(),
  });

  it("replaces the fields of a generated record", () => {
    const plain = generateData({ models: [Tag], counts: { Tag: 3 } });
    const data = generateData({
      models: [Tag],
      counts: { Tag: 3 },
      overrides: { Tag: [{ id: "t2", label: "Featured" }] },
    });
    expect(data.Tag).toHaveLength(3);
    expect(data.Tag[1]).toEqual({ ...plain.Tag[1], label: "Featured" });
    expect(data.Tag[0]).toEqual(plain.Tag[0]);
    expect(data.Tag[2]).toEqual(plain.Tag[2]);
  });

  it("adds a record with a new id or with no id, and generates the other fields", () => {
    const plain = generateData({ models: [Tag], counts: { Tag: 2 } });
    const data = generateData({
      models: [Tag],
      counts: { Tag: 2 },
      overrides: { Tag: [{ id: "mine", label: "Mine" }, { label: "Extra" }] },
    });
    expect(data.Tag.slice(0, 2)).toEqual(plain.Tag);
    expect(data.Tag.map((tag) => tag.id)).toEqual(["t1", "t2", "mine", "t4"]);
    expect(data.Tag[2]).toMatchObject({ id: "mine", label: "Mine" });
    expect(typeof data.Tag[2]?.hot).toBe("boolean");
    expect(data.Tag[3]?.label).toBe("Extra");
  });

  it("keeps the generated foreign keys on the generated records", () => {
    const plain = generateData(options);
    const data = generateData({
      ...options,
      overrides: { User: [{ id: "me", name: "Me" }], Post: [{ title: "Mine", authorId: "me" }] },
    });
    expect(data.Post.slice(0, 20)).toEqual(plain.Post);
    expect(data.Post[20]).toMatchObject({ title: "Mine", authorId: "me" });
  });

  it("lets a foreign key refer to an added record if the model has no generated records", () => {
    const data = generateData({
      ...options,
      counts: { User: 0, Post: 2 },
      overrides: { User: [{ id: "me", name: "Me" }] },
    });
    expect(data.Post.map((post) => post.authorId)).toEqual(["me", "me"]);
  });

  it("rejects an unknown model, an unknown field and a duplicate id", () => {
    expect(() =>
      generateData({ models: [Tag], overrides: { Other: [] } as unknown as { Tag: [] } }),
    ).toThrow(/"Other"/);
    expect(() =>
      generateData({ models: [Tag], overrides: { Tag: [{ color: "red" } as never] } }),
    ).toThrow(/"color"/);
    expect(() =>
      generateData({ models: [Tag], counts: { Tag: 1 }, overrides: { Tag: [{ id: "x" }, { id: "x" }] } }),
    ).toThrow(/two overrides/);
  });
});

describe("splitName", () => {
  it("splits camel case, snake case and acronyms", () => {
    expect(splitName("avatarUrl")).toEqual(["avatar", "url"]);
    expect(splitName("avatar_url")).toEqual(["avatar", "url"]);
    expect(splitName("AvatarURL")).toEqual(["avatar", "url"]);
    expect(splitName("profileURLText")).toEqual(["profile", "url", "text"]);
  });
});

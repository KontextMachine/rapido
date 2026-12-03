import { en, Faker } from "@faker-js/faker";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  defineModel,
  f,
  getFields,
  getRelations,
  resolveDefault,
  type InferCreate,
  type InferRecord,
  type Model,
} from "./index.js";

// User and Post refer to each other. One target function needs a return type.
const User = defineModel("User", {
  id: f.id(),
  name: f.string(),
  email: f.string().generate(({ index }) => `user${String(index)}@example.com`),
  age: f.number().optional(),
  bio: f.string().nullable(),
  active: f.boolean().default(true),
  role: f.enum(["admin", "member"]).default("member"),
  createdAt: f.date().default(() => new Date()),
  posts: f.hasMany((): Model => Post, "authorId"),
});

const Post = defineModel("Post", {
  id: f.id(),
  title: f.string(),
  status: f.enum(["draft", "published"]),
  authorId: f.belongsTo(() => User),
  editorId: f.belongsTo(() => User).nullable(),
});

describe("record types", () => {
  it("infers the record type of a model", () => {
    expectTypeOf<InferRecord<typeof User>>().toEqualTypeOf<{
      id: string;
      name: string;
      email: string;
      age?: number;
      bio: string | null;
      active: boolean;
      role: "admin" | "member";
      createdAt: Date;
    }>();
  });

  it("stores a belongsTo relation as a foreign key", () => {
    expectTypeOf<InferRecord<typeof Post>>().toEqualTypeOf<{
      id: string;
      title: string;
      status: "draft" | "published";
      authorId: string;
      editorId: string | null;
    }>();
  });

  it("lets a create input omit the id, optional and default fields", () => {
    expectTypeOf<InferCreate<typeof User>>().toEqualTypeOf<{
      id?: string;
      name: string;
      email: string;
      age?: number;
      bio: string | null;
      active?: boolean;
      role?: "admin" | "member";
      createdAt?: Date;
    }>();
  });

  it("keeps the model name as a literal type", () => {
    expectTypeOf(User.name).toEqualTypeOf<"User">();
  });

  it("rejects a default value of the wrong type", () => {
    // @ts-expect-error The default value must be a number.
    f.number().default("one");
    // @ts-expect-error The default value must be one of the enum values.
    f.enum(["a", "b"]).default("c");
  });
});

describe("defineModel", () => {
  it("keeps the name, the fields and the primary key", () => {
    expect(User.name).toBe("User");
    expect(User.primaryKey).toBe("id");
    expect(Object.keys(User.fields)).toContain("posts");
  });

  it("finds a primary key with a different name", () => {
    const Tag = defineModel("Tag", { slug: f.id(), label: f.string() });
    expect(Tag.primaryKey).toBe("slug");
  });

  it("throws if the model has no id field", () => {
    expect(() => defineModel("Bad", { name: f.string() })).toThrow(
      /exactly one f\.id\(\) field/,
    );
  });

  it("throws if the model has two id fields", () => {
    expect(() => defineModel("Bad", { a: f.id(), b: f.id() })).toThrow(
      /It has 2/,
    );
  });

  it("throws if the id field is optional or nullable", () => {
    expect(() => defineModel("Bad", { id: f.id().optional() })).toThrow(
      /cannot be optional or nullable/,
    );
    expect(() => defineModel("Bad", { id: f.id().nullable() })).toThrow(
      /cannot be optional or nullable/,
    );
  });
});

describe("field metadata", () => {
  it("records the kind of each stored field", () => {
    const kinds = Object.fromEntries(
      getFields(User).map(({ name, field }) => [name, field.meta.kind]),
    );
    expect(kinds).toEqual({
      id: "id",
      name: "string",
      email: "string",
      age: "number",
      bio: "string",
      active: "boolean",
      role: "enum",
      createdAt: "date",
    });
  });

  it("records the modifiers", () => {
    expect(User.fields.name.meta).toMatchObject({
      optional: false,
      nullable: false,
      hasDefault: false,
    });
    expect(User.fields.age.meta.optional).toBe(true);
    expect(User.fields.bio.meta.nullable).toBe(true);
    expect(User.fields.active.meta.hasDefault).toBe(true);
  });

  it("records the enum values", () => {
    expect(Post.fields.status.meta.values).toEqual(["draft", "published"]);
  });

  it("keeps the original field when a modifier makes a copy", () => {
    const base = f.string();
    const copy = base.optional();
    expect(base.meta.optional).toBe(false);
    expect(copy.meta.optional).toBe(true);
  });

  it("keeps a custom generator", () => {
    const generate = User.fields.email.meta.generate;
    const faker = new Faker({ locale: en });
    expect(generate?.({ index: 3, faker, record: {} })).toBe("user3@example.com");
  });

  it("resolves a default value and a default function", () => {
    expect(resolveDefault(User.fields.active)).toBe(true);
    expect(resolveDefault(User.fields.role)).toBe("member");
    const first = resolveDefault(User.fields.createdAt);
    const second = resolveDefault(User.fields.createdAt);
    expect(first).toBeInstanceOf(Date);
    expect(first).not.toBe(second);
  });
});

describe("relations", () => {
  it("resolves the belongsTo relations", () => {
    expect(getRelations(Post)).toEqual([
      { kind: "belongsTo", name: "authorId", target: User, foreignKey: "authorId" },
      { kind: "belongsTo", name: "editorId", target: User, foreignKey: "editorId" },
    ]);
  });

  it("resolves a hasMany relation", () => {
    expect(getRelations(User)).toEqual([
      { kind: "hasMany", name: "posts", target: Post, foreignKey: "authorId" },
    ]);
  });

  it("does not include a hasMany relation in the stored fields", () => {
    expect(getFields(User).map(({ name }) => name)).not.toContain("posts");
  });

  it("throws if a hasMany relation has no matching belongsTo field", () => {
    const Author = defineModel("Author", {
      id: f.id(),
      books: f.hasMany((): Model => Book, "writerId"),
    });
    const Book = defineModel("Book", { id: f.id(), authorId: f.belongsTo(() => Author) });
    expect(() => getRelations(Author)).toThrow(/needs a belongsTo field "writerId"/);
  });

  it("throws if the belongsTo field refers to a different model", () => {
    const Team = defineModel("Team", {
      id: f.id(),
      members: f.hasMany((): Model => Member, "userId"),
    });
    const Member = defineModel("Member", { id: f.id(), userId: f.belongsTo(() => User) });
    expect(() => getRelations(Team)).toThrow(/refers to "Team"/);
  });
});

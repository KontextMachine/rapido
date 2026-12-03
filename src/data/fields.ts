/**
 * Field builders for a model. Each builder returns an immutable field. A
 * modifier such as `optional()` returns a new field and keeps the old one.
 *
 * Each field keeps its settings in `meta`, so code can read them at runtime.
 * The type parameters keep the same settings for the compiler.
 */

import type { Faker } from "@faker-js/faker";
import type { Model } from "./model.js";

/** The kind of a stored field. A `hasMany` relation is not a stored field. */
export type FieldKind =
  | "id"
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "enum"
  | "belongsTo";

/** The context that a custom generator gets from the fake data generator. */
export interface GenerateContext {
  /** The position of the record in the generated list, from 0. */
  readonly index: number;
  /**
   * The seeded faker instance. Use it for random values, so that the same
   * seed gives the same data.
   */
  readonly faker: Faker;
  /**
   * The fields of the record that the generator made before this field, in
   * declaration order. It holds the primary key, except in the generator of
   * the primary key itself.
   */
  readonly record: Readonly<Record<string, unknown>>;
}

/** A function that makes a fake value for one field. */
export type Generator<T> = (context: GenerateContext) => T;

/** A default value, or a function that makes a new default value at each call. */
export type DefaultValue<T> = T | (() => T);

/** The runtime settings of a field. */
export interface FieldMeta<
  T,
  K extends FieldKind,
  O extends boolean,
  N extends boolean,
  D extends boolean,
> {
  /** The kind of the field. */
  readonly kind: K;
  /** If true, a record can omit the field. */
  readonly optional: O;
  /** If true, the field can hold `null`. */
  readonly nullable: N;
  /** If true, `default` holds the default value. */
  readonly hasDefault: D;
  /** The default value. A create operation uses it when the input omits the field. */
  readonly default?: DefaultValue<T>;
  /** The allowed values of an `enum` field. */
  readonly values?: readonly string[];
  /** The target model of a `belongsTo` field. */
  readonly target?: () => Model;
  /** A custom generator for fake data. It replaces the inferred generator. */
  readonly generate?: Generator<T>;
}

/**
 * A stored field of a model.
 *
 * @typeParam T - The type of the value, without `null`.
 * @typeParam K - The kind of the field.
 * @typeParam O - True if the field is optional.
 * @typeParam N - True if the field is nullable.
 * @typeParam D - True if the field has a default value.
 */
export class Field<
  T,
  K extends FieldKind = FieldKind,
  O extends boolean = false,
  N extends boolean = false,
  D extends boolean = false,
> {
  constructor(readonly meta: FieldMeta<T, K, O, N, D>) {}

  /** Return a copy of the field that a record can omit. */
  optional(): Field<T, K, true, N, D> {
    return new Field({ ...this.meta, optional: true });
  }

  /** Return a copy of the field that can hold `null`. */
  nullable(): Field<T, K, O, true, D> {
    return new Field({ ...this.meta, nullable: true });
  }

  /**
   * Return a copy of the field with a default value. Give a function to make
   * a new value at each create operation, for example `() => new Date()`.
   */
  default(value: DefaultValue<T>): Field<T, K, O, N, true> {
    return new Field({ ...this.meta, hasDefault: true, default: value });
  }

  /** Return a copy of the field with a custom generator for fake data. */
  generate(generator: Generator<T>): Field<T, K, O, N, D> {
    return new Field({ ...this.meta, generate: generator });
  }
}

/** Any stored field. */
export type AnyField = Field<unknown, FieldKind, boolean, boolean, boolean>;

/**
 * A one-to-many relation. The relation is virtual: a record does not store it.
 * The target model stores a `belongsTo` field with the name `foreignKey`.
 */
export class HasMany {
  readonly kind = "hasMany";

  constructor(
    /** A function that returns the target model. */
    readonly target: () => Model,
    /** The name of the `belongsTo` field in the target model. */
    readonly foreignKey: string,
  ) {}
}

function field<T, K extends FieldKind>(
  kind: K,
  extra: Pick<FieldMeta<T, K, false, false, false>, "values" | "target"> = {},
): Field<T, K> {
  return new Field<T, K>({
    kind,
    optional: false,
    nullable: false,
    hasDefault: false,
    ...extra,
  });
}

/** The field builders. */
export const f = {
  /** The primary key. Each model has exactly one `id` field. The value is a string. */
  id: (): Field<string, "id"> => field("id"),
  /** A string field. */
  string: (): Field<string, "string"> => field("string"),
  /** A number field. */
  number: (): Field<number, "number"> => field("number"),
  /** A boolean field. */
  boolean: (): Field<boolean, "boolean"> => field("boolean"),
  /** A date field. The value is a `Date` object. */
  date: (): Field<Date, "date"> => field("date"),
  /** A field that holds one of the given strings. */
  enum: <const V extends readonly [string, ...string[]]>(
    values: V,
  ): Field<V[number], "enum"> => field("enum", { values }),
  /**
   * A many-to-one relation. The field stores the primary key of the target
   * record. If two models refer to each other, annotate the return type of
   * one function: `(): Model => User`.
   */
  belongsTo: (target: () => Model): Field<string, "belongsTo"> =>
    field("belongsTo", { target }),
  /**
   * A one-to-many relation. `foreignKey` is the name of the `belongsTo` field
   * in the target model. A record does not store this relation.
   */
  hasMany: (target: () => Model, foreignKey: string): HasMany =>
    new HasMany(target, foreignKey),
};

/** Return the default value of a field. Call a default function to get a new value. */
export function resolveDefault<T>(
  target: Field<T, FieldKind, boolean, boolean, true>,
): T {
  const value = target.meta.default as DefaultValue<T>;
  return typeof value === "function" ? (value as () => T)() : value;
}

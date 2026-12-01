/**
 * Models: `defineModel()`, the record types and the relation helpers.
 */

import { Field, HasMany, type AnyField, type FieldKind } from "./fields.js";

/** The fields of a model: stored fields and `hasMany` relations. */
export type Schema = Record<string, AnyField | HasMany>;

/** A model. `defineModel()` makes it. */
export interface Model<N extends string = string, S extends Schema = Schema> {
  /** The name of the model, for example `"User"`. */
  readonly name: N;
  /** The fields of the model, as the declaration gives them. */
  readonly fields: S;
  /** The name of the `id` field. */
  readonly primaryKey: string;
}

/**
 * Define a model.
 *
 * Give exactly one `f.id()` field. An `id` field cannot be optional or nullable.
 *
 * @example
 * const User = defineModel("User", {
 *   id: f.id(),
 *   name: f.string(),
 *   posts: f.hasMany((): Model => Post, "authorId"),
 * });
 * const Post = defineModel("Post", {
 *   id: f.id(),
 *   authorId: f.belongsTo(() => User),
 * });
 */
export function defineModel<const N extends string, const S extends Schema>(
  name: N,
  fields: S,
): Model<N, S> {
  const ids = Object.entries(fields).filter(
    ([, value]) => value instanceof Field && value.meta.kind === "id",
  );
  const first = ids[0];
  if (first === undefined || ids.length > 1) {
    throw new Error(
      `Model "${name}" must have exactly one f.id() field. It has ${String(ids.length)}.`,
    );
  }
  const [primaryKey, idField] = first as [string, AnyField];
  if (idField.meta.optional || idField.meta.nullable) {
    throw new Error(
      `Model "${name}": the id field "${primaryKey}" cannot be optional or nullable.`,
    );
  }
  return { name, fields, primaryKey };
}

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type ValueOf<F> =
  F extends Field<infer T, FieldKind, boolean, infer N, boolean>
    ? N extends true
      ? T | null
      : T
    : never;

type KeysWhere<S, F> = {
  [K in keyof S]: S[K] extends F ? K : never;
}[keyof S];

type StoredKeys<S> = KeysWhere<S, AnyField>;
type OptionalKeys<S> = KeysWhere<
  S,
  Field<unknown, FieldKind, true, boolean, boolean>
>;
type CreateOptionalKeys<S> =
  | OptionalKeys<S>
  | KeysWhere<S, Field<unknown, FieldKind, boolean, boolean, true>>
  | KeysWhere<S, Field<unknown, "id", boolean, boolean, boolean>>;

type FieldsOf<M> = M extends Model<string, infer S> ? S : never;

type Build<S, Opt extends keyof S> = Simplify<
  { [K in Exclude<StoredKeys<S>, Opt>]: ValueOf<S[K]> } & {
    [K in Extract<StoredKeys<S>, Opt>]?: ValueOf<S[K]>;
  }
>;

/**
 * The type of a stored record of a model. A `hasMany` relation is virtual,
 * so the record does not hold it. A `belongsTo` field holds the primary key
 * of the target record.
 */
export type InferRecord<M extends Model> = Build<
  FieldsOf<M>,
  OptionalKeys<FieldsOf<M>>
>;

/**
 * The type of the input to a create operation. The input can omit the `id`
 * field, an optional field and a field with a default value.
 */
export type InferCreate<M extends Model> = Build<
  FieldsOf<M>,
  CreateOptionalKeys<FieldsOf<M>>
>;

/** A stored field and its name. */
export interface FieldEntry {
  readonly name: string;
  readonly field: AnyField;
}

/** Return the stored fields of a model in declaration order. */
export function getFields(model: Model): FieldEntry[] {
  const entries: FieldEntry[] = [];
  for (const [name, value] of Object.entries(model.fields)) {
    if (value instanceof Field) {
      entries.push({ name, field: value });
    }
  }
  return entries;
}

/** A relation of a model, with its target model resolved. */
export interface Relation {
  /** The kind of the relation. */
  readonly kind: "belongsTo" | "hasMany";
  /** The name of the field that declares the relation. */
  readonly name: string;
  /** The target model. */
  readonly target: Model;
  /**
   * The name of the `belongsTo` field that stores the primary key. For a
   * `belongsTo` relation, it is `name`. For a `hasMany` relation, it is a
   * field of the target model.
   */
  readonly foreignKey: string;
}

/**
 * Return the relations of a model. This function calls each target function,
 * so call it after all models exist.
 *
 * @throws If a `hasMany` relation does not match a `belongsTo` field in the
 *   target model that refers back to this model.
 */
export function getRelations(model: Model): Relation[] {
  const relations: Relation[] = [];
  for (const [name, value] of Object.entries(model.fields)) {
    if (value instanceof HasMany) {
      const target = value.target();
      const back = target.fields[value.foreignKey];
      if (
        !(back instanceof Field) ||
        back.meta.kind !== "belongsTo" ||
        back.meta.target?.() !== model
      ) {
        throw new Error(
          `Model "${model.name}": hasMany "${name}" needs a belongsTo field ` +
            `"${value.foreignKey}" in model "${target.name}" that refers to "${model.name}".`,
        );
      }
      relations.push({
        kind: "hasMany",
        name,
        target,
        foreignKey: value.foreignKey,
      });
    } else if (value.meta.kind === "belongsTo" && value.meta.target) {
      relations.push({
        kind: "belongsTo",
        name,
        target: value.meta.target(),
        foreignKey: name,
      });
    }
  }
  return relations;
}

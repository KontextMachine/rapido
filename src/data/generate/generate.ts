/**
 * The seeded fake data generator. It makes records for a set of models. The
 * same options give the same records, in Node and in the browser.
 */

import { base, en, Faker } from "@faker-js/faker";
import type { AnyField, GenerateContext } from "../fields.js";
import { getFields, type InferRecord, type Model } from "../model.js";
import { inferDate, inferNumber, inferString } from "./infer.js";

/** The number of records for a model that `counts` does not name. */
export const DEFAULT_GENERATE_COUNT = 10;

/** The seed when the options do not give one. */
export const DEFAULT_GENERATE_SEED = 1;

/**
 * The reference date when the options do not give one. The generator makes
 * dates relative to it. A fixed date keeps the data the same on each day.
 */
export const DEFAULT_GENERATE_REF_DATE = "2026-01-01T00:00:00.000Z";

/** The chance that the generator omits an optional field or sets a nullable field to `null`. */
const EMPTY_PROBABILITY = 0.2;

/** The options of `generateData()`. */
export interface GenerateDataOptions<M extends Model = Model> {
  /** The models to generate. The target model of each `belongsTo` field must be in the list. */
  readonly models: readonly M[];
  /**
   * The number of records for each model, by model name. If a model has no
   * entry, the generator makes `DEFAULT_GENERATE_COUNT` records.
   */
  readonly counts?: { readonly [K in M["name"]]?: number };
  /** The seed. The same seed gives the same data. */
  readonly seed?: number;
  /** The reference date for relative dates such as "in the last year". */
  readonly refDate?: Date | string | number;
}

/** The generated records, keyed by model name. */
export type GeneratedData<M extends Model = Model> = {
  [K in M as K["name"]]: InferRecord<K>[];
};

type MutableRecord = Record<string, unknown>;

/** Return a 32-bit hash of a string (FNV-1a). */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

function checkOptions(options: GenerateDataOptions): Map<string, number> {
  const names = new Set<string>();
  for (const model of options.models) {
    if (names.has(model.name)) {
      throw new Error(`generateData: the model "${model.name}" occurs two times in "models".`);
    }
    names.add(model.name);
  }
  const counts = new Map<string, number>();
  const given = (options.counts ?? {}) as Readonly<Record<string, number | undefined>>;
  for (const name of Object.keys(given)) {
    if (!names.has(name)) {
      throw new Error(`generateData: "counts" names the model "${name}", but "models" does not hold it.`);
    }
  }
  for (const name of names) {
    const count = given[name] ?? DEFAULT_GENERATE_COUNT;
    if (!Number.isInteger(count) || count < 0) {
      throw new Error(
        `generateData: the count of "${name}" must be an integer of 0 or more. It is ${String(count)}.`,
      );
    }
    counts.set(name, count);
  }
  for (const model of options.models) {
    for (const { name, field } of getFields(model)) {
      const target = field.meta.target?.();
      if (field.meta.kind === "belongsTo" && target && !names.has(target.name)) {
        throw new Error(
          `generateData: "${model.name}.${name}" refers to "${target.name}". Add "${target.name}" to "models".`,
        );
      }
    }
  }
  return counts;
}

/**
 * Generate fake records for a set of models.
 *
 * Each record gets its own random sequence from the seed, the model name and
 * the index. So a change to one count does not change the other records.
 *
 * - A field with `.generate()` uses that generator.
 * - Other fields get a value from the field kind and the field name, for
 *   example an email address for `email` and an avatar URL for `avatarUrl`.
 * - The generator omits an optional field or sets a nullable field to
 *   `null` at random. A custom generator decides for itself.
 * - The generator ignores default values. A create operation applies them.
 * - A `belongsTo` field holds the primary key of a generated record of the
 *   target model. A self reference and a cycle between models also work.
 *
 * @example
 * const data = generateData({
 *   models: [User, Post],
 *   counts: { User: 5, Post: 20 },
 *   seed: 42,
 * });
 * data.Post[0]?.authorId; // the id of a record in data.User
 *
 * @throws If the options are not valid, or if a required `belongsTo` field
 *   refers to a model with no records.
 */
export function generateData<const M extends Model>(
  options: GenerateDataOptions<M>,
): GeneratedData<M> {
  const counts = checkOptions(options);
  const seed = options.seed ?? DEFAULT_GENERATE_SEED;
  const faker = new Faker({ locale: [en, base] });
  faker.setDefaultRefDate(options.refDate ?? DEFAULT_GENERATE_REF_DATE);

  // Make all primary keys first. Each foreign key can then refer to any
  // record, also a record of a model later in the list.
  const ids = new Map<string, string[]>();
  for (const model of options.models) {
    const idField = model.fields[model.primaryKey] as AnyField;
    const list: string[] = [];
    const seen = new Set<string>();
    for (let index = 0; index < (counts.get(model.name) ?? 0); index++) {
      faker.seed([seed, hash(model.name), index, 0]);
      const context: GenerateContext = { index, faker, record: {} };
      const id = idField.meta.generate ? idField.meta.generate(context) : faker.string.uuid();
      if (typeof id !== "string" || seen.has(id)) {
        throw new Error(
          `generateData: the id generator of "${model.name}" must give a unique string. It gave ${String(id)}.`,
        );
      }
      seen.add(id);
      list.push(id);
    }
    ids.set(model.name, list);
  }

  const data: Record<string, MutableRecord[]> = {};
  for (const model of options.models) {
    const fields = getFields(model).filter(({ name }) => name !== model.primaryKey);
    data[model.name] = (ids.get(model.name) ?? []).map((id, index) => {
      faker.seed([seed, hash(model.name), index, 1]);
      const record: MutableRecord = { [model.primaryKey]: id };
      for (const { name, field } of fields) {
        const context: GenerateContext = { index, faker, record };
        if (field.meta.generate) {
          record[name] = field.meta.generate(context);
          continue;
        }
        if (field.meta.optional && faker.datatype.boolean({ probability: EMPTY_PROBABILITY })) {
          continue;
        }
        if (field.meta.nullable && faker.datatype.boolean({ probability: EMPTY_PROBABILITY })) {
          record[name] = null;
          continue;
        }
        const value = inferValue(model, name, field, context, ids);
        if (value !== undefined) {
          record[name] = value;
        }
      }
      return record;
    });
  }
  return data as GeneratedData<M>;
}

/**
 * Return an inferred value for a field. Return `undefined` to omit the field
 * from the record.
 */
function inferValue(
  model: Model,
  name: string,
  field: AnyField,
  context: GenerateContext,
  ids: ReadonlyMap<string, readonly string[]>,
): unknown {
  const { faker } = context;
  switch (field.meta.kind) {
    case "id":
      return faker.string.uuid();
    case "string":
      return inferString(name)(context);
    case "number":
      return inferNumber(name)(context);
    case "boolean":
      return faker.datatype.boolean();
    case "date":
      return inferDate(name)(context);
    case "enum":
      return faker.helpers.arrayElement(field.meta.values ?? []);
    case "belongsTo": {
      const target = field.meta.target?.();
      const targets = target ? (ids.get(target.name) ?? []) : [];
      if (targets.length > 0) {
        return faker.helpers.arrayElement(targets);
      }
      if (field.meta.nullable) {
        return null;
      }
      if (field.meta.optional) {
        return undefined;
      }
      throw new Error(
        `generateData: "${model.name}.${name}" needs a record of "${target?.name ?? "?"}", but its count is 0.`,
      );
    }
  }
}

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
  /**
   * The records to change or to add, by model name. The generator applies
   * each entry after it makes the generated records.
   *
   * - If the entry gives the `id` of a generated record, the generator
   *   replaces the fields of that record with the fields of the entry.
   * - If the entry gives a new `id`, or no `id`, the generator adds a record.
   *   It generates each field that the entry does not give.
   *
   * A generated record refers only to a generated record. If the target
   * model has no generated records, it refers to an added record. A field
   * of an entry can refer to any record.
   */
  readonly overrides?: GenerateOverrides<M>;
}

/** The records to change or to add, by model name. See `GenerateDataOptions.overrides`. */
export type GenerateOverrides<M extends Model = Model> = {
  readonly [K in M as K["name"]]?: readonly Partial<InferRecord<K>>[];
};

/** The generated records, keyed by model name. */
export type GeneratedData<M extends Model = Model> = {
  [K in M as K["name"]]: InferRecord<K>[];
};

type MutableRecord = Record<string, unknown>;

/** Return a 32-bit hash of a string (FNV-1a). The scenarios also use it. */
export function hash(text: string): number {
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

/** Return the override entries of each model, and check them. */
function checkOverrides(options: GenerateDataOptions): Map<string, MutableRecord[]> {
  const given = (options.overrides ?? {}) as Readonly<Record<string, readonly unknown[] | undefined>>;
  const models = new Map(options.models.map((model) => [model.name, model]));
  const result = new Map<string, MutableRecord[]>();
  for (const [name, entries] of Object.entries(given)) {
    const model = models.get(name);
    if (model === undefined) {
      throw new Error(`generateData: "overrides" names the model "${name}", but "models" does not hold it.`);
    }
    if (entries === undefined) continue;
    if (!Array.isArray(entries)) {
      throw new Error(`generateData: the overrides of "${name}" must be an array of records.`);
    }
    const fields = new Set(getFields(model).map((entry) => entry.name));
    const list: MutableRecord[] = [];
    for (const entry of entries as unknown[]) {
      if (typeof entry !== "object" || entry === null) {
        throw new Error(`generateData: an override of "${name}" is not an object.`);
      }
      for (const key of Object.keys(entry)) {
        if (!fields.has(key)) {
          throw new Error(`generateData: an override of "${name}" has the field "${key}", but the model has no stored field "${key}".`);
        }
      }
      const id = (entry as MutableRecord)[model.primaryKey];
      if (id !== undefined && typeof id !== "string") {
        throw new Error(`generateData: an override of "${name}" has an id that is not a string: ${JSON.stringify(id)}.`);
      }
      list.push(entry as MutableRecord);
    }
    result.set(name, list);
  }
  return result;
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
 * - The `overrides` change generated records or add records. They do not
 *   change the other generated records.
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
  const overrides = checkOverrides(options);
  const seed = options.seed ?? DEFAULT_GENERATE_SEED;
  const faker = new Faker({ locale: [en, base] });
  faker.setDefaultRefDate(options.refDate ?? DEFAULT_GENERATE_REF_DATE);

  // Make all primary keys first. Each foreign key can then refer to any
  // record, also a record of a model later in the list.
  // The ids of the generated records. A generated foreign key refers to one of them.
  const ids = new Map<string, string[]>();
  // The ids of all records: the generated records, then the added records.
  const allIds = new Map<string, string[]>();
  // The override entry of each record, at the index of the record in `allIds`.
  const patches = new Map<string, (MutableRecord | undefined)[]>();
  for (const model of options.models) {
    const idField = model.fields[model.primaryKey] as AnyField;
    const list: string[] = [];
    const seen = new Set<string>();
    const makeId = (index: number): string => {
      faker.seed([seed, hash(model.name), index, 0]);
      const context: GenerateContext = { index, faker, record: {} };
      const id = idField.meta.generate ? idField.meta.generate(context) : faker.string.uuid();
      if (typeof id !== "string" || seen.has(id)) {
        throw new Error(
          `generateData: the id generator of "${model.name}" must give a unique string. It gave ${String(id)}.`,
        );
      }
      return id;
    };
    for (let index = 0; index < (counts.get(model.name) ?? 0); index++) {
      const id = makeId(index);
      seen.add(id);
      list.push(id);
    }
    ids.set(model.name, list);

    const all = [...list];
    const patchList: (MutableRecord | undefined)[] = all.map(() => undefined);
    for (const entry of overrides.get(model.name) ?? []) {
      const given = entry[model.primaryKey] as string | undefined;
      const index = given === undefined ? -1 : list.indexOf(given);
      if (index >= 0 && patchList[index] === undefined) {
        patchList[index] = entry;
        continue;
      }
      const id = given ?? makeId(all.length);
      if (seen.has(id)) {
        throw new Error(`generateData: two overrides of "${model.name}" have the id "${id}".`);
      }
      seen.add(id);
      all.push(id);
      patchList.push(entry);
    }
    allIds.set(model.name, all);
    patches.set(model.name, patchList);
  }

  // If a model has no generated records, a foreign key can refer to an added record.
  const targets = new Map<string, string[]>();
  for (const [name, list] of ids) {
    targets.set(name, list.length > 0 ? list : (allIds.get(name) ?? []));
  }

  const data: Record<string, MutableRecord[]> = {};
  for (const model of options.models) {
    const fields = getFields(model).filter(({ name }) => name !== model.primaryKey);
    const patchList = patches.get(model.name) ?? [];
    data[model.name] = (allIds.get(model.name) ?? []).map((id, index) => {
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
        const value = inferValue(model, name, field, context, targets);
        if (value !== undefined) {
          record[name] = value;
        }
      }
      for (const [name, value] of Object.entries(patchList[index] ?? {})) {
        if (value === undefined) Reflect.deleteProperty(record, name);
        else record[name] = value;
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

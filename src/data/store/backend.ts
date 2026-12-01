/**
 * The in-browser fake backend. It keeps the records of each model in memory,
 * and it can save them to `localStorage`. Each call returns a promise, and it
 * can simulate latency and errors. No server process runs.
 */

import {
  resolveDefault,
  type AnyField,
  type Field,
  type FieldKind,
} from "../fields.js";
import {
  getFields,
  type InferCreate,
  type InferRecord,
  type Model,
} from "../model.js";
import { mulberry32, type Random } from "./random.js";

/** A stored record without its model type. */
type Row = Record<string, unknown>;

/**
 * The records of each model, keyed by model name. The initial data and a
 * saved copy use this shape. A generator output can go here directly.
 */
export type FakeBackendData = Readonly<Record<string, readonly object[]>>;

/** A latency in milliseconds: a fixed value, or a range `[min, max]`. */
export type FakeLatency = number | readonly [min: number, max: number];

/**
 * The latency that a call waits when no option sets one: 100 to 300 ms. A
 * prototype then shows its load states. Set `latency: 0` to turn it off.
 */
export const DEFAULT_FAKE_LATENCY: FakeLatency = [100, 300];

/** The simulation settings. Give them to the backend, or to one call. */
export interface FakeCallOptions {
  /**
   * The time that a call waits before it completes. The default is
   * `DEFAULT_FAKE_LATENCY`, 100 to 300 ms. Set 0 to turn the delay off.
   */
  readonly latency?: FakeLatency;
  /**
   * The probability, from 0 to 1, that a call fails with a simulated error.
   * A failed call changes no data. The default is 0.
   */
  readonly errorRate?: number;
}

/** The subset of the Web Storage API that the backend uses. */
export interface FakeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The persistence settings. */
export interface FakePersistOptions {
  /**
   * The name that keeps this data apart from other data, for example the name
   * of a scenario. The storage key is `rapido:fake-backend:<namespace>`. The
   * default is `"default"`.
   */
  readonly namespace?: string;
  /** The storage. The default is `globalThis.localStorage`. */
  readonly storage?: FakeStorage;
  /**
   * A value that identifies the initial data, for example a hash of a
   * scenario. The backend saves it with the data. If the saved value is
   * different, the backend ignores the saved data and loads the initial data.
   */
  readonly fingerprint?: string;
}

/** The settings of a fake backend. */
export interface FakeBackendOptions extends FakeCallOptions {
  /** The models that the backend stores. Each model name must be unique. */
  readonly models: readonly Model[];
  /** The records at the start and after a reset. */
  readonly initialData?: FakeBackendData;
  /**
   * The persistence settings. If `false`, the backend keeps the data only in
   * memory. If the storage is not available, the backend also keeps the data
   * only in memory. The default is `true`.
   */
  readonly persist?: boolean | FakePersistOptions;
  /**
   * The seed of the random numbers for latency and simulated errors. The same
   * seed gives the same sequence. The default is `Date.now()`.
   */
  readonly seed?: number;
}

/** The kind of an error from the fake backend. */
export type FakeBackendErrorCode = "simulated" | "notFound" | "invalid";

/** An error from a call to the fake backend. */
export class FakeBackendError extends Error {
  override readonly name = "FakeBackendError";

  constructor(
    /** The kind of the error. */
    readonly code: FakeBackendErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** A sort order for a list call. */
export interface FakeOrder<R> {
  /** The field to sort by. */
  readonly field: keyof R & string;
  /** The direction. The default is `"asc"`. */
  readonly direction?: "asc" | "desc";
}

/** The query of a list call. */
export interface FakeListQuery<R> extends FakeCallOptions {
  /**
   * The filter. Give an object to keep the records whose fields equal its
   * values. Give a function to keep the records for which it returns true.
   */
  readonly where?: Partial<R> | ((record: R) => boolean);
  /** The sort order. Give an array to sort by more than one field. */
  readonly orderBy?: FakeOrder<R> | readonly FakeOrder<R>[];
  /** The number of records to skip after the sort. The default is 0. */
  readonly offset?: number;
  /** The maximum number of records to return. The default is no limit. */
  readonly limit?: number;
}

/** The result of a list call. */
export interface FakeListResult<R> {
  /** The records of the requested page. */
  readonly items: R[];
  /** The number of records that match the filter, before `offset` and `limit`. */
  readonly total: number;
}

/** The kind of a change to the data. */
export type FakeChangeType = "create" | "update" | "delete" | "reset";

/** A change to the data of one model. */
export interface FakeChange {
  /** The name of the model. */
  readonly model: string;
  /** The kind of the change. */
  readonly type: FakeChangeType;
  /** The id of the changed record. A reset has no id. */
  readonly id?: string;
}

/** A function that the backend calls after each change. */
export type FakeChangeListener = (change: FakeChange) => void;

/** The typed operations on the records of one model. */
export interface FakeCollection<M extends Model> {
  /** The model. */
  readonly model: M;
  /**
   * Add a record. The backend fills the id and each default value that the
   * input omits.
   *
   * @throws {FakeBackendError} If the input is not valid or the id exists.
   */
  create(
    input: InferCreate<M>,
    options?: FakeCallOptions,
  ): Promise<InferRecord<M>>;
  /** Return the record with the id, or `undefined` if it does not exist. */
  get(id: string, options?: FakeCallOptions): Promise<InferRecord<M> | undefined>;
  /**
   * Change the given fields of a record. The id cannot change.
   *
   * @throws {FakeBackendError} If the record does not exist or the input is not valid.
   */
  update(
    id: string,
    changes: Partial<InferRecord<M>>,
    options?: FakeCallOptions,
  ): Promise<InferRecord<M>>;
  /**
   * Remove a record.
   *
   * @throws {FakeBackendError} If the record does not exist.
   */
  delete(id: string, options?: FakeCallOptions): Promise<void>;
  /** Return the records that match the query. */
  list(
    query?: FakeListQuery<InferRecord<M>>,
  ): Promise<FakeListResult<InferRecord<M>>>;
  /**
   * Call the listener after each change to this model. Return a function that
   * removes the listener.
   */
  subscribe(listener: FakeChangeListener): () => void;
  /** Return a number that increases at each change to this model. */
  version(): number;
}

/** An in-browser fake backend. `createFakeBackend()` makes it. */
export interface FakeBackend {
  /**
   * Return the operations on one model.
   *
   * @throws If the backend does not store the model.
   */
  collection<M extends Model>(model: M): FakeCollection<M>;
  /**
   * Restore the initial data, and save it. If you give data, it becomes the
   * new initial data.
   */
  reset(initialData?: FakeBackendData): void;
  /** Return a copy of all records, keyed by model name. */
  snapshot(): Record<string, Row[]>;
  /**
   * Call the listener after each change to any model. Return a function that
   * removes the listener.
   */
  subscribe(listener: FakeChangeListener): () => void;
  /** The storage key, or `undefined` if the backend keeps the data only in memory. */
  readonly storageKey: string | undefined;
}

const STORAGE_PREFIX = "rapido:fake-backend:";
const STORAGE_FORMAT = 1;

interface SavedData {
  readonly format: number;
  readonly fingerprint?: string;
  readonly data: Record<string, unknown[]>;
}

interface ModelState {
  readonly model: Model;
  readonly fields: Map<string, AnyField>;
  records: Map<string, Row>;
  version: number;
  readonly listeners: Set<FakeChangeListener>;
}

/**
 * Make a fake backend.
 *
 * @example
 * const backend = createFakeBackend({
 *   models: [User, Post],
 *   initialData: { User: [{ id: "u1", name: "Ada" }] },
 *   latency: [100, 300],
 *   errorRate: 0.05,
 *   persist: { namespace: "empty-inbox" },
 * });
 * const users = backend.collection(User);
 * const ada = await users.get("u1");
 */
export function createFakeBackend(options: FakeBackendOptions): FakeBackend {
  const states = new Map<string, ModelState>();
  for (const model of options.models) {
    if (states.has(model.name)) {
      throw new Error(`The fake backend has two models with the name "${model.name}".`);
    }
    const fields = new Map(getFields(model).map((entry) => [entry.name, entry.field]));
    states.set(model.name, {
      model,
      fields,
      records: new Map(),
      version: 0,
      listeners: new Set(),
    });
  }

  const random = mulberry32(options.seed ?? Date.now());
  const storage = resolveStorage(options.persist);
  const storageKey =
    storage === undefined
      ? undefined
      : STORAGE_PREFIX + (namespaceOf(options.persist) ?? "default");
  const fingerprint = typeof options.persist === "object" ? options.persist.fingerprint : undefined;
  const globalListeners = new Set<FakeChangeListener>();
  let initialData: FakeBackendData = options.initialData ?? {};

  function stateOf(model: Model): ModelState {
    const state = states.get(model.name);
    if (state?.model !== model) {
      throw new Error(`The fake backend does not store the model "${model.name}".`);
    }
    return state;
  }

  function load(data: Readonly<Record<string, readonly unknown[]>>): void {
    for (const name of Object.keys(data)) {
      if (!states.has(name)) {
        throw new Error(`The data has records for an unknown model "${name}".`);
      }
    }
    for (const state of states.values()) {
      const records = new Map<string, Row>();
      for (const value of data[state.model.name] ?? []) {
        const row = reviveRow(state, value);
        const id = row[state.model.primaryKey];
        if (typeof id !== "string") {
          throw new Error(
            `A record of "${state.model.name}" has no string id in "${state.model.primaryKey}".`,
          );
        }
        records.set(id, row);
      }
      state.records = records;
    }
  }

  function save(): void {
    if (storage === undefined || storageKey === undefined) return;
    const saved: SavedData =
      fingerprint === undefined
        ? { format: STORAGE_FORMAT, data: snapshot() }
        : { format: STORAGE_FORMAT, fingerprint, data: snapshot() };
    try {
      storage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      // A full or blocked storage must not break the prototype. The data stays in memory.
    }
  }

  function readSaved(): SavedData | undefined {
    if (storage === undefined || storageKey === undefined) return undefined;
    try {
      const text = storage.getItem(storageKey);
      if (text === null) return undefined;
      const saved = JSON.parse(text) as SavedData;
      return saved.format === STORAGE_FORMAT && saved.fingerprint === fingerprint
        ? saved
        : undefined;
    } catch {
      return undefined;
    }
  }

  function snapshot(): Record<string, Row[]> {
    const result: Record<string, Row[]> = {};
    for (const [name, state] of states) {
      result[name] = [...state.records.values()].map((row) => structuredClone(row));
    }
    return result;
  }

  function emit(state: ModelState, change: FakeChange): void {
    state.version += 1;
    for (const listener of [...state.listeners]) listener(change);
    for (const listener of [...globalListeners]) listener(change);
  }

  async function simulate(call: FakeCallOptions | undefined): Promise<void> {
    const latency = call?.latency ?? options.latency ?? DEFAULT_FAKE_LATENCY;
    const errorRate = call?.errorRate ?? options.errorRate ?? 0;
    // Draw both numbers at each call. The sequence then depends only on the
    // number of calls, not on the settings.
    const ms = pickLatency(latency, random);
    const fail = random() < errorRate;
    if (ms > 0) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    } else {
      await Promise.resolve();
    }
    if (fail) {
      throw new FakeBackendError("simulated", "The fake backend simulated an error.");
    }
  }

  function makeCollection<M extends Model>(model: M): FakeCollection<M> {
    const state = stateOf(model);
    const name = model.name;
    const primaryKey = model.primaryKey;
    type R = InferRecord<M>;

    function find(id: string): Row {
      const row = state.records.get(id);
      if (row === undefined) {
        throw new FakeBackendError("notFound", `"${name}" has no record with the id "${id}".`);
      }
      return row;
    }

    return {
      model,

      async create(input, call) {
        await simulate(call);
        const source = input as Row;
        checkKnownKeys(state, source);
        const row: Row = {};
        for (const [key, field] of state.fields) {
          let value = source[key];
          if (value === undefined && key === primaryKey) {
            value = newId(state.records);
          } else if (value === undefined && field.meta.hasDefault) {
            value = resolveDefault(
              field as Field<unknown, FieldKind, boolean, boolean, true>,
            );
          }
          if (value === undefined) {
            if (!field.meta.optional) {
              throw new FakeBackendError("invalid", `"${name}.${key}" is required.`);
            }
            continue;
          }
          checkValue(name, key, field, value);
          row[key] = structuredClone(value);
        }
        const id = row[primaryKey] as string;
        if (state.records.has(id)) {
          throw new FakeBackendError("invalid", `"${name}" has a record with the id "${id}".`);
        }
        state.records.set(id, row);
        save();
        emit(state, { model: name, type: "create", id });
        return structuredClone(row) as R;
      },

      async get(id, call) {
        await simulate(call);
        const row = state.records.get(id);
        return row === undefined ? undefined : (structuredClone(row) as R);
      },

      async update(id, changes, call) {
        await simulate(call);
        const current = find(id);
        const source = changes as Row;
        checkKnownKeys(state, source);
        const next: Row = { ...current };
        for (const [key, value] of Object.entries(source)) {
          if (key === primaryKey) {
            if (value !== undefined && value !== id) {
              throw new FakeBackendError("invalid", `The id of "${name}" cannot change.`);
            }
            continue;
          }
          const field = state.fields.get(key) as AnyField;
          if (value === undefined) {
            if (!field.meta.optional) {
              throw new FakeBackendError("invalid", `"${name}.${key}" is required.`);
            }
            // A partial update ignores a key with no value. Use `null` on a nullable field to clear it.
            continue;
          }
          checkValue(name, key, field, value);
          next[key] = structuredClone(value);
        }
        state.records.set(id, next);
        save();
        emit(state, { model: name, type: "update", id });
        return structuredClone(next) as R;
      },

      async delete(id, call) {
        await simulate(call);
        find(id);
        state.records.delete(id);
        save();
        emit(state, { model: name, type: "delete", id });
      },

      async list(query = {}) {
        await simulate(query);
        let rows = [...state.records.values()] as R[];
        const where = query.where;
        if (typeof where === "function") {
          rows = rows.filter((row) => where(structuredClone(row)));
        } else if (where !== undefined) {
          const pairs = Object.entries(where as Row);
          rows = rows.filter((row) =>
            pairs.every(([key, value]) => sameValue((row as Row)[key], value)),
          );
        }
        const orders =
          query.orderBy === undefined
            ? []
            : Array.isArray(query.orderBy)
              ? (query.orderBy as readonly FakeOrder<R>[])
              : [query.orderBy as FakeOrder<R>];
        if (orders.length > 0) {
          rows = [...rows].sort((a, b) => {
            for (const order of orders) {
              const result = compareValues(
                (a as Row)[order.field],
                (b as Row)[order.field],
                order.direction === "desc",
              );
              if (result !== 0) return result;
            }
            return 0;
          });
        }
        const total = rows.length;
        const offset = Math.max(0, query.offset ?? 0);
        const end = query.limit === undefined ? undefined : offset + Math.max(0, query.limit);
        return {
          items: rows.slice(offset, end).map((row) => structuredClone(row)),
          total,
        };
      },

      subscribe(listener) {
        state.listeners.add(listener);
        return () => {
          state.listeners.delete(listener);
        };
      },

      version() {
        return state.version;
      },
    };
  }

  const collections = new Map<string, FakeCollection<Model>>();

  const saved = readSaved();
  if (saved === undefined) {
    load(initialData);
    // Replace saved data that has a different fingerprint.
    if (fingerprint !== undefined) save();
  } else {
    try {
      load(saved.data);
    } catch {
      // The saved data does not match the models. Start again from the initial data.
      load(initialData);
      save();
    }
  }

  return {
    storageKey,

    collection<M extends Model>(model: M): FakeCollection<M> {
      stateOf(model);
      let collection = collections.get(model.name);
      if (collection === undefined) {
        collection = makeCollection(model);
        collections.set(model.name, collection);
      }
      return collection as FakeCollection<M>;
    },

    reset(data) {
      if (data !== undefined) initialData = data;
      load(initialData);
      save();
      for (const state of states.values()) {
        emit(state, { model: state.model.name, type: "reset" });
      }
    },

    snapshot,

    subscribe(listener) {
      globalListeners.add(listener);
      return () => {
        globalListeners.delete(listener);
      };
    },
  };
}

function namespaceOf(persist: FakeBackendOptions["persist"]): string | undefined {
  return typeof persist === "object" ? persist.namespace : undefined;
}

function resolveStorage(persist: FakeBackendOptions["persist"]): FakeStorage | undefined {
  if (persist === false) return undefined;
  if (typeof persist === "object" && persist.storage !== undefined) {
    return persist.storage;
  }
  try {
    // Node has no `localStorage`, and a browser can block access to it.
    const storage = (globalThis as { localStorage?: FakeStorage }).localStorage;
    return storage ?? undefined;
  } catch {
    return undefined;
  }
}

function pickLatency(latency: FakeLatency, random: Random): number {
  const draw = random();
  if (typeof latency === "number") return Math.max(0, latency);
  const [min, max] = latency;
  return Math.max(0, min + draw * (max - min));
}

function newId(records: ReadonlyMap<string, Row>): string {
  // `randomUUID` exists only in a secure context, for example `localhost` or HTTPS.
  const crypto = (globalThis as { crypto?: Partial<Crypto> }).crypto;
  for (;;) {
    const id =
      crypto?.randomUUID !== undefined
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
    if (!records.has(id)) return id;
  }
}

function checkKnownKeys(state: ModelState, source: Row): void {
  for (const key of Object.keys(source)) {
    if (!state.fields.has(key)) {
      throw new FakeBackendError(
        "invalid",
        `"${state.model.name}" has no stored field "${key}".`,
      );
    }
  }
}

function checkValue(model: string, key: string, field: AnyField, value: unknown): void {
  const meta = field.meta;
  let valid: boolean;
  if (value === null) {
    valid = meta.nullable;
  } else {
    switch (meta.kind) {
      case "id":
      case "string":
      case "belongsTo":
        valid = typeof value === "string";
        break;
      case "number":
        valid = typeof value === "number";
        break;
      case "boolean":
        valid = typeof value === "boolean";
        break;
      case "date":
        valid = value instanceof Date;
        break;
      case "enum":
        valid = typeof value === "string" && (meta.values ?? []).includes(value);
        break;
    }
  }
  if (!valid) {
    throw new FakeBackendError(
      "invalid",
      `"${model}.${key}" does not accept the value ${String(value)}.`,
    );
  }
}

/** Copy a record from initial or saved data. Turn a saved date string into a `Date`. */
function reviveRow(state: ModelState, value: unknown): Row {
  if (typeof value !== "object" || value === null) {
    throw new Error(`A record of "${state.model.name}" is not an object.`);
  }
  const row: Row = {};
  for (const [key, item] of Object.entries(value)) {
    const field = state.fields.get(key);
    if (field === undefined) {
      throw new Error(`"${state.model.name}" has no stored field "${key}".`);
    }
    row[key] =
      field.meta.kind === "date" && (typeof item === "string" || typeof item === "number")
        ? new Date(item)
        : structuredClone(item);
  }
  return row;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return Object.is(a, b);
}

/**
 * Compare two field values. `undefined` and `null` sort after other values in
 * each direction.
 */
function compareValues(a: unknown, b: unknown, descending: boolean): number {
  const aEmpty = a === undefined || a === null;
  const bEmpty = b === undefined || b === null;
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  const result = compareFilled(a, b);
  return descending ? -result : result;
}

function compareFilled(a: unknown, b: unknown): number {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b);
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return 0;
}

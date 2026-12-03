/**
 * Scenarios: `defineScenario()` and the functions that turn a scenario into data
 * and a fake backend.
 */

import { generateData, hash, type GenerateDataOptions, type GenerateOverrides, type GeneratedData } from "../data/generate/generate.js";
import type { Model } from "../data/model.js";
import { createFakeBackend, type FakeBackend, type FakeCallOptions, type FakeStorage } from "../data/store/backend.js";
import { checkFlow, type Flow } from "./flow.js";

/**
 * A persona: a fake user that can log in to the prototype. The login screen
 * lists the personas of the active scenario. Rapido stores no password.
 */
export interface Persona<M extends Model = Model> {
  /** The id of the persona, for example `"admin"`. Each persona of a scenario has a different id. */
  readonly id: string;
  /** The name that the login screen shows, for example `"Ada (admin)"`. */
  readonly name: string;
  /** A short text that tells what the persona can do. */
  readonly description?: string;
  /**
   * The model of the user record of the persona. Give it together with
   * `userId`. The model must be in the `models` of the scenario.
   */
  readonly model?: M;
  /**
   * The primary key of the user record of the persona. `useCurrentUser()`
   * reads this record. Give the record a fixed id in `overrides`.
   */
  readonly userId?: string;
}

/** The definition of a scenario. Give it to `defineScenario()`. */
export interface ScenarioOptions<M extends Model = Model> {
  /**
   * The name of the scenario, for example `"empty-inbox"`. Each scenario in a
   * prototype must have a different name. Use letters, digits and `-`, because a
   * URL can hold the name.
   */
  readonly name: string;
  /** A short text that tells what the scenario shows. */
  readonly description?: string;
  /**
   * The models of the prototype. The scenario generates records for each model.
   * Put the list in one file, for example `models.ts`, and import it into each
   * scenario.
   */
  readonly models: readonly M[];
  /** The seed of the generator. The same seed gives the same data. The default is 1. */
  readonly seed?: number;
  /** The number of records for each model, by model name. The default is 10. */
  readonly counts?: GenerateDataOptions<M>["counts"];
  /** The reference date for relative dates. See `generateData()`. */
  readonly refDate?: Date | string | number;
  /**
   * The records to change or to add, by model name. An entry with the `id` of a
   * generated record changes that record. An entry with a new `id`, or with no
   * `id`, adds a record. See `generateData()`.
   */
  readonly overrides?: GenerateOverrides<M>;
  /**
   * The personas of the scenario: the fake users that can log in. The login
   * screen lists them. See `useCurrentUser()`.
   */
  readonly personas?: readonly Persona<M>[];
  /**
   * The user at the start, or `null` for no user.
   *
   * If the scenario has `personas`, this is the id of the persona that is logged
   * in at the start. A `null` value or no value starts with no login. If the
   * scenario has no personas, this is the primary key of the user record. Give
   * the record a fixed id in `overrides`.
   */
  readonly currentUser?: string | null;
  /** If `true`, the prototype starts with this scenario. The default is the first scenario. */
  readonly default?: boolean;
  /**
   * A guided list of steps for a demo or a user test. The scenario toolbar shows
   * the current step. See `Flow` and `useFlow()`.
   */
  readonly flow?: Flow;
}

/** A scenario: a preset of data and state. `defineScenario()` makes it. */
export type Scenario<M extends Model = Model> = ScenarioOptions<M>;

/** The scenarios that `defineScenario()` made. */
const defined = new WeakSet();

/**
 * Define a scenario: a preset of data and state for the prototype.
 *
 * Put each scenario in its own file in `scenarios/`, as the default export.
 * Rapido loads each file, except a file with a name that starts with `_`.
 *
 * @example
 * // scenarios/busy-team.ts
 * import { defineScenario } from "@kontextmachine/rapido";
 * import { models, User } from "../models";
 *
 * export default defineScenario({
 *   name: "busy-team",
 *   models,
 *   seed: 7,
 *   counts: { User: 20, Task: 200 },
 *   overrides: { User: [{ id: "me", name: "Ada Lovelace" }] },
 *   currentUser: "me",
 * });
 */
export function defineScenario<const M extends Model>(options: ScenarioOptions<M>): Scenario<M> {
  if (typeof options.name !== "string" || options.name.trim() === "") {
    throw new Error("defineScenario: the scenario needs a name.");
  }
  if (!Array.isArray(options.models) || options.models.length === 0) {
    throw new Error(`defineScenario: the scenario "${options.name}" needs at least one model in "models".`);
  }
  if (options.personas !== undefined) checkPersonas(options);
  if (options.flow !== undefined) checkFlow(options.flow, `defineScenario: the scenario "${options.name}"`);
  const scenario = Object.freeze({ ...options });
  defined.add(scenario);
  return scenario;
}

/** Check the personas of a scenario and its `currentUser`. */
function checkPersonas(options: ScenarioOptions): void {
  const where = `defineScenario: the scenario "${options.name}"`;
  const personas: readonly unknown[] = Array.isArray(options.personas) ? options.personas : [];
  if (personas.length === 0) {
    throw new Error(`${where} needs at least one persona in "personas", or no "personas" field.`);
  }
  const ids = new Set<string>();
  for (const item of personas) {
    const persona = item as Partial<Persona> | null;
    if (typeof persona?.id !== "string" || persona.id.trim() === "") {
      throw new Error(`${where} has a persona without an id.`);
    }
    if (typeof persona.name !== "string" || persona.name.trim() === "") {
      throw new Error(`${where} has the persona "${persona.id}" without a name.`);
    }
    if (ids.has(persona.id)) {
      throw new Error(`${where} has two personas with the id "${persona.id}".`);
    }
    ids.add(persona.id);
    if ((persona.model === undefined) !== (persona.userId === undefined)) {
      throw new Error(`${where}: the persona "${persona.id}" needs both "model" and "userId", or neither.`);
    }
    if (persona.model !== undefined && !options.models.includes(persona.model)) {
      throw new Error(
        `${where}: the model of the persona "${persona.id}" is not in the "models" of the scenario.`,
      );
    }
  }
  const start = options.currentUser;
  if (typeof start === "string" && !ids.has(start)) {
    const known = [...ids].map((id) => `"${id}"`).join(", ");
    throw new Error(`${where}: "currentUser" is "${start}", but no persona has that id. The personas are ${known}.`);
  }
}

/** Return `true` if the value is a scenario that `defineScenario()` made. */
export function isScenario(value: unknown): value is Scenario {
  return typeof value === "object" && value !== null && defined.has(value);
}

/**
 * Check a list of scenarios.
 *
 * @throws If the list is empty, if an item is not a scenario, if two scenarios
 *   have the same name, or if two scenarios have `default: true`.
 */
export function checkScenarios(scenarios: readonly unknown[]): asserts scenarios is readonly Scenario[] {
  if (scenarios.length === 0) throw new Error("The prototype has no scenario.");
  const names = new Set<string>();
  let defaults = 0;
  for (const scenario of scenarios) {
    if (!isScenario(scenario)) {
      throw new Error("Each scenario must come from defineScenario().");
    }
    if (names.has(scenario.name)) {
      throw new Error(`Two scenarios have the name "${scenario.name}".`);
    }
    names.add(scenario.name);
    if (scenario.default === true) defaults += 1;
  }
  if (defaults > 1) throw new Error("Only one scenario can have `default: true`.");
}

/**
 * Return a scenario from a list.
 *
 * If you give a name, return the scenario with that name. Otherwise, return the
 * scenario with `default: true`, or the first scenario.
 *
 * @throws If the list is not valid, or if no scenario has the name.
 */
export function pickScenario<S extends Scenario>(scenarios: readonly S[], name?: string): S {
  checkScenarios(scenarios);
  if (name !== undefined) {
    const found = scenarios.find((scenario) => scenario.name === name);
    if (found === undefined) {
      const known = scenarios.map((scenario) => `"${scenario.name}"`).join(", ");
      throw new Error(`No scenario has the name "${name}". The scenarios are ${known}.`);
    }
    return found;
  }
  return scenarios.find((scenario) => scenario.default === true) ?? (scenarios[0] as S);
}

/** Generate the data of a scenario. The same scenario gives the same data. */
export function generateScenarioData<M extends Model>(scenario: Scenario<M>): GeneratedData<M> {
  return generateData<M>({
    models: scenario.models,
    ...(scenario.counts === undefined ? {} : { counts: scenario.counts }),
    ...(scenario.seed === undefined ? {} : { seed: scenario.seed }),
    ...(scenario.refDate === undefined ? {} : { refDate: scenario.refDate }),
    ...(scenario.overrides === undefined ? {} : { overrides: scenario.overrides }),
  });
}

/** The options of `createScenarioBackend()`. */
export interface ScenarioBackendOptions extends FakeCallOptions {
  /**
   * If `false`, the backend keeps the data only in memory. The default is `true`:
   * the backend saves the data of each scenario under its own key.
   */
  readonly persist?: boolean;
  /** The storage. The default is `globalThis.localStorage`. */
  readonly storage?: FakeStorage;
  /** The seed of the random numbers for latency and simulated errors. */
  readonly seed?: number;
}

/** The namespace of the saved data of a scenario. The storage key is `rapido:fake-backend:scenario:<name>`. */
export function scenarioNamespace(scenario: Scenario): string {
  return `scenario:${scenario.name}`;
}

/**
 * Make a fake backend that holds the data of a scenario.
 *
 * The backend saves the data of each scenario under its own key. It also saves a
 * hash of the generated data. If the scenario changes, for example its seed or its
 * overrides, the hash changes. The backend then discards the saved data and loads
 * the new data.
 *
 * `backend.reset()` restores the data of the scenario.
 */
export function createScenarioBackend(scenario: Scenario, options: ScenarioBackendOptions = {}): FakeBackend {
  const data = generateScenarioData(scenario);
  const fingerprint = hash(JSON.stringify(data)).toString(16);
  return createFakeBackend({
    models: scenario.models,
    initialData: data,
    persist:
      options.persist === false
        ? false
        : {
            namespace: scenarioNamespace(scenario),
            fingerprint,
            ...(options.storage === undefined ? {} : { storage: options.storage }),
          },
    ...(options.latency === undefined ? {} : { latency: options.latency }),
    ...(options.errorRate === undefined ? {} : { errorRate: options.errorRate }),
    ...(options.seed === undefined ? {} : { seed: options.seed }),
  });
}

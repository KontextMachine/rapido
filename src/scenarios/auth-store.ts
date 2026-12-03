/**
 * The login state of a scenario: which persona is logged in. The store keeps no
 * password.
 */

import type { FakeBackend, FakeStorage } from "../data/store/backend.js";
import type { Persona, Scenario } from "./scenario.js";

/** The options of `createScenarioAuth()`. */
export interface ScenarioAuthOptions {
  /**
   * If `false`, the store keeps the login only in memory. The default is `true`:
   * the store saves the login of each scenario under its own key.
   */
  readonly persist?: boolean;
  /** The storage. The default is `globalThis.localStorage`. */
  readonly storage?: FakeStorage;
  /** The fake backend that holds the user records of the personas. `useCurrentUser()` reads them. */
  readonly backend?: FakeBackend;
}

/** The login state of one scenario. `createScenarioAuth()` makes it. */
export interface ScenarioAuth {
  /** The scenario. */
  readonly scenario: Scenario;
  /** The personas of the scenario. The list is empty if the scenario has no personas. */
  readonly personas: readonly Persona[];
  /** The fake backend that holds the user records, if any. */
  readonly backend: FakeBackend | undefined;
  /** The storage key, or `undefined` if the store keeps the login only in memory. */
  readonly storageKey: string | undefined;
  /** Return the persona that is logged in, or `null`. */
  current(): Persona | null;
  /**
   * Log in as a persona.
   *
   * @throws If no persona of the scenario has the id.
   */
  login(personaId: string): void;
  /** Log out. */
  logout(): void;
  /** Restore the login at the start of the scenario. See `currentUser` in `defineScenario()`. */
  reset(): void;
  /** Call `listener` after each change of the login. Return a function that stops the calls. */
  subscribe(listener: () => void): () => void;
}

const STORAGE_PREFIX = "rapido:auth:";

/** The storage key of the login of a scenario: `rapido:auth:scenario:<name>`. */
export function scenarioAuthKey(scenario: Scenario): string {
  return `${STORAGE_PREFIX}scenario:${scenario.name}`;
}

interface SavedLogin {
  readonly persona: string | null;
}

/**
 * Make the login state of a scenario.
 *
 * The store saves the login of each scenario under its own key, so the login
 * survives a reload. If no login is saved, the persona in `currentUser` of the
 * scenario is logged in. `reset()` restores that start login.
 */
export function createScenarioAuth(scenario: Scenario, options: ScenarioAuthOptions = {}): ScenarioAuth {
  const personas: readonly Persona[] = scenario.personas ?? [];
  const byId = new Map(personas.map((persona) => [persona.id, persona]));
  const start = personas.length > 0 ? (byId.get(scenario.currentUser ?? "") ?? null) : null;
  const storage = options.persist === false ? undefined : (options.storage ?? defaultStorage());
  const storageKey = storage === undefined ? undefined : scenarioAuthKey(scenario);
  const listeners = new Set<() => void>();

  const load = (): Persona | null => {
    if (storage === undefined || storageKey === undefined) return start;
    try {
      const text = storage.getItem(storageKey);
      if (text === null) return start;
      const saved = JSON.parse(text) as Partial<SavedLogin> | null;
      if (saved?.persona === null) return null;
      // An unknown id comes from an old version of the scenario. Use the start login.
      return byId.get(String(saved?.persona)) ?? start;
    } catch {
      return start;
    }
  };

  let current = load();

  const save = (value: SavedLogin | undefined) => {
    if (storage === undefined || storageKey === undefined) return;
    try {
      if (value === undefined) storage.removeItem(storageKey);
      else storage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // A full or blocked storage must not break the prototype. The login stays in memory.
    }
  };

  const change = (next: Persona | null) => {
    current = next;
    for (const listener of [...listeners]) listener();
  };

  return {
    scenario,
    personas,
    backend: options.backend,
    storageKey,
    current: () => current,
    login(personaId) {
      const persona = byId.get(personaId);
      if (persona === undefined) {
        const known = personas.map((item) => `"${item.id}"`).join(", ");
        throw new Error(
          `No persona of the scenario "${scenario.name}" has the id "${personaId}".` +
            (known === "" ? " The scenario has no personas." : ` The personas are ${known}.`),
        );
      }
      save({ persona: persona.id });
      change(persona);
    },
    logout() {
      save({ persona: null });
      change(null);
    },
    reset() {
      save(undefined);
      change(start);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Return `globalThis.localStorage`, or `undefined` if the runtime has none or blocks it. */
export function defaultStorage(): FakeStorage | undefined {
  try {
    // Node has no `localStorage`, and a browser can block access to it.
    return (globalThis as { localStorage?: FakeStorage }).localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

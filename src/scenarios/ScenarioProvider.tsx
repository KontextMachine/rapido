/**
 * The React side of the scenarios: `<ScenarioProvider>` and `useScenario()`.
 */

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { FakeBackendProvider } from "../data/hooks/context.js";
import type { FakeBackend } from "../data/store/backend.js";
import { createScenarioBackend, pickScenario, type Scenario, type ScenarioBackendOptions } from "./scenario.js";

/** The value of `useScenario()`. */
export interface ScenarioContextValue {
  /** The active scenario. */
  readonly scenario: Scenario;
  /** All scenarios of the prototype. */
  readonly scenarios: readonly Scenario[];
  /** The fake backend that holds the data of the active scenario. */
  readonly backend: FakeBackend;
  /** The primary key of the current user record of the active scenario, or `null`. */
  readonly currentUser: string | null;
  /** Restore the data of the active scenario. This discards each change to the data. */
  readonly reset: () => void;
  /**
   * Make a different scenario active. The new scenario keeps its own saved data.
   *
   * @throws If no scenario has the name.
   */
  readonly select: (name: string) => void;
}

const ScenarioContext = createContext<ScenarioContextValue | null>(null);

/** The props of `<ScenarioProvider>`. */
export interface ScenarioProviderProps {
  /** The scenarios of the prototype. The default entry gives the files in `scenarios/`. */
  readonly scenarios: readonly Scenario[];
  /**
   * The name of the scenario at the start. The default is the scenario with
   * `default: true`, or the first scenario.
   */
  readonly initial?: string;
  /** The options of each backend, for example `latency`. Rapido reads them once. */
  readonly backendOptions?: ScenarioBackendOptions;
  readonly children?: ReactNode;
}

interface ActiveScenario {
  readonly scenario: Scenario;
  readonly backend: FakeBackend;
}

/**
 * Make the active scenario and its fake backend available to `useScenario()`.
 * The component also gives the backend to the data hooks, for example
 * `useQuery`. So a page under it needs no `<FakeBackendProvider>`. After
 * `select(name)`, the data hooks read the backend of the new scenario.
 *
 * If the prototype has a `scenarios/` directory, the default entry puts this
 * component around the router.
 */
export function ScenarioProvider({ scenarios, initial, backendOptions, children }: ScenarioProviderProps) {
  const options = useRef(backendOptions).current;
  const [active, setActive] = useState<ActiveScenario>(() => {
    const scenario = pickScenario(scenarios, initial);
    return { scenario, backend: createScenarioBackend(scenario, options) };
  });

  const select = useCallback(
    (name: string) => {
      const scenario = pickScenario(scenarios, name);
      setActive((current) =>
        current.scenario === scenario ? current : { scenario, backend: createScenarioBackend(scenario, options) },
      );
    },
    [scenarios, options],
  );

  const value = useMemo<ScenarioContextValue>(
    () => ({
      scenario: active.scenario,
      scenarios,
      backend: active.backend,
      currentUser: active.scenario.currentUser ?? null,
      reset: () => {
        active.backend.reset();
      },
      select,
    }),
    [active, scenarios, select],
  );

  return (
    <ScenarioContext.Provider value={value}>
      <FakeBackendProvider backend={active.backend}>{children}</FakeBackendProvider>
    </ScenarioContext.Provider>
  );
}

/**
 * Return the active scenario, its fake backend and the functions that change them.
 *
 * @throws If no `<ScenarioProvider>` is above the component.
 */
export function useScenario(): ScenarioContextValue {
  const value = useContext(ScenarioContext);
  if (value === null) {
    throw new Error(
      "useScenario() needs a <ScenarioProvider>. Add a scenarios/ directory, or put a <ScenarioProvider> around the app.",
    );
  }
  return value;
}

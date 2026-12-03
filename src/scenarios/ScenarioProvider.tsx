/**
 * The React side of the scenarios: `<ScenarioProvider>` and `useScenario()`.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FakeBackendProvider } from "../data/hooks/context.js";
import type { FakeBackend } from "../data/store/backend.js";
import { createScenarioBackend, pickScenario, type Scenario, type ScenarioBackendOptions } from "./scenario.js";
import { chooseInitialScenario, readScenarioParam, unknownParamMessage, writeScenarioParam } from "./url.js";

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
   * The function also puts `?scenario=<name>` in the URL, so the URL opens the
   * same scenario.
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
   * `default: true`, or the first scenario. The `?scenario=<name>` URL parameter
   * comes before this prop.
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
 * At the start, the component reads the `?scenario=<name>` URL parameter. If no
 * scenario has that name, the component writes a warning and ignores the parameter.
 *
 * If the prototype has a `scenarios/` directory, the default entry puts this
 * component around the router.
 */
export function ScenarioProvider({ scenarios, initial, backendOptions, children }: ScenarioProviderProps) {
  const options = useRef(backendOptions).current;
  const [start] = useState(() => chooseInitialScenario(scenarios, initial, readScenarioParam()));
  const [active, setActive] = useState<ActiveScenario>(() => ({
    scenario: start.scenario,
    backend: createScenarioBackend(start.scenario, options),
  }));

  // StrictMode runs each effect two times. The ref keeps the warning to one.
  const warned = useRef(false);
  useEffect(() => {
    if (start.unknownParam === null || warned.current) return;
    warned.current = true;
    console.warn(unknownParamMessage(start.unknownParam, scenarios));
  }, [start, scenarios]);

  const select = useCallback(
    (name: string) => {
      const scenario = pickScenario(scenarios, name);
      writeScenarioParam(scenario.name);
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

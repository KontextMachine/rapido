/**
 * The React side of the scenarios: `<ScenarioProvider>` and `useScenario()`.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { FakeBackendProvider } from "../data/hooks/context.js";
import type { FakeBackend } from "../data/store/backend.js";
import type { RouterHistory } from "../router/history.js";
import { useOptionalRouter } from "../router/Router.js";
import { AuthProvider } from "./auth.js";
import { createScenarioAuth, type ScenarioAuth } from "./auth-store.js";
import { createFlowRunner, type FlowRunner, type FlowSnapshot } from "./flow.js";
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
  /**
   * The `currentUser` value of the active scenario, or `null`. It does not
   * change after a login. `useCurrentUser()` returns the persona that is logged in.
   */
  readonly currentUser: string | null;
  /**
   * Restore the data and the login of the active scenario. This discards each
   * change to the data.
   */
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
const FlowContext = createContext<FlowRunner | null>(null);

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
  /**
   * The router history. A flow step with `navigate` opens its path through it,
   * and the flow checks run again after each change of the location. The default
   * entry gives the history of the router. If the provider is inside a
   * `<Router>`, the default is the history of that router.
   */
  readonly history?: RouterHistory;
  readonly children?: ReactNode;
}

interface ActiveScenario {
  readonly scenario: Scenario;
  readonly backend: FakeBackend;
  readonly auth: ScenarioAuth;
  readonly flow: FlowRunner;
}

function activate(scenario: Scenario, options: ScenarioBackendOptions | undefined): ActiveScenario {
  const backend = createScenarioBackend(scenario, options);
  const auth = createScenarioAuth(scenario, {
    backend,
    ...(options?.persist === undefined ? {} : { persist: options.persist }),
    ...(options?.storage === undefined ? {} : { storage: options.storage }),
  });
  const flow = createFlowRunner(scenario, {
    backend,
    auth,
    ...(options?.persist === undefined ? {} : { persist: options.persist }),
    ...(options?.storage === undefined ? {} : { storage: options.storage }),
  });
  return { scenario, backend, auth, flow };
}

/**
 * Make the active scenario and its fake backend available to `useScenario()`.
 * The component also gives the backend to the data hooks, for example
 * `useQuery`. So a page under it needs no `<FakeBackendProvider>`. After
 * `select(name)`, the data hooks read the backend of the new scenario.
 *
 * The component also gives the login state of the active scenario to
 * `useCurrentUser()` and `useAuth()`. Each scenario keeps its own login.
 *
 * At the start, the component reads the `?scenario=<name>` URL parameter. If no
 * scenario has that name, the component writes a warning and ignores the parameter.
 *
 * If the prototype has a `scenarios/` directory, the default entry puts this
 * component around the router.
 */
export function ScenarioProvider({ scenarios, initial, backendOptions, history: historyProp, children }: ScenarioProviderProps) {
  const options = useRef(backendOptions).current;
  const [start] = useState(() => chooseInitialScenario(scenarios, initial, readScenarioParam()));
  const [active, setActive] = useState<ActiveScenario>(() => activate(start.scenario, options));

  // StrictMode runs each effect two times. The ref keeps the warning to one.
  const warned = useRef(false);
  useEffect(() => {
    if (start.unknownParam === null || warned.current) return;
    warned.current = true;
    console.warn(unknownParamMessage(start.unknownParam, scenarios));
  }, [start, scenarios]);

  const router = useOptionalRouter();
  const history = historyProp ?? router?.history ?? null;
  useEffect(() => {
    active.flow.start(history);
    return () => {
      active.flow.stop();
    };
  }, [active, history]);

  const select = useCallback(
    (name: string) => {
      const scenario = pickScenario(scenarios, name);
      writeScenarioParam(scenario.name);
      setActive((current) =>
        current.scenario === scenario ? current : activate(scenario, options),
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
        active.auth.reset();
      },
      select,
    }),
    [active, scenarios, select],
  );

  return (
    <ScenarioContext.Provider value={value}>
      <FlowContext.Provider value={active.flow}>
        <FakeBackendProvider backend={active.backend}>
          <AuthProvider auth={active.auth}>{children}</AuthProvider>
        </FakeBackendProvider>
      </FlowContext.Provider>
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

/** The value of `useFlow()`. */
export interface FlowValue extends FlowSnapshot {
  /** Go to the next step. After the last step, the flow is finished. */
  readonly next: () => void;
  /** Go to the earlier step and open its path again. The data does not change. */
  readonly back: () => void;
  /** Restore the data and the login of the active scenario, and go to step 1. */
  readonly restart: () => void;
}

/**
 * Return the flow of the active scenario, its current step and the functions
 * that move through the steps. Use it to build your own flow UI. If the
 * scenario has no flow, `flow` is `null`.
 *
 * @example
 * const { flow, step, index, count, next } = useFlow();
 * if (flow === null || step === null) return null;
 * return <p>Step {index + 1} of {count}: {step.title} <button onClick={next}>Next</button></p>;
 *
 * @throws If no `<ScenarioProvider>` is above the component.
 */
export function useFlow(): FlowValue {
  const runner = useContext(FlowContext);
  if (runner === null) {
    throw new Error(
      "useFlow() needs a <ScenarioProvider>. Add a scenarios/ directory, or put a <ScenarioProvider> around the app.",
    );
  }
  const subscribe = useCallback((listener: () => void) => runner.subscribe(listener), [runner]);
  const read = useCallback(() => runner.snapshot(), [runner]);
  const snapshot = useSyncExternalStore(subscribe, read, read);
  return useMemo(
    () => ({
      ...snapshot,
      next: () => {
        runner.next();
      },
      back: () => {
        runner.back();
      },
      restart: () => {
        runner.restart();
      },
    }),
    [runner, snapshot],
  );
}

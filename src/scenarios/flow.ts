/**
 * Scenario flows: a guided list of steps for a demo or a user test. A scenario
 * can have one flow. The flow runner moves through the steps, runs their
 * actions and checks, and saves the current step.
 */

import type { FakeBackend, FakeStorage } from "../data/store/backend.js";
import type { RouterHistory, RouterLocation } from "../router/history.js";
import type { NavigateOptions } from "../router/Router.js";
import type { CurrentUser } from "./auth.js";
import type { ScenarioAuth } from "./auth-store.js";
import type { Scenario } from "./scenario.js";

/** The values that `enter` and `until` of a flow step get. */
export interface FlowContext {
  /** The active scenario. */
  readonly scenario: Scenario;
  /** The fake backend of the active scenario. Use it to read or change the data. */
  readonly backend: FakeBackend;
  /**
   * The persona that is logged in and its user record, or `null` if no persona
   * is logged in. The value has the same shape as the value of `useCurrentUser()`.
   */
  readonly user: CurrentUser | null;
  /** The current location of the router, or `null` if the flow has no router history. */
  readonly location: RouterLocation | null;
  /** Go to a different page of the prototype. If the flow has no router history, this does nothing. */
  readonly navigate: (to: string, options?: NavigateOptions) => void;
}

/** One step of a flow. */
export interface FlowStep {
  /** The title of the step, for example `"Log in as Ada"`. */
  readonly title: string;
  /** The text that tells the user what to do in this step. */
  readonly instructions: string;
  /**
   * The path that the app opens when the flow reaches the step, for example
   * `"/projects/launch"`. The path starts with `/`. Back also opens it.
   */
  readonly navigate?: string;
  /**
   * An action that runs when the flow reaches the step by Next, by `until` or
   * by Restart. For example, a data change through `ctx.backend`. Back does not
   * run it again.
   */
  readonly enter?: (ctx: FlowContext) => void | Promise<void>;
  /**
   * A check. When it returns `true`, the flow moves to the next step by itself.
   * The flow runs the check again after each change to the data, to the login
   * and to the location.
   */
  readonly until?: (ctx: FlowContext) => boolean | Promise<boolean>;
}

/** A flow: a title and a list of steps. Give it as `flow` to `defineScenario()`. */
export interface Flow {
  /** The title of the flow, for example `"Finish the launch"`. */
  readonly title: string;
  /** The steps of the flow, in order. The flow needs at least one step. */
  readonly steps: readonly FlowStep[];
}

/** The state of a flow at one moment. */
export interface FlowSnapshot {
  /** The flow of the active scenario, or `null` if the scenario has no flow. */
  readonly flow: Flow | null;
  /**
   * The index of the current step, from 0. After the last step, the index is
   * equal to the number of steps.
   */
  readonly index: number;
  /** The current step, or `null` if the flow is finished or the scenario has no flow. */
  readonly step: FlowStep | null;
  /** The number of steps. */
  readonly count: number;
  /** `true` after the last step. */
  readonly finished: boolean;
}

/**
 * Check a flow.
 *
 * @throws If the flow has no title, has no steps, or has a step that is not valid.
 */
export function checkFlow(flow: unknown, where: string): asserts flow is Flow {
  const value = flow as Partial<Flow> | null;
  if (typeof value !== "object" || value === null) {
    throw new Error(`${where}: "flow" must be an object with "title" and "steps".`);
  }
  if (typeof value.title !== "string" || value.title.trim() === "") {
    throw new Error(`${where}: the flow needs a "title".`);
  }
  if (!Array.isArray(value.steps) || value.steps.length === 0) {
    throw new Error(`${where}: the flow needs at least one step in "steps".`);
  }
  value.steps.forEach((item: unknown, index) => {
    const step = item as Partial<FlowStep> | null;
    const at = `${where}: step ${String(index + 1)} of the flow`;
    if (typeof step !== "object" || step === null) throw new Error(`${at} must be an object.`);
    if (typeof step.title !== "string" || step.title.trim() === "") throw new Error(`${at} needs a "title".`);
    if (typeof step.instructions !== "string") throw new Error(`${at} needs "instructions" text.`);
    if (step.navigate !== undefined && (typeof step.navigate !== "string" || !step.navigate.startsWith("/"))) {
      throw new Error(`${at}: "navigate" must be a path that starts with "/".`);
    }
    if (step.enter !== undefined && typeof step.enter !== "function") {
      throw new Error(`${at}: "enter" must be a function.`);
    }
    if (step.until !== undefined && typeof step.until !== "function") {
      throw new Error(`${at}: "until" must be a function.`);
    }
  });
}

const STORAGE_PREFIX = "rapido:flow:";

/** The storage key of the flow step of a scenario: `rapido:flow:scenario:<name>`. */
export function scenarioFlowKey(scenario: Scenario): string {
  return `${STORAGE_PREFIX}scenario:${scenario.name}`;
}

interface SavedFlow {
  /** The number of steps when the runner saved the state. */
  readonly count: number;
  readonly index: number;
  readonly armed: boolean;
}

/** The options of `createFlowRunner()`. */
export interface FlowRunnerOptions {
  readonly backend: FakeBackend;
  readonly auth: ScenarioAuth;
  /** If `false`, the runner keeps the step only in memory. The default is `true`. */
  readonly persist?: boolean;
  /** The storage. The default is `globalThis.localStorage`. */
  readonly storage?: FakeStorage;
}

/** The flow runner of one scenario. `createFlowRunner()` makes it. */
export interface FlowRunner {
  /** Return the current state. The same state gives the same object. */
  snapshot(): FlowSnapshot;
  /** Call `listener` after each change of the state. Return a function that stops the calls. */
  subscribe(listener: () => void): () => void;
  /**
   * Start the runner with a router history, or `null`. If no step is saved, the
   * flow reaches step 1. Otherwise, the flow stays at the saved step.
   */
  start(history: RouterHistory | null): void;
  /** Stop the checks. A later `start()` continues at the same step. */
  stop(): void;
  /** Go to the next step. After the last step, the flow is finished. */
  next(): void;
  /** Go to the earlier step. The data does not change. */
  back(): void;
  /** Restore the data and the login of the scenario, and go to step 1. */
  restart(): void;
}

/**
 * Make the flow runner of a scenario.
 *
 * The runner saves the current step of each scenario under its own key, so the
 * step survives a reload.
 *
 * A step that the flow reaches by Back does not move on by itself while its
 * check stays `true`. The check must return `false` one time first. So Back
 * always works, also when the earlier step is already done.
 */
export function createFlowRunner(scenario: Scenario, options: FlowRunnerOptions): FlowRunner {
  const { backend, auth } = options;
  const flow = scenario.flow ?? null;
  const count = flow?.steps.length ?? 0;
  const storage = options.persist === false || flow === null ? undefined : (options.storage ?? defaultStorage());
  const storageKey = scenarioFlowKey(scenario);
  const listeners = new Set<() => void>();

  const load = (): SavedFlow | null => {
    if (storage === undefined) return null;
    try {
      const text = storage.getItem(storageKey);
      if (text === null) return null;
      const saved = JSON.parse(text) as Partial<SavedFlow> | null;
      // A different number of steps comes from an old version of the flow. Start again.
      if (saved?.count !== count || typeof saved.index !== "number") return null;
      if (!Number.isInteger(saved.index) || saved.index < 0 || saved.index > count) return null;
      return { count, index: saved.index, armed: saved.armed !== false };
    } catch {
      return null;
    }
  };

  const save = () => {
    if (storage === undefined) return;
    try {
      storage.setItem(storageKey, JSON.stringify({ count, index, armed } satisfies SavedFlow));
    } catch {
      // A full or blocked storage must not break the prototype. The step stays in memory.
    }
  };

  const saved = load();
  /** `true` after the flow reached a step one time. A saved step counts. */
  let begun = saved !== null;
  let index = saved?.index ?? 0;
  /** If `false`, a `true` result of the check does not move the flow on. See the function doc. */
  let armed = saved?.armed ?? true;
  /** It increases at each step change. An old check or action then has no effect. */
  let epoch = 0;
  /** The `enter` action of the current step, while it runs. The checks wait for it. */
  let entering: Promise<void> = Promise.resolve();
  let history: RouterHistory | null = null;
  let stops: (() => void)[] = [];
  let running = false;
  let warned = false;
  let snapshot = makeSnapshot();

  function makeSnapshot(): FlowSnapshot {
    const step = flow !== null && index < count ? (flow.steps[index] ?? null) : null;
    return { flow, index, step, count, finished: flow !== null && index >= count };
  }

  const notify = () => {
    snapshot = makeSnapshot();
    for (const listener of [...listeners]) listener();
  };

  const navigate = (to: string, navigateOptions?: NavigateOptions) => {
    if (history === null) {
      if (!warned) {
        warned = true;
        console.warn(
          `The flow of the scenario "${scenario.name}" cannot open "${to}", because it has no router history. ` +
            "Give the history to <ScenarioProvider>, or put the provider inside the <Router>.",
        );
      }
      return;
    }
    if (navigateOptions?.replace === true) history.replace(to);
    else history.push(to);
  };

  const context = async (): Promise<FlowContext> => {
    const persona = auth.current();
    let user: CurrentUser | null = null;
    if (persona !== null) {
      let record: Record<string, unknown> | null | undefined;
      if (persona.model !== undefined && persona.userId !== undefined) {
        try {
          const found = await backend.collection(persona.model).get(persona.userId, { latency: 0, errorRate: 0 });
          record = found ?? null;
        } catch {
          record = undefined;
        }
      }
      user = { persona, user: record };
    }
    return { scenario, backend, user, location: history?.location() ?? null, navigate };
  };

  const report = (what: string, error: unknown) => {
    console.error(`The flow of the scenario "${scenario.name}" failed in ${what}.`, error);
  };

  /** Run the check of the current step. If it returns `true`, go to the next step. */
  const check = () => {
    if (!running || flow === null) return;
    const at = epoch;
    const step = flow.steps[index];
    if (step?.until === undefined) return;
    const until = step.until;
    // A step change or `stop()` while the check waits makes the result stale.
    const stale = () => at !== epoch || !running;
    void entering
      .then(async () => {
        if (stale()) return;
        const done = await until(await context());
        if (stale()) return;
        if (!done) {
          if (!armed) {
            armed = true;
            save();
          }
          return;
        }
        if (armed) reach(index + 1);
      })
      .catch((error: unknown) => {
        if (at === epoch) report(`the check of step ${String(index + 1)}`, error);
      });
  };

  /** Go to a step by Next, by the check, by Restart or at the start: open its path and run its action. */
  const reach = (target: number) => {
    if (flow === null) return;
    epoch += 1;
    begun = true;
    index = Math.min(Math.max(target, 0), count);
    armed = true;
    // Save before the action runs. A second start, for example in StrictMode, then does not run it again.
    save();
    notify();
    const step = flow.steps[index];
    if (step === undefined) return;
    if (step.navigate !== undefined) navigate(step.navigate);
    const enter = step.enter;
    if (enter !== undefined) {
      const at = epoch;
      entering = context()
        .then((ctx) => enter(ctx))
        .catch((error: unknown) => {
          report(`the action of step ${String(at === epoch ? index + 1 : target + 1)}`, error);
        });
    } else {
      entering = Promise.resolve();
    }
    check();
  };

  return {
    snapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start(nextHistory) {
      if (flow === null) return;
      if (running) this.stop();
      history = nextHistory;
      running = true;
      stops = [backend.subscribe(check), auth.subscribe(check)];
      if (history !== null) stops.push(history.listen(check));
      if (!begun) reach(0);
      else check();
    },
    stop() {
      running = false;
      epoch += 1;
      for (const stop of stops) stop();
      stops = [];
    },
    next() {
      if (flow === null || index >= count) return;
      reach(index + 1);
    },
    back() {
      if (flow === null || index === 0) return;
      epoch += 1;
      index -= 1;
      armed = false;
      entering = Promise.resolve();
      save();
      notify();
      const path = flow.steps[index]?.navigate;
      if (path !== undefined) navigate(path);
      check();
    },
    restart() {
      if (flow === null) return;
      backend.reset();
      auth.reset();
      reach(0);
    },
  };
}

function defaultStorage(): FakeStorage | undefined {
  try {
    // Node has no `localStorage`, and a browser can block access to it.
    return (globalThis as { localStorage?: FakeStorage }).localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

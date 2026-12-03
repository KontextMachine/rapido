// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createBrowserHistory,
  createFakeBackend,
  createFlowRunner,
  createHashHistory,
  createScenarioAuth,
  defineModel,
  defineScenario,
  f,
  Router,
  ScenarioProvider,
  ScenarioToolbar,
  scenarioFlowKey,
  useAuth,
  useFlow,
  useLocation,
  useScenario,
  type FakeBackend,
  type FlowStep,
  type RouterHistory,
  type RouteTable,
} from "../index.js";

const User = defineModel("User", { id: f.id(), name: f.string() });
const Task = defineModel("Task", { id: f.id(), title: f.string(), done: f.boolean() });
const models = [User, Task];

const people = [
  { id: "ada", name: "Ada" },
  { id: "ben", name: "Ben" },
];
const personas = [
  { id: "ada", name: "Ada (admin)", model: User, userId: "ada" },
  { id: "ben", name: "Ben (member)", model: User, userId: "ben" },
];

/** The number of calls of the `enter` action of step 3. */
let enters = 0;

const steps: FlowStep[] = [
  {
    title: "Log in as Ada",
    instructions: "Choose Ada on the login screen.",
    until: ({ user }) => user?.persona.id === "ada" && user.user?.name === "Ada",
  },
  { title: "Open the launch project", instructions: "The app opens the project.", navigate: "/projects/launch" },
  {
    title: "Mark the task done",
    instructions: "Tick the task.",
    enter: async ({ backend }) => {
      enters += 1;
      await backend.collection(Task).update("first", { done: false });
    },
    until: async ({ backend }) => (await backend.collection(Task).get("first"))?.done === true,
  },
];

const launch = defineScenario({
  name: "launch",
  models,
  counts: { User: 0, Task: 0 },
  overrides: { User: people, Task: [{ id: "first", title: "Write the announcement", done: true }] },
  personas,
  currentUser: null,
  default: true,
  flow: { title: "Finish the launch", steps },
});

const other = defineScenario({
  name: "other",
  models,
  counts: { User: 0, Task: 0 },
  overrides: { User: people },
  personas,
  currentUser: "ben",
  flow: {
    title: "A short tour",
    steps: [
      { title: "Look around", instructions: "Read the page." },
      { title: "Done", instructions: "That is all." },
    ],
  },
});

const plain = defineScenario({ name: "plain", models, counts: { User: 0, Task: 0 } });

let backend: FakeBackend | undefined;

function Page() {
  const { pathname } = useLocation();
  const { login } = useAuth();
  const scenario = useScenario();
  backend = scenario.backend;
  return (
    <div>
      <p data-testid="path">{pathname}</p>
      <button
        type="button"
        onClick={() => {
          login("ada");
        }}
      >
        Log in as Ada
      </button>
      <button
        type="button"
        onClick={() => {
          void scenario.backend.collection(Task).update("first", { done: true });
        }}
      >
        Tick
      </button>
      <button
        type="button"
        onClick={() => {
          void scenario.backend.collection(Task).update("first", { done: false });
        }}
      >
        Untick
      </button>
      <button
        type="button"
        onClick={() => {
          scenario.select("other");
        }}
      >
        Other scenario
      </button>
      <button
        type="button"
        onClick={() => {
          scenario.select("launch");
        }}
      >
        Launch scenario
      </button>
    </div>
  );
}

const routes: RouteTable = {
  routes: [
    { path: "/", component: Page, layouts: [] },
    { path: "/projects/:id", component: Page, layouts: [] },
  ],
};

/** Render the app as the default entry does: the provider around the router and the toolbar. */
function renderApp(history: RouterHistory, scenarios = [launch, other, plain]) {
  return render(
    <StrictMode>
      <ScenarioProvider scenarios={scenarios} backendOptions={{ latency: 0 }} history={history}>
        <Router routes={routes} history={history} />
        <ScenarioToolbar />
      </ScenarioProvider>
    </StrictMode>,
  );
}

function progress(): string {
  return screen.getByTestId("rapido-flow-progress").textContent;
}

async function taskDone(): Promise<boolean | undefined> {
  return (await backend?.collection(Task).get("first"))?.done;
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  enters = 0;
  backend = undefined;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a scenario flow", () => {
  it("runs a three-step flow from the start to the end in hash mode", async () => {
    renderApp(createHashHistory());
    const flow = screen.getByRole("region", { name: "Flow" });
    expect(flow.textContent).toContain("Finish the launch");
    expect(progress()).toBe("Step 1 of 3");
    expect(flow.textContent).toContain("Choose Ada on the login screen.");

    // The check of step 1 reads the login. Step 2 then opens its path.
    click("Log in as Ada");
    await waitFor(() => {
      expect(progress()).toBe("Step 2 of 3");
    });
    expect(window.location.hash).toBe("#/projects/launch");
    await waitFor(() => {
      expect(screen.getByTestId("path").textContent).toBe("/projects/launch");
    });

    // Step 2 has no check, so Next moves on. The action of step 3 runs one time.
    click("Next");
    expect(progress()).toBe("Step 3 of 3");
    await waitFor(async () => {
      expect(await taskDone()).toBe(false);
    });
    expect(enters).toBe(1);

    click("Tick");
    await waitFor(() => {
      expect(progress()).toBe("Finished");
    });
    expect(screen.getByRole("status").textContent).toContain("You finished the flow.");
    expect(enters).toBe(1);
  });

  it("opens the path of a step in browser mode", async () => {
    renderApp(createBrowserHistory());
    click("Next");
    expect(progress()).toBe("Step 2 of 3");
    expect(window.location.pathname).toBe("/projects/launch");
    await waitFor(() => {
      expect(screen.getByTestId("path").textContent).toBe("/projects/launch");
    });
  });

  it("keeps the data on Back, opens the path again and does not run the action again", async () => {
    const history = createBrowserHistory();
    renderApp(history);
    click("Next");
    click("Next");
    await waitFor(async () => {
      expect(await taskDone()).toBe(false);
    });
    click("Tick");
    await waitFor(() => {
      expect(progress()).toBe("Finished");
    });

    // Back from the end: the task stays done, and the flow stays at step 3.
    click("Back");
    expect(progress()).toBe("Step 3 of 3");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(progress()).toBe("Step 3 of 3");
    expect(await taskDone()).toBe(true);
    expect(enters).toBe(1);

    // The check must return false one time. Then a true result moves the flow on.
    click("Untick");
    await waitFor(async () => {
      expect(await taskDone()).toBe(false);
    });
    click("Tick");
    await waitFor(() => {
      expect(progress()).toBe("Finished");
    });
    expect(enters).toBe(1);

    // Back to step 2 opens its path again.
    click("Back");
    act(() => {
      history.push("/");
    });
    click("Back");
    expect(progress()).toBe("Step 2 of 3");
    expect(window.location.pathname).toBe("/projects/launch");
  });

  it("restores the data and the login on Restart, and goes to step 1", async () => {
    renderApp(createBrowserHistory());
    click("Log in as Ada");
    await waitFor(() => {
      expect(progress()).toBe("Step 2 of 3");
    });
    click("Next");
    await waitFor(async () => {
      expect(await taskDone()).toBe(false);
    });

    click("Restart");
    expect(progress()).toBe("Step 1 of 3");
    expect(await taskDone()).toBe(true);
    // The login of the scenario at the start is no persona. So the check of step 1 stays false.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(progress()).toBe("Step 1 of 3");
  });

  it("keeps the step of each scenario across a new provider", async () => {
    renderApp(createBrowserHistory());
    click("Next");
    click("Next");
    await waitFor(async () => {
      expect(await taskDone()).toBe(false);
    });
    expect(enters).toBe(1);
    expect(JSON.parse(localStorage.getItem(scenarioFlowKey(launch)) ?? "null")).toMatchObject({ index: 2 });

    cleanup();
    renderApp(createBrowserHistory());
    expect(progress()).toBe("Step 3 of 3");
    expect(enters).toBe(1);

    // The other scenario has its own flow and its own step.
    click("Other scenario");
    expect(screen.getByRole("region", { name: "Flow" }).textContent).toContain("A short tour");
    expect(progress()).toBe("Step 1 of 2");
    click("Next");
    expect(progress()).toBe("Step 2 of 2");

    click("Launch scenario");
    expect(progress()).toBe("Step 3 of 3");
    click("Other scenario");
    expect(progress()).toBe("Step 2 of 2");
  });

  it("shows no flow card for a scenario with no flow", () => {
    renderApp(createBrowserHistory(), [plain]);
    expect(screen.queryByRole("region", { name: "Flow" })).toBeNull();
  });

  it("gives the flow to a custom UI through useFlow()", () => {
    function Custom() {
      const { flow, step, index, count, next } = useFlow();
      return (
        <button type="button" onClick={next}>
          {flow?.title} {index + 1}/{count} {step?.title ?? "end"}
        </button>
      );
    }
    render(
      <ScenarioProvider scenarios={[other]} backendOptions={{ latency: 0 }}>
        <Custom />
      </ScenarioProvider>,
    );
    expect(screen.getByRole("button").textContent).toBe("A short tour 1/2 Look around");
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button").textContent).toBe("A short tour 3/2 end");
  });
});

describe("createFlowRunner", () => {
  function makeRunner(flowSteps: FlowStep[]) {
    const scenario = defineScenario({
      name: "runner",
      models,
      counts: { User: 0, Task: 0 },
      flow: { title: "Runner", steps: flowSteps },
    });
    const store = createFakeBackend({ models, latency: 0 });
    const auth = createScenarioAuth(scenario, { persist: false, backend: store });
    return createFlowRunner(scenario, { backend: store, auth, persist: false });
  }

  it("ignores the result of an old check after the step changed", async () => {
    let finish: (value: boolean) => void = () => undefined;
    const runner = makeRunner([
      {
        title: "One",
        instructions: "",
        until: () =>
          new Promise<boolean>((resolve) => {
            finish = resolve;
          }),
      },
      { title: "Two", instructions: "" },
      { title: "Three", instructions: "" },
    ]);
    runner.start(null);
    await new Promise((resolve) => setTimeout(resolve, 0));
    runner.next();
    expect(runner.snapshot().index).toBe(1);
    finish(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(runner.snapshot().index).toBe(1);
    runner.stop();
  });

  it("runs the action of step 1 one time, also after a second start", async () => {
    const enter = vi.fn();
    const runner = makeRunner([{ title: "One", instructions: "", enter }]);
    runner.start(null);
    runner.stop();
    runner.start(null);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(enter).toHaveBeenCalledTimes(1);
    runner.stop();
  });

  it("warns one time if a step opens a path with no router history", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const runner = makeRunner([
      { title: "One", instructions: "", navigate: "/a" },
      { title: "Two", instructions: "", navigate: "/b" },
    ]);
    runner.start(null);
    runner.next();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('"/a"');
    runner.stop();
  });
});

describe("defineScenario with a flow", () => {
  const base = { name: "bad", models };
  const cases: [string, unknown, string][] = [
    ["no title", { steps: [{ title: "A", instructions: "" }] }, 'needs a "title"'],
    ["no steps", { title: "F", steps: [] }, "at least one step"],
    ["a step with no title", { title: "F", steps: [{ instructions: "" }] }, 'step 1 of the flow needs a "title"'],
    ["a step with no instructions", { title: "F", steps: [{ title: "A" }] }, 'needs "instructions"'],
    [
      "a relative path",
      { title: "F", steps: [{ title: "A", instructions: "", navigate: "projects" }] },
      'starts with "/"',
    ],
    ["an enter that is not a function", { title: "F", steps: [{ title: "A", instructions: "", enter: 1 }] }, '"enter"'],
    ["an until that is not a function", { title: "F", steps: [{ title: "A", instructions: "", until: 1 }] }, '"until"'],
  ];

  it.each(cases)("throws for %s", (_name, flow, message) => {
    expect(() => defineScenario({ ...base, flow } as never)).toThrow(message);
  });

  it("names the scenario in the error", () => {
    expect(() => defineScenario({ ...base, flow: { title: "F", steps: [] } })).toThrow('the scenario "bad"');
  });
});

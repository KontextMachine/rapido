// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createFakeBackend,
  defineModel,
  defineScenario,
  f,
  FakeBackendProvider,
  ScenarioProvider,
  useQuery,
  useScenario,
} from "../index.js";

const Project = defineModel("Project", {
  id: f.id().generate(({ index }) => `p${String(index + 1)}`),
  name: f.string(),
});

const solo = defineScenario({
  name: "solo",
  models: [Project],
  counts: { Project: 1 },
  overrides: { Project: [{ id: "p1", name: "Only project" }] },
  currentUser: "me",
});

const agency = defineScenario({
  name: "agency",
  models: [Project],
  counts: { Project: 12 },
});

function Projects() {
  const { scenario, backend, currentUser, select, reset } = useScenario();
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    const projects = backend.collection(Project);
    const load = () => {
      void projects.list().then((page) => {
        setNames(page.items.map((item) => item.name));
      });
    };
    load();
    return projects.subscribe(load);
  }, [backend]);
  return (
    <div>
      <p data-testid="scenario">{scenario.name}</p>
      <p data-testid="user">{currentUser ?? "none"}</p>
      <p data-testid="count">{names.length}</p>
      <p data-testid="first">{names[0]}</p>
      <button type="button" onClick={() => { select(scenario.name === "solo" ? "agency" : "solo"); }}>
        Switch
      </button>
      <button type="button" onClick={() => { void backend.collection(Project).delete("p1"); }}>
        Delete
      </button>
      <button type="button" onClick={reset}>
        Reset
      </button>
    </div>
  );
}

function renderApp(initial?: string) {
  return render(
    <ScenarioProvider scenarios={[solo, agency]} backendOptions={{ latency: 0 }} {...(initial === undefined ? {} : { initial })}>
      <Projects />
    </ScenarioProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  // select() writes ?scenario= to the URL. Each test starts with a clean URL.
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
});

describe("ScenarioProvider", () => {
  it("gives the data of the first scenario by default", async () => {
    renderApp();
    expect(await screen.findByText("Only project")).toBeDefined();
    expect(screen.getByTestId("scenario").textContent).toBe("solo");
    expect(screen.getByTestId("user").textContent).toBe("me");
    expect(screen.getByTestId("count").textContent).toBe("1");
  });

  it("gives different data for a different scenario in the same app", async () => {
    renderApp("agency");
    await screen.findByText("12");
    expect(screen.getByTestId("scenario").textContent).toBe("agency");
    expect(screen.getByTestId("user").textContent).toBe("none");
  });

  it("switches the scenario and keeps the data of each scenario apart", async () => {
    renderApp();
    await screen.findByText("Only project");
    act(() => {
      screen.getByText("Delete").click();
    });
    await screen.findByText("0");

    act(() => {
      screen.getByText("Switch").click();
    });
    await screen.findByText("12");

    act(() => {
      screen.getByText("Switch").click();
    });
    expect(screen.getByTestId("scenario").textContent).toBe("solo");
    await screen.findByText("0");

    act(() => {
      screen.getByText("Reset").click();
    });
    expect(await screen.findByText("Only project")).toBeDefined();
  });

  it("throws if useScenario() has no provider", () => {
    expect(() => render(<Projects />)).toThrow(/ScenarioProvider/);
  });
});

function QueryPage() {
  const { scenario, select } = useScenario();
  const { data, isLoading } = useQuery(Project, { orderBy: { field: "id", direction: "asc" } });
  return (
    <div>
      <p data-testid="query-scenario">{scenario.name}</p>
      <p data-testid="query-state">{isLoading ? "loading" : "ready"}</p>
      <p data-testid="query-total">{data?.total ?? "none"}</p>
      <p data-testid="query-first">{data?.items[0]?.name ?? "none"}</p>
      <button type="button" onClick={() => { select(scenario.name === "solo" ? "agency" : "solo"); }}>
        Switch
      </button>
    </div>
  );
}

describe("ScenarioProvider and the data hooks", () => {
  it("lets useQuery read the scenario data with no other provider", async () => {
    render(
      <ScenarioProvider scenarios={[solo, agency]} backendOptions={{ latency: 0 }}>
        <QueryPage />
      </ScenarioProvider>,
    );
    await screen.findByText("Only project");
    expect(screen.getByTestId("query-total").textContent).toBe("1");
  });

  it("makes a mounted useQuery read the new scenario after select(name)", async () => {
    render(
      <ScenarioProvider scenarios={[solo, agency]} backendOptions={{ latency: 0 }}>
        <QueryPage />
      </ScenarioProvider>,
    );
    await screen.findByText("Only project");

    act(() => {
      screen.getByText("Switch").click();
    });
    // The hook does not show the data of the old scenario after the change.
    expect(screen.getByTestId("query-scenario").textContent).toBe("agency");
    expect(screen.getByTestId("query-first").textContent).not.toBe("Only project");
    await screen.findByText("12");
    expect(screen.getByTestId("query-state").textContent).toBe("ready");

    act(() => {
      screen.getByText("Switch").click();
    });
    expect(await screen.findByText("Only project")).toBeDefined();
    expect(screen.getByTestId("query-total").textContent).toBe("1");
  });

  it("keeps FakeBackendProvider usable with no ScenarioProvider", async () => {
    const backend = createFakeBackend({
      models: [Project],
      initialData: { Project: [{ id: "p1", name: "Alone" }] },
      latency: 0,
    });
    function Names() {
      const { data } = useQuery(Project);
      return <p>{data?.items.map((item) => item.name).join(",")}</p>;
    }
    render(
      <FakeBackendProvider backend={backend}>
        <Names />
      </FakeBackendProvider>,
    );
    expect(await screen.findByText("Alone")).toBeDefined();
  });
});

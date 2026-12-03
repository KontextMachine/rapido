// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineModel, defineScenario, f, ScenarioProvider, ScenarioToolbar, useQuery, useScenario } from "../index.js";

const Project = defineModel("Project", {
  id: f.id().generate(({ index }) => `p${String(index + 1)}`),
  name: f.string(),
});

const solo = defineScenario({
  name: "solo",
  description: "One project",
  models: [Project],
  counts: { Project: 1 },
  overrides: { Project: [{ id: "p1", name: "Only project" }] },
});

const agency = defineScenario({
  name: "agency",
  description: "Many projects",
  models: [Project],
  counts: { Project: 12 },
});

const empty = defineScenario({
  name: "empty",
  models: [Project],
  counts: { Project: 0 },
  default: true,
});

const scenarios = [solo, agency, empty];

function Page() {
  const { scenario, backend } = useScenario();
  const { data } = useQuery(Project);
  return (
    <div>
      <p data-testid="scenario">{scenario.name}</p>
      <p data-testid="total">{data === undefined ? "loading" : String(data.total)}</p>
      <button type="button" onClick={() => { void backend.collection(Project).delete("p1"); }}>
        Delete
      </button>
    </div>
  );
}

function renderApp(initial?: string) {
  return render(
    <ScenarioProvider scenarios={scenarios} backendOptions={{ latency: 0 }} {...(initial === undefined ? {} : { initial })}>
      <Page />
      <ScenarioToolbar />
    </ScenarioProvider>,
  );
}

/** Set the URL of the jsdom window with no reload. */
function setUrl(url: string) {
  window.history.replaceState(null, "", url);
}

/** Open the toolbar panel. */
function openToolbar() {
  fireEvent.click(screen.getByRole("button", { name: /Scenario:/ }));
}

let reloads = 0;
const countUnload = () => {
  reloads += 1;
};

beforeEach(() => {
  localStorage.clear();
  setUrl("/");
  reloads = 0;
  window.addEventListener("beforeunload", countUnload);
});

afterEach(() => {
  window.removeEventListener("beforeunload", countUnload);
  cleanup();
  vi.restoreAllMocks();
});

describe("?scenario= in ScenarioProvider", () => {
  it("opens the scenario in the URL query before the initial prop", async () => {
    setUrl("/?scenario=agency");
    renderApp("solo");
    expect(screen.getByTestId("scenario").textContent).toBe("agency");
    expect(await screen.findByText("12")).toBeDefined();
  });

  it("reads the query inside the fragment of a hash URL", () => {
    setUrl("/#/users?scenario=solo");
    renderApp();
    expect(screen.getByTestId("scenario").textContent).toBe("solo");
  });

  it("uses the initial prop, then the default scenario, if the URL has no parameter", () => {
    renderApp("agency");
    expect(screen.getByTestId("scenario").textContent).toBe("agency");
    cleanup();
    renderApp();
    expect(screen.getByTestId("scenario").textContent).toBe("empty");
  });

  it("falls back to the default for an unknown name, warns one time and shows a notice", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    setUrl("/?scenario=missing");
    renderApp();
    expect(screen.getByTestId("scenario").textContent).toBe("empty");
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('"missing"');
    expect(message).toContain('"solo", "agency", "empty"');

    openToolbar();
    expect(screen.getByRole("status").textContent).toContain("missing");
    fireEvent.click(screen.getByRole("button", { name: /^solo/ }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("puts the new name in the URL after select() and keeps the path and the fragment", () => {
    setUrl("/app/users?tab=2#/list?x=1");
    const before = window.history.length;
    renderApp();
    openToolbar();
    fireEvent.click(screen.getByRole("button", { name: /^agency/ }));
    expect(window.location.pathname).toBe("/app/users");
    expect(window.location.search).toBe("?tab=2&scenario=agency");
    expect(window.location.hash).toBe("#/list?x=1");
    expect(window.history.length).toBe(before);
    expect(reloads).toBe(0);
  });
});

describe("ScenarioToolbar", () => {
  it("starts closed and lists the scenarios with the active one when open", () => {
    renderApp();
    const toggle = screen.getByRole("button", { name: /Scenario: empty/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("region", { name: "Scenarios" })).toBeNull();

    openToolbar();
    expect(screen.getByRole("region", { name: "Scenarios" })).toBeDefined();
    expect(screen.getByText("Many projects")).toBeDefined();
    expect(screen.getByRole("button", { name: /^empty/ }).getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("button", { name: /^solo/ }).getAttribute("aria-current")).toBeNull();
  });

  it("switches the data that useQuery shows with no reload", async () => {
    renderApp();
    expect(await screen.findByText("0")).toBeDefined();
    openToolbar();

    fireEvent.click(screen.getByRole("button", { name: /^agency/ }));
    expect(screen.getByTestId("scenario").textContent).toBe("agency");
    expect(await screen.findByText("12")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /^solo/ }));
    expect(await screen.findByText("1")).toBeDefined();
    expect(screen.getByRole("button", { name: /^solo/ }).getAttribute("aria-current")).toBe("true");
    expect(reloads).toBe(0);
  });

  it("restores the data of the active scenario with the reset button", async () => {
    renderApp("solo");
    expect(await screen.findByText("1")).toBeDefined();
    act(() => {
      screen.getByText("Delete").click();
    });
    expect(await screen.findByText("0")).toBeDefined();

    openToolbar();
    fireEvent.click(screen.getByRole("button", { name: /Reset data/ }));
    expect(await screen.findByText("1")).toBeDefined();
    expect(screen.getByTestId("scenario").textContent).toBe("solo");
    expect(reloads).toBe(0);
  });
});

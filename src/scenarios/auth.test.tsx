// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createHashHistory,
  createScenarioAuth,
  defineModel,
  defineScenario,
  f,
  LoginScreen,
  RequireLogin,
  Router,
  ScenarioProvider,
  scenarioAuthKey,
  useAuth,
  useCurrentUser,
  useScenario,
  type RouteTable,
} from "../index.js";

const User = defineModel("User", {
  id: f.id(),
  name: f.string(),
});

const team = defineScenario({
  name: "team",
  models: [User],
  counts: { User: 2 },
  overrides: {
    User: [
      { id: "u-ada", name: "Ada Lovelace" },
      { id: "u-bob", name: "Bob Builder" },
    ],
  },
  personas: [
    { id: "admin", name: "Ada (admin)", description: "Can change all data.", model: User, userId: "u-ada" },
    { id: "viewer", name: "Bob (viewer)", model: User, userId: "u-bob" },
  ],
  currentUser: "admin",
});

const guest = defineScenario({
  name: "guest",
  models: [User],
  counts: { User: 1 },
  personas: [{ id: "visitor", name: "Visitor" }],
  currentUser: null,
});

function Status() {
  const me = useCurrentUser<{ name: string }>();
  const { scenario, select, reset } = useScenario();
  const { login, logout } = useAuth();
  return (
    <div>
      <p data-testid="scenario">{scenario.name}</p>
      <p data-testid="persona">{me?.persona.id ?? "none"}</p>
      <p data-testid="user">{me === null ? "none" : (me.user?.name ?? "loading")}</p>
      <button type="button" onClick={() => { login("viewer"); }}>As viewer</button>
      <button type="button" onClick={logout}>Log out</button>
      <button type="button" onClick={reset}>Reset</button>
      <button type="button" onClick={() => { select(scenario.name === "team" ? "guest" : "team"); }}>
        Switch
      </button>
    </div>
  );
}

function renderStatus() {
  return render(
    <ScenarioProvider scenarios={[team, guest]} backendOptions={{ latency: 0 }}>
      <Status />
    </ScenarioProvider>,
  );
}

function click(name: string, role: "button" | "radio" = "button") {
  act(() => {
    screen.getByRole(role, { name }).click();
  });
}

beforeEach(() => {
  localStorage.clear();
  // `select()` writes `?scenario=` into the URL. Remove it, so that `initial` applies.
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
});

describe("defineScenario with personas", () => {
  it("rejects a currentUser that names no persona", () => {
    expect(() =>
      defineScenario({ name: "x", models: [User], personas: [{ id: "a", name: "A" }], currentUser: "b" }),
    ).toThrow(/no persona has that id/);
  });

  it("rejects bad personas", () => {
    expect(() => defineScenario({ name: "x", models: [User], personas: [] })).toThrow(/at least one persona/);
    expect(() =>
      defineScenario({ name: "x", models: [User], personas: [{ id: "a", name: "A" }, { id: "a", name: "B" }] }),
    ).toThrow(/two personas/);
    expect(() => defineScenario({ name: "x", models: [User], personas: [{ id: "a", name: " " }] })).toThrow(
      /without a name/,
    );
    expect(() =>
      defineScenario({ name: "x", models: [User], personas: [{ id: "a", name: "A", userId: "u1" }] }),
    ).toThrow(/both "model" and "userId"/);
    const Other = defineModel("Other", { id: f.id() });
    expect(() =>
      defineScenario({ name: "x", models: [User], personas: [{ id: "a", name: "A", model: Other as unknown as typeof User, userId: "o" }] }),
    ).toThrow(/not in the "models"/);
  });

  it("keeps currentUser as a record id in a scenario without personas", () => {
    expect(defineScenario({ name: "x", models: [User], currentUser: "u1" }).currentUser).toBe("u1");
  });
});

describe("createScenarioAuth", () => {
  it("starts with the persona in currentUser and rejects an unknown persona", () => {
    const auth = createScenarioAuth(team, { persist: false });
    expect(auth.current()?.id).toBe("admin");
    expect(() => { auth.login("nobody"); }).toThrow(/"nobody"/);
    expect(createScenarioAuth(guest, { persist: false }).current()).toBeNull();
  });

  it("ignores a saved persona that the scenario no longer has", () => {
    localStorage.setItem(scenarioAuthKey(team), JSON.stringify({ persona: "gone" }));
    expect(createScenarioAuth(team).current()?.id).toBe("admin");
  });

  it("saves no password", () => {
    const auth = createScenarioAuth(team);
    auth.login("viewer");
    expect(localStorage.getItem(scenarioAuthKey(team))).toBe('{"persona":"viewer"}');
  });
});

describe("useCurrentUser", () => {
  it("returns the start persona and its user record", async () => {
    renderStatus();
    expect(screen.getByTestId("persona").textContent).toBe("admin");
    expect(await screen.findByText("Ada Lovelace")).toBeDefined();
  });

  it("changes after a switch of persona", async () => {
    renderStatus();
    await screen.findByText("Ada Lovelace");
    click("As viewer");
    expect(screen.getByTestId("persona").textContent).toBe("viewer");
    expect(await screen.findByText("Bob Builder")).toBeDefined();
    click("Log out");
    expect(screen.getByTestId("persona").textContent).toBe("none");
  });

  it("keeps the login of each scenario after a reload", async () => {
    const first = renderStatus();
    click("As viewer");
    click("Switch");
    expect(screen.getByTestId("scenario").textContent).toBe("guest");
    expect(screen.getByTestId("persona").textContent).toBe("none");
    click("Switch");
    expect(screen.getByTestId("persona").textContent).toBe("viewer");
    first.unmount();

    // A new provider reads the saved login, as after a reload.
    renderStatus();
    expect(screen.getByTestId("persona").textContent).toBe("viewer");
    expect(await screen.findByText("Bob Builder")).toBeDefined();
  });

  it("restores the start login at a reset", () => {
    renderStatus();
    click("Log out");
    expect(screen.getByTestId("persona").textContent).toBe("none");
    click("Reset");
    expect(screen.getByTestId("persona").textContent).toBe("admin");
    expect(localStorage.getItem(scenarioAuthKey(team))).toBeNull();
  });

  it("throws with no provider", () => {
    expect(() => render(<Status />)).toThrow(/ScenarioProvider/);
  });
});

describe("RequireLogin", () => {
  it("shows the login screen to a visitor with no login, then the page", () => {
    render(
      <ScenarioProvider scenarios={[team, guest]} initial="guest" backendOptions={{ latency: 0 }}>
        <RequireLogin>
          <p>Secret page</p>
        </RequireLogin>
      </ScenarioProvider>,
    );
    expect(screen.queryByText("Secret page")).toBeNull();
    expect(screen.getByRole("radio", { name: "Visitor" })).toBeDefined();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "anything" } });
    click("Log in");
    expect(screen.getByText("Secret page")).toBeDefined();
  });

  it("sends a visitor with no login to the login page and returns after the login", async () => {
    function Secret() {
      return (
        <RequireLogin to="/login">
          <p>Secret page</p>
        </RequireLogin>
      );
    }
    const routes: RouteTable = {
      routes: [
        { path: "/login", component: LoginScreen, layouts: [] },
        { path: "/secret", component: Secret, layouts: [] },
      ],
    };
    window.location.hash = "#/secret?tab=2";
    render(
      <ScenarioProvider scenarios={[guest]} backendOptions={{ latency: 0 }}>
        <Router routes={routes} history={createHashHistory()} />
      </ScenarioProvider>,
    );
    expect(await screen.findByRole("radio", { name: "Visitor" })).toBeDefined();
    expect(window.location.hash).toBe(`#/login?next=${encodeURIComponent("/secret?tab=2")}`);

    click("Visitor", "radio");
    click("Log in");
    expect(await screen.findByText("Secret page")).toBeDefined();
    expect(window.location.hash).toBe("#/secret?tab=2");
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createBrowserHistory,
  createHashHistory,
  Link,
  Router,
  useLocation,
  useNavigate,
  useParams,
} from "./index.js";
import type { LayoutProps, RouteTable } from "./index.js";

function RootLayout({ children }: LayoutProps) {
  const { pathname } = useLocation();
  return (
    <div data-testid="root-layout" data-path={pathname}>
      <Link to="/">Home</Link>
      <Link to="/about">About</Link>
      <Link to="/users/42">User 42</Link>
      <Link to="/missing">Missing</Link>
      {children}
    </div>
  );
}

function UsersLayout({ children }: LayoutProps) {
  return <section data-testid="users-layout">{children}</section>;
}

function UserPage() {
  const { id } = useParams<"id">();
  const navigate = useNavigate();
  return (
    <>
      <h1>User {id}</h1>
      <button
        type="button"
        onClick={() => {
          navigate("/users/7");
        }}
      >
        Next user
      </button>
    </>
  );
}

const table: RouteTable = {
  routes: [
    { path: "/", component: () => <h1>Home page</h1>, layouts: [RootLayout] },
    {
      path: "/about",
      component: lazy(() => Promise.resolve({ default: () => <h1>About page</h1> })),
      layouts: [RootLayout],
    },
    { path: "/users/:id", component: UserPage, layouts: [RootLayout, UsersLayout] },
  ],
  notFound: { component: () => <h1>Custom 404</h1>, layouts: [RootLayout] },
};

function renderAt(url: string, routes: RouteTable = table) {
  window.history.replaceState(null, "", url);
  return render(<Router routes={routes} />);
}

describe("Router", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });
  afterEach(cleanup);

  it("renders a static route inside its layout", () => {
    renderAt("/");
    expect(screen.getByRole("heading").textContent).toBe("Home page");
    expect(screen.getByTestId("root-layout").dataset.path).toBe("/");
  });

  it("renders a lazy page", async () => {
    renderAt("/about");
    expect((await screen.findByRole("heading")).textContent).toBe("About page");
  });

  it("renders a dynamic route inside the nested layouts", () => {
    renderAt("/users/42");
    expect(screen.getByRole("heading").textContent).toBe("User 42");
    expect(screen.getByTestId("root-layout").contains(screen.getByTestId("users-layout"))).toBe(true);
  });

  it("renders the 404 page for a URL with no route", () => {
    renderAt("/no/such/page");
    expect(screen.getByRole("heading").textContent).toBe("Custom 404");
    expect(screen.getByTestId("root-layout")).toBeDefined();
  });

  it("renders the default 404 page if the table has none", () => {
    renderAt("/missing", { routes: [] });
    expect(screen.getByRole("heading").textContent).toBe("404");
  });

  it("goes to a different page on a Link click without a reload", async () => {
    renderAt("/");
    const layout = screen.getByTestId("root-layout");

    fireEvent.click(screen.getByRole("link", { name: "User 42" }));
    expect((await screen.findByText("User 42", { selector: "h1" })).tagName).toBe("H1");
    expect(window.location.pathname).toBe("/users/42");

    fireEvent.click(screen.getByRole("link", { name: "About" }));
    expect((await screen.findByText("About page")).tagName).toBe("H1");

    fireEvent.click(screen.getByRole("link", { name: "Missing" }));
    expect((await screen.findByText("Custom 404")).tagName).toBe("H1");

    // The shared layout stays mounted across each navigation.
    expect(screen.getByTestId("root-layout")).toBe(layout);
  });

  it("gives each Link the target URL as its href", () => {
    renderAt("/");
    expect(screen.getByRole("link", { name: "About" }).getAttribute("href")).toBe("/about");
  });

  it("goes to a different page with useNavigate and back with the browser history", async () => {
    renderAt("/users/42");
    fireEvent.click(screen.getByRole("button", { name: "Next user" }));
    expect((await screen.findByText("User 7")).tagName).toBe("H1");

    await act(async () => {
      window.history.back();
      await new Promise((resolve) => {
        window.addEventListener("popstate", resolve, { once: true });
      });
    });
    expect((await screen.findByText("User 42", { selector: "h1" })).tagName).toBe("H1");
  });

  it("keeps the browser behaviour for a modified click", () => {
    renderAt("/");
    const link = screen.getByRole("link", { name: "About" });
    let routerPrevented: boolean | undefined;
    // This listener runs after the router. It stops the jsdom navigation.
    const listener = (event: Event) => {
      routerPrevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", listener);
    fireEvent.click(link, { ctrlKey: true });
    document.removeEventListener("click", listener);
    expect(routerPrevented).toBe(false);
    expect(window.location.pathname).toBe("/");
  });
});

describe("Router with createHashHistory", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });
  afterEach(cleanup);

  function renderHash(url: string) {
    window.history.replaceState(null, "", url);
    return render(<Router routes={table} history={createHashHistory()} />);
  }

  it("opens a deep link to a dynamic route from the URL fragment", () => {
    renderHash("/#/users/42");
    expect(screen.getByRole("heading").textContent).toBe("User 42");
    expect(screen.getByTestId("root-layout").dataset.path).toBe("/users/42");
  });

  it("ignores the URL path, so the app runs from any directory", () => {
    renderHash("/my-proto/index.html#/users/42");
    expect(screen.getByRole("heading").textContent).toBe("User 42");
  });

  it("shows the home page for a URL with no fragment", () => {
    renderHash("/my-proto/");
    expect(screen.getByRole("heading").textContent).toBe("Home page");
  });

  it("reads the query and the inner fragment after the path", () => {
    window.history.replaceState(null, "", "/#/about?tab=2#team");
    expect(createHashHistory().location()).toEqual({
      pathname: "/about",
      search: "?tab=2",
      hash: "#team",
    });
  });

  it("gives each Link a fragment href and goes to the page on a click", async () => {
    renderHash("/");
    const link = screen.getByRole("link", { name: "User 42" });
    expect(link.getAttribute("href")).toBe("#/users/42");

    fireEvent.click(link);
    expect((await screen.findByText("User 42", { selector: "h1" })).tagName).toBe("H1");
    expect(window.location.pathname).toBe("/");
    expect(window.location.hash).toBe("#/users/42");
  });

  it("goes back with the browser history", async () => {
    renderHash("/#/users/42");
    fireEvent.click(screen.getByRole("button", { name: "Next user" }));
    expect((await screen.findByText("User 7")).tagName).toBe("H1");

    await act(async () => {
      window.history.back();
      await new Promise((resolve) => {
        window.addEventListener("hashchange", resolve, { once: true });
      });
    });
    expect((await screen.findByText("User 42", { selector: "h1" })).tagName).toBe("H1");
  });

  it("follows a change of the fragment in the address bar", async () => {
    renderHash("/");
    await act(async () => {
      window.location.hash = "#/about";
      await new Promise((resolve) => {
        window.addEventListener("hashchange", resolve, { once: true });
      });
    });
    expect((await screen.findByText("About page")).tagName).toBe("H1");
  });
});

describe("Router with a base path", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });
  afterEach(cleanup);

  function renderBase(url: string) {
    window.history.replaceState(null, "", url);
    return render(<Router routes={table} history={createBrowserHistory({ base: "/my-proto/" })} />);
  }

  it("removes the base from the URL before the match", () => {
    renderBase("/my-proto/users/42");
    expect(screen.getByRole("heading").textContent).toBe("User 42");
  });

  it("shows the home page at the base with or without the last slash", () => {
    renderBase("/my-proto");
    expect(screen.getByRole("heading").textContent).toBe("Home page");
    cleanup();
    renderBase("/my-proto/");
    expect(screen.getByRole("heading").textContent).toBe("Home page");
  });

  it("adds the base to each link and each navigation", async () => {
    renderBase("/my-proto/");
    const link = screen.getByRole("link", { name: "User 42" });
    expect(link.getAttribute("href")).toBe("/my-proto/users/42");

    fireEvent.click(link);
    expect((await screen.findByText("User 42", { selector: "h1" })).tagName).toBe("H1");
    expect(window.location.pathname).toBe("/my-proto/users/42");
  });
});

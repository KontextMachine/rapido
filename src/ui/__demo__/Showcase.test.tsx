// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ThemeProvider } from "../theme/index.js";
import { Showcase } from "./Showcase.js";

afterEach(cleanup);

describe("Showcase", () => {
  it("shows each component on one page", () => {
    render(
      <ThemeProvider>
        <Showcase />
      </ThemeProvider>,
    );
    expect(screen.getByRole("banner").textContent).toContain("Rapido components");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Search" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Notes" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Role" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Remember me" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByText("Warning")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Grace Hopper" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("table", { name: "Users" })).toBeTruthy();
    expect(screen.getByRole("tooltip", { hidden: true }).textContent).toBe("A short help text");
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open modal" }));
    expect(screen.getByRole("dialog", { name: "Delete project" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show toast" }));
    expect(screen.getByRole("status").textContent).toContain("Saved");

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([
      "Enter your name.",
      "Enter a valid email address.",
      "Choose a plan.",
    ]);
  });

  it("switches the page to the dark theme", () => {
    render(
      <ThemeProvider>
        <Showcase />
      </ThemeProvider>,
    );
    const root = screen.getByRole("banner").closest("[data-rapido-theme]");
    expect(root?.getAttribute("data-rapido-theme")).toBe("light");
    fireEvent.click(screen.getByRole("switch", { name: "Dark mode" }));
    expect(root?.getAttribute("data-rapido-theme")).toBe("dark");
  });
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { stubBrowserApis } from "../browser-stubs.test-utils.js";
import { ThemeProvider } from "../theme/index.js";
import { Showcase } from "./Showcase.js";

beforeAll(stubBrowserApis);
afterEach(cleanup);

describe("Showcase", () => {
  it("shows each component on one page", async () => {
    render(
      <ThemeProvider>
        <Showcase />
      </ThemeProvider>,
    );
    expect(screen.getByRole("heading", { name: "Rapido components" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Search" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Notes" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Role" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Remember me" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByText("Warning")).toBeTruthy();
    expect(screen.getByText("GH")).toBeTruthy();
    expect(screen.getByRole("table", { name: "Users" })).toBeTruthy();
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hover me" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    expect(screen.getByRole("dialog", { name: "Delete project" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open sheet" }));
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Filters" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show toast" }));
    expect(await screen.findByText("The project is saved.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create account" }));
      await Promise.resolve();
    });
    expect(await screen.findByText("Enter your name.")).toBeTruthy();
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect(screen.getByText("Choose a plan.")).toBeTruthy();
  });

  it("switches the page to the dark theme", () => {
    render(
      <ThemeProvider>
        <Showcase />
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(screen.getByRole("switch", { name: "Dark mode" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});

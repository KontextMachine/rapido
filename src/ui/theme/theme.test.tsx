// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  ThemeProvider,
  cssVariableName,
  darkTheme,
  lightTheme,
  resolveTheme,
  themeToCssVariables,
  useTheme,
  vars,
  type ThemeConfig,
} from "../index.js";

afterEach(cleanup);

function themeRoot(): HTMLElement {
  const root = screen.getByTestId("child").closest<HTMLElement>("[data-rapido-theme]");
  if (root === null) {
    throw new Error("The theme root does not exist.");
  }
  return root;
}

function ModeSwitch() {
  const { mode, setMode, toggleMode } = useTheme();
  return (
    <div data-testid="child">
      <span data-testid="mode">{mode}</span>
      <button
        type="button"
        onClick={() => {
          setMode("dark");
        }}
      >
        dark
      </button>
      <button type="button" onClick={toggleMode}>
        toggle
      </button>
    </div>
  );
}

describe("CSS variables", () => {
  it("names each variable from its token path", () => {
    expect(cssVariableName(["color", "surfaceMuted"])).toBe("--rapido-color-surface-muted");
    expect(vars.color.primary).toBe("var(--rapido-color-primary)");
    expect(vars.font.lineHeight.normal).toBe("var(--rapido-font-line-height-normal)");
  });

  it("writes one variable for each token", () => {
    const variables = themeToCssVariables(lightTheme);
    expect(variables["--rapido-color-primary"]).toBe(lightTheme.color.primary);
    expect(variables["--rapido-space-md"]).toBe(lightTheme.space.md);
    expect(variables["--rapido-radius-full"]).toBe(lightTheme.radius.full);
    expect(variables["--rapido-font-size-xl"]).toBe(lightTheme.font.size.xl);
    expect(variables["--rapido-shadow-lg"]).toBe(lightTheme.shadow.lg);
  });
});

describe("resolveTheme", () => {
  it("applies the shared overrides, then the overrides of the mode", () => {
    const config: ThemeConfig = {
      tokens: { color: { primary: "#111111" }, radius: { md: "2px" } },
      dark: { color: { primary: "#222222" } },
    };
    const light = resolveTheme("light", config);
    const dark = resolveTheme("dark", config);
    expect(light.color.primary).toBe("#111111");
    expect(dark.color.primary).toBe("#222222");
    expect(dark.radius.md).toBe("2px");
    expect(light.color.text).toBe(lightTheme.color.text);
    expect(lightTheme.color.primary).not.toBe("#111111");
  });
});

describe("ThemeProvider", () => {
  it("switches between the light and the dark theme at runtime", () => {
    render(
      <ThemeProvider>
        <ModeSwitch />
      </ThemeProvider>,
    );
    const root = themeRoot();
    expect(root.dataset["rapidoTheme"]).toBe("light");
    expect(root.style.getPropertyValue("--rapido-color-background")).toBe(
      lightTheme.color.background,
    );

    act(() => {
      screen.getByText("dark").click();
    });
    expect(screen.getByTestId("mode").textContent).toBe("dark");
    expect(root.dataset["rapidoTheme"]).toBe("dark");
    expect(root.style.getPropertyValue("--rapido-color-background")).toBe(
      darkTheme.color.background,
    );

    act(() => {
      screen.getByText("toggle").click();
    });
    expect(root.dataset["rapidoTheme"]).toBe("light");
  });

  it("writes a token override into the rendered CSS variables", () => {
    render(
      <ThemeProvider config={{ tokens: { color: { primary: "#ff00aa" }, space: { md: "13px" } } }}>
        <ModeSwitch />
      </ThemeProvider>,
    );
    const root = themeRoot();
    expect(root.style.getPropertyValue("--rapido-color-primary")).toBe("#ff00aa");
    expect(root.style.getPropertyValue("--rapido-space-md")).toBe("13px");
    expect(root.style.getPropertyValue("--rapido-color-text")).toBe(lightTheme.color.text);
  });

  it("throws an error when useTheme() runs outside a provider", () => {
    expect(() => render(<ModeSwitch />)).toThrow(/ThemeProvider/);
  });
});

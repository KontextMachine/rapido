/**
 * The React provider that selects the theme and switches it between light and dark.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** The two modes of the theme. */
export type ThemeMode = "light" | "dark";

/**
 * The two themes of the style sheet. `"sketch"` is the default. `"neutral"` is
 * the shadcn/ui neutral theme.
 */
export type ThemeName = "sketch" | "neutral";

/** The value that `useTheme()` returns. */
export interface ThemeContextValue {
  /** The current mode. */
  mode: ThemeMode;
  /** Changes the mode at runtime. */
  setMode: (mode: ThemeMode) => void;
  /** Changes the mode from light to dark, or from dark to light. */
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** The props of `ThemeProvider`. */
export interface ThemeProviderProps {
  /** The mode at the first render. The default is `"light"`. */
  defaultMode?: ThemeMode;
  /** The theme. The default is `"sketch"`. */
  theme?: ThemeName;
  children?: ReactNode;
}

/**
 * Puts the `dark` class on the `<html>` element in the dark mode. Puts the
 * `theme-neutral` class on it for the neutral theme.
 *
 * The style sheet sets its CSS variables on `:root`, `.dark` and `.theme-neutral`.
 * The classes are on the root element, so a portal, for example a dialog, gets the
 * same theme and mode. The components do not need this provider. Without it, they
 * use the sketch theme in the light mode.
 */
export function ThemeProvider({
  defaultMode = "light",
  theme = "sketch",
  children,
}: ThemeProviderProps): ReactNode {
  const [mode, setMode] = useState<ThemeMode>(defaultMode);
  const toggleMode = useCallback(() => {
    setMode((current) => (current === "light" ? "dark" : "light"));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", mode === "dark");
    root.style.colorScheme = mode;
    return () => {
      root.classList.remove("dark");
      root.style.colorScheme = "";
    };
  }, [mode]);

  // The provider changes the class only for the neutral theme. Thus it keeps a
  // `theme-neutral` class that the prototype put on the root element itself.
  useEffect(() => {
    if (theme !== "neutral") return;
    const root = document.documentElement;
    root.classList.add("theme-neutral");
    return () => {
      root.classList.remove("theme-neutral");
    };
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, setMode, toggleMode }),
    [mode, toggleMode],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

/**
 * Returns the current mode and the functions that change it.
 *
 * Call it only inside a `ThemeProvider`. Outside a provider, it throws an error.
 */
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (value === null) {
    throw new Error("useTheme() must be called inside a <ThemeProvider>.");
  }
  return value;
}

/**
 * Returns the current mode, or `undefined` outside a `ThemeProvider`.
 *
 * A component that must also work without a provider uses this hook.
 */
export function useThemeMode(): ThemeMode | undefined {
  return useContext(ThemeContext)?.mode;
}

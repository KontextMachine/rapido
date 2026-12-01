/**
 * The React provider that switches the shadcn/ui theme between light and dark.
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
  children?: ReactNode;
}

/**
 * Puts the `dark` class on the `<html>` element in the dark mode.
 *
 * The shadcn/ui theme sets its CSS variables on `:root` and on `.dark`. The class
 * is on the root element, so a portal, for example a dialog, gets the same mode.
 * The components do not need this provider. It only adds the mode switch.
 */
export function ThemeProvider({ defaultMode = "light", children }: ThemeProviderProps): ReactNode {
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

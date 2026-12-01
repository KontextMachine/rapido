/**
 * The React provider that applies a Rapido theme to its children.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { Theme, ThemeMode } from "./tokens.js";
import {
  resolveTheme,
  themeToCssVariables,
  vars,
  type CssVariables,
  type ThemeConfig,
} from "./variables.js";

/** The value that `useTheme()` returns. */
export interface ThemeContextValue {
  /** The current mode. */
  mode: ThemeMode;
  /** Changes the mode at runtime. */
  setMode: (mode: ThemeMode) => void;
  /** Changes the mode from light to dark, or from dark to light. */
  toggleMode: () => void;
  /** The tokens of the current mode, with the config overrides applied. */
  theme: Theme;
  /** The CSS variables of the current mode. */
  variables: CssVariables;
  /**
   * The style that applies the theme to an element. A portal, for example a
   * modal or a toast, renders outside the provider element. Put this style on
   * the portal root to give it the same tokens.
   */
  style: CSSProperties;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** The props of `ThemeProvider`. */
export interface ThemeProviderProps {
  /** The mode at the first render. The default is `"light"`. */
  defaultMode?: ThemeMode;
  /** The overrides for the default tokens. */
  config?: ThemeConfig;
  children?: ReactNode;
}

/**
 * Writes the theme tokens as CSS variables on a wrapper `div`.
 *
 * Each child can read a token through `vars`, for example `vars.color.primary`.
 * A child can change the mode at runtime through `useTheme().setMode`.
 */
export function ThemeProvider({
  defaultMode = "light",
  config,
  children,
}: ThemeProviderProps): ReactNode {
  const [mode, setMode] = useState<ThemeMode>(defaultMode);
  const toggleMode = useCallback(() => {
    setMode((current) => (current === "light" ? "dark" : "light"));
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const theme = resolveTheme(mode, config);
    const variables = themeToCssVariables(theme);
    const style = {
      ...variables,
      colorScheme: mode,
      color: vars.color.text,
      backgroundColor: vars.color.background,
      fontFamily: vars.font.family.sans,
      fontSize: vars.font.size.md,
      lineHeight: vars.font.lineHeight.normal,
    } as CSSProperties;
    return { mode, setMode, toggleMode, theme, variables, style };
  }, [mode, config, toggleMode]);

  return (
    <ThemeContext.Provider value={value}>
      <div data-rapido-theme={mode} style={value.style}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

/**
 * Returns the current theme and the functions that change the mode.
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

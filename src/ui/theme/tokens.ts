/**
 * The design tokens of the Rapido UI.
 *
 * Each token is a CSS value as a string. `ThemeProvider` writes each token as a
 * CSS variable, for example `--rapido-color-primary`.
 */

/** The colour tokens. Each theme mode has its own values. */
export interface ColorTokens {
  /** The page background. */
  background: string;
  /** The background of a card, a modal or a table. */
  surface: string;
  /** A quiet background, for example a table header or a hover state. */
  surfaceMuted: string;
  /** The colour of a border or a divider. */
  border: string;
  /** The main text colour. */
  text: string;
  /** The colour of secondary text, for example a hint or a caption. */
  textMuted: string;
  /** The colour of a primary action. */
  primary: string;
  /** The colour of a primary action under the pointer. */
  primaryHover: string;
  /** The text colour on a `primary` background. */
  primaryText: string;
  /** The colour of a destructive action or an error. */
  danger: string;
  /** The text colour on a `danger` background. */
  dangerText: string;
  /** The colour of a success message. */
  success: string;
  /** The colour of a warning message. */
  warning: string;
  /** The colour of the focus ring. */
  focus: string;
  /** The colour behind a modal. */
  overlay: string;
}

/** The spacing scale, for padding, margin and gap. */
export interface SpaceTokens {
  xs: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
  xxl: string;
}

/** The corner radius scale. */
export interface RadiusTokens {
  sm: string;
  md: string;
  lg: string;
  /** A radius for a pill or a circle. */
  full: string;
}

/** The type tokens: font family, size, weight and line height. */
export interface FontTokens {
  family: {
    sans: string;
    mono: string;
  };
  size: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    xxl: string;
  };
  weight: {
    regular: string;
    medium: string;
    bold: string;
  };
  lineHeight: {
    tight: string;
    normal: string;
  };
}

/** The shadow scale. */
export interface ShadowTokens {
  sm: string;
  md: string;
  lg: string;
}

/** One full set of design tokens. */
export interface Theme {
  color: ColorTokens;
  space: SpaceTokens;
  radius: RadiusTokens;
  font: FontTokens;
  shadow: ShadowTokens;
}

/** The theme modes that Rapido supplies. */
export type ThemeMode = "light" | "dark";

const space: SpaceTokens = {
  xs: "0.25rem",
  sm: "0.5rem",
  md: "0.75rem",
  lg: "1rem",
  xl: "1.5rem",
  xxl: "2rem",
};

const radius: RadiusTokens = {
  sm: "4px",
  md: "6px",
  lg: "10px",
  full: "9999px",
};

const font: FontTokens = {
  family: {
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
  },
  size: {
    xs: "0.75rem",
    sm: "0.875rem",
    md: "1rem",
    lg: "1.125rem",
    xl: "1.25rem",
    xxl: "1.5rem",
  },
  weight: {
    regular: "400",
    medium: "500",
    bold: "600",
  },
  lineHeight: {
    tight: "1.25",
    normal: "1.5",
  },
};

/** The light theme. */
export const lightTheme: Theme = {
  color: {
    background: "#f8fafc",
    surface: "#ffffff",
    surfaceMuted: "#f1f5f9",
    border: "#e2e8f0",
    text: "#0f172a",
    textMuted: "#64748b",
    primary: "#2563eb",
    primaryHover: "#1d4ed8",
    primaryText: "#ffffff",
    danger: "#dc2626",
    dangerText: "#ffffff",
    success: "#16a34a",
    warning: "#d97706",
    focus: "#93c5fd",
    overlay: "rgba(15, 23, 42, 0.5)",
  },
  space,
  radius,
  font,
  shadow: {
    sm: "0 1px 2px rgba(15, 23, 42, 0.06)",
    md: "0 4px 12px rgba(15, 23, 42, 0.1)",
    lg: "0 12px 32px rgba(15, 23, 42, 0.16)",
  },
};

/** The dark theme. */
export const darkTheme: Theme = {
  color: {
    background: "#0b1120",
    surface: "#111827",
    surfaceMuted: "#1f2937",
    border: "#334155",
    text: "#e2e8f0",
    textMuted: "#94a3b8",
    primary: "#3b82f6",
    primaryHover: "#60a5fa",
    primaryText: "#ffffff",
    danger: "#ef4444",
    dangerText: "#ffffff",
    success: "#22c55e",
    warning: "#f59e0b",
    focus: "#1d4ed8",
    overlay: "rgba(0, 0, 0, 0.6)",
  },
  space,
  radius,
  font,
  shadow: {
    sm: "0 1px 2px rgba(0, 0, 0, 0.4)",
    md: "0 4px 12px rgba(0, 0, 0, 0.5)",
    lg: "0 12px 32px rgba(0, 0, 0, 0.6)",
  },
};

/** The built-in theme for each mode. */
export const themes: Readonly<Record<ThemeMode, Theme>> = {
  light: lightTheme,
  dark: darkTheme,
};

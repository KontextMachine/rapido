/**
 * The functions that turn design tokens into CSS variables, and that merge a
 * token override into a theme.
 */

import { lightTheme, themes, type Theme, type ThemeMode } from "./tokens.js";

/** The prefix of each CSS variable that Rapido writes. */
export const CSS_VARIABLE_PREFIX = "--rapido";

/** A copy of `T` in which each property, at each depth, is optional. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends string ? T[K] : DeepPartial<T[K]>;
};

/** A partial theme. Each token that it holds replaces the default token. */
export type ThemeOverride = DeepPartial<Theme>;

/**
 * The one config object that overrides the tokens.
 *
 * Rapido applies `tokens` to both modes first. Then it applies the override for
 * the current mode.
 */
export interface ThemeConfig {
  /** The overrides for both modes. */
  tokens?: ThemeOverride;
  /** The overrides for the light mode only. */
  light?: ThemeOverride;
  /** The overrides for the dark mode only. */
  dark?: ThemeOverride;
}

/** A map from a CSS variable name to its value. */
export type CssVariables = Record<`--${string}`, string>;

/** The same shape as `T`, with a `var(--rapido-...)` reference at each leaf. */
export type VarRefs<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : VarRefs<T[K]>;
};

type TokenTree = { readonly [key: string]: string | TokenTree };

function kebab(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** Returns the CSS variable name for a token path, for example `--rapido-color-primary`. */
export function cssVariableName(path: readonly string[]): `--${string}` {
  return `${CSS_VARIABLE_PREFIX}-${path.map(kebab).join("-")}`;
}

function mergeTree(base: TokenTree, override: TokenTree): TokenTree {
  const result: Record<string, string | TokenTree> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = base[key];
    result[key] =
      typeof value === "object" && typeof current === "object"
        ? mergeTree(current, value)
        : value;
  }
  return result;
}

/** Returns a new theme with each token of `override` in place of the token in `base`. */
export function mergeTheme(base: Theme, ...overrides: (ThemeOverride | undefined)[]): Theme {
  let result = base as unknown as TokenTree;
  for (const override of overrides) {
    if (override !== undefined) {
      result = mergeTree(result, override);
    }
  }
  return result as unknown as Theme;
}

/** Returns the theme for `mode`, with the overrides of `config` applied. */
export function resolveTheme(mode: ThemeMode, config: ThemeConfig = {}): Theme {
  return mergeTheme(themes[mode], config.tokens, config[mode]);
}

function collectVariables(tree: TokenTree, path: string[], out: CssVariables): void {
  for (const [key, value] of Object.entries(tree)) {
    const next = [...path, key];
    if (typeof value === "string") {
      out[cssVariableName(next)] = value;
    } else {
      collectVariables(value, next, out);
    }
  }
}

/** Returns one CSS variable for each token of `theme`. */
export function themeToCssVariables(theme: Theme): CssVariables {
  const out: CssVariables = {};
  collectVariables(theme as unknown as TokenTree, [], out);
  return out;
}

function buildRefs(tree: TokenTree, path: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tree)) {
    const next = [...path, key];
    out[key] =
      typeof value === "string" ? `var(${cssVariableName(next)})` : buildRefs(value, next);
  }
  return out;
}

/**
 * The CSS variable reference for each token. Use it in a style:
 * `style={{ color: vars.color.text, padding: vars.space.md }}`.
 *
 * The value follows the current theme, because each reference reads the CSS
 * variable that `ThemeProvider` writes.
 */
export const vars = buildRefs(lightTheme as unknown as TokenTree, []) as unknown as VarRefs<Theme>;

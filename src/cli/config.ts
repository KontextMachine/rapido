import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { InlineConfig } from "vite";
import { readRapidoPackage } from "./package-info.js";
import { rapidoRoutes, type RouterMode } from "./routes/plugin.js";
import { rapidoScenarios } from "./scenarios/plugin.js";

/** The options of {@link createViteConfig}. */
export interface ViteConfigOptions {
  /** The absolute path of the prototype directory. */
  root: string;
  /** The Vite mode. `dev` uses `development` and `build` uses `production`. */
  mode: "development" | "production";
  /** The port of the dev server. */
  port?: number | undefined;
  /** The absolute path of the build output directory. The default is `<root>/dist`. */
  outDir?: string | undefined;
  /** The history of the default entry. The default is `browser`. */
  router?: RouterMode | undefined;
  /**
   * The URL path where the app starts, for example `/my-proto/`. The default is `/`.
   * A production build in the `hash` mode uses `./` as the default, so the app runs
   * from any directory.
   */
  base?: string | undefined;
  /** If `false`, the default entry does not show the scenario toolbar. The default is `true`. */
  toolbar?: boolean | undefined;
}

/** Return the base path of the app, with a `/` at the end. */
function resolveBase(options: Pick<ViteConfigOptions, "mode" | "router" | "base">): string {
  if (options.base === undefined) {
    return options.router === "hash" && options.mode === "production" ? "./" : "/";
  }
  // Keep exactly one `/` at the end. The browser history removes each `/` at the end,
  // so a second `/` here gives the assets a different prefix from the links.
  return `${options.base.replace(/\/+$/, "")}/`;
}

const require = createRequire(import.meta.url);

/** Escape each character that a regular expression reads as syntax. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Find the directory of a package that Rapido depends on. */
function packageDir(name: string): string {
  return path.dirname(require.resolve(`${name}/package.json`));
}

/**
 * Find a module of the Rapido runtime, for example `index` or `router/index`.
 *
 * The tests run this file from `src/`, where the module is a `.ts` file. The package
 * runs it from `dist/`, where the module is a `.js` file.
 */
function runtimeModule(name: string): string {
  const base = fileURLToPath(new URL(`../${name}`, import.meta.url));
  return existsSync(`${base}.ts`) ? `${base}.ts` : `${base}.js`;
}

/**
 * Find the Rapido style sheet: Tailwind CSS and the shadcn/ui theme.
 *
 * The build script copies `src/ui/styles.css` to `dist/ui/styles.css`, so the file
 * has the same path relative to this module in `src/` and in `dist/`.
 */
function stylesFile(): string {
  return fileURLToPath(new URL("../ui/styles.css", import.meta.url));
}

/**
 * Create the Vite config for a prototype.
 *
 * Rapido owns this config, and the developer writes no Vite config. Later features,
 * for example the file-based routes, extend the config in this function.
 */
export function createViteConfig(options: ViteConfigOptions): InlineConfig {
  const base = resolveBase(options);
  const { name } = readRapidoPackage();
  const config: InlineConfig = {
    root: options.root,
    mode: options.mode,
    base,
    // Rapido owns the config. Vite must not load a vite.config file from the prototype.
    configFile: false,
    plugins: [
      react(),
      // Tailwind scans the prototype root. The style sheet adds the Rapido components.
      tailwindcss(),
      rapidoRoutes({
        root: options.root,
        runtime: runtimeModule("router/index"),
        styles: stylesFile(),
        scenarios: runtimeModule("scenarios/index"),
        router: options.router,
        base,
        toolbar: options.toolbar,
      }),
      rapidoScenarios({ root: options.root }),
    ],
    resolve: {
      // The developer installs only Rapido. So the prototype gets React from Rapido.
      alias: [
        { find: "react", replacement: packageDir("react") },
        { find: "react-dom", replacement: packageDir("react-dom") },
        // A prototype with its own entry imports the style sheet by this name.
        { find: `${name}/styles.css`, replacement: stylesFile() },
        // The prototype and the default entry must use one copy of the router. The
        // pattern matches only the exact package name. The bare name `rapido` gets no
        // alias, because it is the name of a different package on npm.
        { find: new RegExp(`^${escapeRegExp(name)}$`), replacement: runtimeModule("index") },
      ],
      dedupe: ["react", "react-dom"],
    },
    build: {
      outDir: options.outDir ?? path.join(options.root, "dist"),
      emptyOutDir: true,
    },
  };
  if (options.port !== undefined) {
    config.server = { port: options.port, strictPort: true };
  }
  return config;
}

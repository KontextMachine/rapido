import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import type { InlineConfig } from "vite";
import { rapidoRoutes } from "./routes/plugin.js";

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
}

const require = createRequire(import.meta.url);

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
 * Create the Vite config for a prototype.
 *
 * Rapido owns this config, and the developer writes no Vite config. Later features,
 * for example the file-based routes, extend the config in this function.
 */
export function createViteConfig(options: ViteConfigOptions): InlineConfig {
  const config: InlineConfig = {
    root: options.root,
    mode: options.mode,
    // Rapido owns the config. Vite must not load a vite.config file from the prototype.
    configFile: false,
    plugins: [react(), rapidoRoutes({ root: options.root, runtime: runtimeModule("router/index") })],
    resolve: {
      // The developer installs only Rapido. So the prototype gets React from Rapido.
      alias: {
        react: packageDir("react"),
        "react-dom": packageDir("react-dom"),
        // The prototype and the default entry must use one copy of the router.
        rapido: runtimeModule("index"),
      },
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

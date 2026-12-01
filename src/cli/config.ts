import { createRequire } from "node:module";
import path from "node:path";
import react from "@vitejs/plugin-react";
import type { InlineConfig } from "vite";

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
    plugins: [react()],
    resolve: {
      // The developer installs only Rapido. So the prototype gets React from Rapido.
      alias: {
        react: packageDir("react"),
        "react-dom": packageDir("react-dom"),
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

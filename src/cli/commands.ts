import { existsSync } from "node:fs";
import { copyFile } from "node:fs/promises";
import path from "node:path";
import { build, createServer, type ViteDevServer } from "vite";
import { createViteConfig } from "./config.js";
import type { RouterMode } from "./routes/plugin.js";

/** The options of {@link runDev}. */
export interface DevOptions {
  root: string;
  port?: number | undefined;
  /** The history of the default entry. The default is `browser`. */
  router?: RouterMode | undefined;
  /** The URL path where the app starts. The default is `/`. */
  base?: string | undefined;
  /** If `false`, the default entry does not show the scenario toolbar. The default is `true`. */
  toolbar?: boolean | undefined;
}

/** The options of {@link runBuild}. */
export interface BuildOptions {
  root: string;
  outDir?: string | undefined;
  /**
   * The history of the default entry. The default is `hash`, because a static host
   * then needs no rewrite rule for a deep link.
   */
  router?: RouterMode | undefined;
  /** The URL path where the app starts. The default is `./` in the `hash` mode and `/` in the `browser` mode. */
  base?: string | undefined;
  /** If `false`, the default entry does not show the scenario toolbar. The default is `true`. */
  toolbar?: boolean | undefined;
  /** If true, Vite writes no log. The tests use it. */
  silent?: boolean;
}

/** Start the Vite dev server for the prototype. The caller closes the server. */
export async function runDev(options: DevOptions): Promise<ViteDevServer> {
  const config = createViteConfig({
    root: options.root,
    mode: "development",
    port: options.port,
    router: options.router,
    base: options.base,
    toolbar: options.toolbar,
  });
  const server = await createServer(config);
  await server.listen();
  server.printUrls();
  return server;
}

/** Write a production build of the prototype. */
export async function runBuild(options: BuildOptions): Promise<void> {
  const router = options.router ?? "hash";
  const config = createViteConfig({
    root: options.root,
    mode: "production",
    outDir: options.outDir,
    router,
    base: options.base,
    toolbar: options.toolbar,
  });
  if (options.silent === true) config.logLevel = "silent";
  await withProductionNodeEnv(() => build(config));
  if (router === "browser") {
    // Vite resolves a relative `outDir` from the root, so this copy does the same.
    await writeNotFoundPage(path.resolve(options.root, options.outDir ?? "dist"));
  }
}

/**
 * Run `task` with `process.env.NODE_ENV` set to `production`, and then give back the
 * value of the caller.
 *
 * Vite and the React plugin read `NODE_ENV`, not the Vite mode. If a shell, a CI job or
 * a test runner sets `NODE_ENV` to a different value, the bundle gets the development
 * React and the `jsxDEV` calls. Vite also sets `NODE_ENV` when it is not set. This
 * function removes that value after the build.
 */
async function withProductionNodeEnv<T>(task: () => Promise<T>): Promise<T> {
  const original = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    return await task();
  } finally {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  }
}

/**
 * Copy `index.html` to `404.html` in the build output.
 *
 * In the `browser` mode, a deep link such as `/users/42` has no file. Many static
 * hosts, for example GitHub Pages, then send `404.html`. The copy starts the app, and
 * the router shows the page of the URL. If the prototype supplies its own `404.html`,
 * this function keeps it.
 */
async function writeNotFoundPage(outDir: string): Promise<void> {
  const target = path.join(outDir, "404.html");
  if (existsSync(target)) return;
  await copyFile(path.join(outDir, "index.html"), target);
}

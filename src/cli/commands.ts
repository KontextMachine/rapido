import { build, createServer, type ViteDevServer } from "vite";
import { createViteConfig } from "./config.js";

/** The options of {@link runDev}. */
export interface DevOptions {
  root: string;
  port?: number;
}

/** The options of {@link runBuild}. */
export interface BuildOptions {
  root: string;
  outDir?: string;
  /** If true, Vite writes no log. The tests use it. */
  silent?: boolean;
}

/** Start the Vite dev server for the prototype. The caller closes the server. */
export async function runDev(options: DevOptions): Promise<ViteDevServer> {
  const config = createViteConfig({ root: options.root, mode: "development", ...portOf(options) });
  const server = await createServer(config);
  await server.listen();
  server.printUrls();
  return server;
}

/** Write a production build of the prototype. */
export async function runBuild(options: BuildOptions): Promise<void> {
  const config = createViteConfig({
    root: options.root,
    mode: "production",
    ...(options.outDir === undefined ? {} : { outDir: options.outDir }),
  });
  if (options.silent === true) config.logLevel = "silent";
  await build(config);
}

function portOf(options: DevOptions): { port?: number } {
  return options.port === undefined ? {} : { port: options.port };
}

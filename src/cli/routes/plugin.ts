import { existsSync } from "node:fs";
import path from "node:path";
import { normalizePath, type Plugin } from "vite";
import { listScenarioFiles, scenarioEntryParts, SCENARIOS_DIR } from "../scenarios/plugin.js";
import { createManifest, listFiles, PAGE_EXTENSIONS, type RouteManifest } from "./manifest.js";

/** The module that exports the route table of the prototype. */
export const ROUTES_MODULE = "virtual:rapido/routes";
/** The module that mounts the router. The default `index.html` loads it. */
export const ENTRY_MODULE = "virtual:rapido/entry";
/** The module that exports the history that `--router` and `--base` select. */
export const HISTORY_MODULE = "virtual:rapido/history";

const RESOLVED_ROUTES = `\0${ROUTES_MODULE}`;
const RESOLVED_ENTRY = `\0${ENTRY_MODULE}`;
const RESOLVED_HISTORY = `\0${HISTORY_MODULE}`;

/** The `index.html` that Rapido serves if the prototype has none. */
export const DEFAULT_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Rapido prototype</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/${ENTRY_MODULE}"></script>
  </body>
</html>
`;

/**
 * Write the source of `virtual:rapido/routes` for a manifest.
 *
 * Each page and each layout becomes one `React.lazy` component. Two routes that share a
 * layout share its component, so the layout stays mounted across a navigation.
 *
 * @param manifest The routes. Its file paths are relative to `pagesDir`.
 * @param pagesDir The absolute path of the `pages` directory.
 */
export function generateRoutesModule(manifest: RouteManifest, pagesDir: string): string {
  const names = new Map<string, string>();
  const lines: string[] = ['import { lazy } from "react";'];

  const component = (file: string): string => {
    let name = names.get(file);
    if (name === undefined) {
      name = `C${String(names.size)}`;
      names.set(file, name);
      const id = JSON.stringify(normalizePath(path.join(pagesDir, file)));
      lines.push(`const ${name} = lazy(() => import(${id}));`);
    }
    return name;
  };
  const view = (file: string, layouts: readonly string[]): string =>
    `component: ${component(file)}, layouts: [${layouts.map(component).join(", ")}]`;

  const routes = manifest.routes.map(
    (route) => `  { path: ${JSON.stringify(route.path)}, ${view(route.file, route.layouts)} },`,
  );
  const notFound = manifest.notFound === null ? "null" : `{ ${view(manifest.notFound.file, manifest.notFound.layouts)} }`;

  lines.push(
    `export const routes = [\n${routes.join("\n")}\n];`,
    `export const notFound = ${notFound};`,
    "export default { routes, notFound };",
    "",
  );
  return lines.join("\n");
}

/** The place where the router keeps the location: the URL path or the URL fragment. */
export type RouterMode = "browser" | "hash";

/**
 * Write the source of `virtual:rapido/history`.
 *
 * The default export is one history instance. Vite evaluates a module once, so each
 * import of the module in the app gets the same instance.
 *
 * @param runtime The absolute path of the router module.
 */
export function generateHistoryModule(
  runtime: string,
  router: RouterMode = "browser",
  base = "/",
): string {
  const factory = router === "hash" ? "createHashHistory" : "createBrowserHistory";
  const args = router === "hash" ? "" : `{ base: ${JSON.stringify(base)} }`;
  return `import { ${factory} } from ${JSON.stringify(normalizePath(runtime))};
const history = ${factory}(${args});
export default history;
`;
}

/**
 * Write the source of `virtual:rapido/entry`.
 *
 * @param scenarios The absolute path of the scenarios runtime module, or `null` if the
 *   prototype has no scenario.
 */
function generateEntryModule(options: RoutesPluginOptions, scenarios: string | null): string {
  const scenario = scenarioEntryParts(scenarios, options.toolbar !== false);
  return `import ${JSON.stringify(normalizePath(options.styles))};
import { createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Router } from ${JSON.stringify(normalizePath(options.runtime))};
import routes from ${JSON.stringify(ROUTES_MODULE)};
import history from ${JSON.stringify(HISTORY_MODULE)};
${scenario.imports}
const container = document.getElementById("root");
if (container === null) throw new Error("The page has no #root element.");
const app = createElement(Router, { routes, history });
createRoot(container).render(createElement(StrictMode, null, ${scenario.wrap("app")}));
`;
}

/** The options of {@link rapidoRoutes}. */
export interface RoutesPluginOptions {
  /** The absolute path of the prototype directory. */
  root: string;
  /** The absolute path of the router module. The default entry and the history module import it. */
  runtime: string;
  /** The absolute path of the style sheet that the default entry imports. */
  styles: string;
  /**
   * The absolute path of the scenarios runtime module. If the prototype has a scenario
   * file in `scenarios/`, the default entry puts a `ScenarioProvider` around the router.
   */
  scenarios: string;
  /** The history that `virtual:rapido/history` exports. The default is `browser`. */
  router?: RouterMode | undefined;
  /** The base path of the app. In the `browser` mode, the router removes it from each URL. */
  base?: string | undefined;
  /**
   * If `false`, the default entry does not show the `ScenarioToolbar`. The
   * `?scenario=` URL parameter still works. The default is `true`.
   */
  toolbar?: boolean | undefined;
}

/**
 * Create the Vite plugin for the file-based routes.
 *
 * The plugin generates `virtual:rapido/routes` from `<root>/pages`, and
 * `virtual:rapido/history` from the `router` and `base` options. If the prototype has
 * no `index.html`, the plugin also supplies a default page that mounts the router.
 */
export function rapidoRoutes(options: RoutesPluginOptions): Plugin {
  const pagesDir = path.join(options.root, "pages");
  const indexHtml = path.join(options.root, "index.html");
  const hasOwnHtml = () => existsSync(indexHtml);

  return {
    name: "rapido:routes",

    resolveId(id) {
      if (id === ROUTES_MODULE) return RESOLVED_ROUTES;
      if (id === ENTRY_MODULE || id === `/${ENTRY_MODULE}`) return RESOLVED_ENTRY;
      if (id === HISTORY_MODULE) return RESOLVED_HISTORY;
      // The build reads `<root>/index.html` as its input. Supply it if the file is absent.
      if (normalizePath(id) === normalizePath(indexHtml) && !hasOwnHtml()) return indexHtml;
      return null;
    },

    async load(id) {
      if (id === RESOLVED_ROUTES) {
        const manifest = createManifest(await listFiles(pagesDir));
        return generateRoutesModule(manifest, pagesDir);
      }
      if (id === RESOLVED_HISTORY) {
        return generateHistoryModule(options.runtime, options.router, options.base);
      }
      if (id === RESOLVED_ENTRY) {
        const files = await listScenarioFiles(path.join(options.root, SCENARIOS_DIR));
        return generateEntryModule(options, files.length > 0 ? options.scenarios : null);
      }
      if (normalizePath(id) === normalizePath(indexHtml) && !hasOwnHtml()) return DEFAULT_HTML;
      return null;
    },

    configureServer(server) {
      // A new or a removed page changes the route table. The plugin watches the
      // directory here, not with `addWatchFile` in `load`. In dev mode, Vite adds each
      // watch file to the imports of the module, and a directory is not a module.
      server.watcher.add(pagesDir);
      const update = (file: string) => {
        const relative = path.relative(pagesDir, file);
        if (relative.startsWith("..") || path.isAbsolute(relative)) return;
        if (!PAGE_EXTENSIONS.some((ext) => file.endsWith(ext))) return;
        const module = server.moduleGraph.getModuleById(RESOLVED_ROUTES);
        if (module === undefined) return;
        server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", update);
      server.watcher.on("unlink", update);

      // Vite runs this middleware after its own `index.html` middleware.
      return () => {
        server.middlewares.use((req, res, next) => {
          const accept = req.headers.accept ?? "";
          if (hasOwnHtml() || req.method !== "GET" || !accept.includes("text/html")) {
            next();
            return;
          }
          server
            .transformIndexHtml(req.originalUrl ?? "/", DEFAULT_HTML)
            .then((html) => {
              res.setHeader("Content-Type", "text/html");
              res.end(html);
            })
            .catch(next);
        });
      };
    },
  };
}

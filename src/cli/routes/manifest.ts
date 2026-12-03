import { readdir } from "node:fs/promises";
import path from "node:path";

/** The file extensions of a page or a layout. */
export const PAGE_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"] as const;

/** A page file and the layout files that wrap it. All paths are relative to `pages/`. */
export interface ManifestView {
  file: string;
  /** The layout files, from the outermost to the innermost. */
  layouts: string[];
}

/** One route of the manifest. */
export interface ManifestRoute extends ManifestView {
  /** The URL pattern, for example `/users/:id`. */
  path: string;
}

/** The routes that the files in `pages/` define. */
export interface RouteManifest {
  routes: ManifestRoute[];
  /** The `404` page, or `null` if the app has none. */
  notFound: ManifestView | null;
}

/** Two page files map to the same URL, or a file name is not valid. */
export class RouteManifestError extends Error {
  override name = "RouteManifestError";
}

const LAYOUT = "_layout";

function stripExtension(file: string): string | null {
  const extension = PAGE_EXTENSIONS.find((ext) => file.endsWith(ext));
  if (extension === undefined || file.endsWith(".d.ts")) return null;
  return file.slice(0, -extension.length);
}

/** Return true for a name that the router ignores, for example `_components` or `.DS_Store`. */
function isHidden(name: string): boolean {
  return name.startsWith("_") || name.startsWith(".");
}

function toSegment(name: string, file: string): string {
  const dynamic = /^\[([A-Za-z_$][\w$]*)\]$/.exec(name);
  if (dynamic?.[1] !== undefined) return `:${dynamic[1]}`;
  if (/[[\]:]/.test(name)) {
    throw new RouteManifestError(`The file name is not valid: ${file}. Write a dynamic segment as [name].`);
  }
  return name;
}

/**
 * Map the files in `pages/` to routes, as the Next.js pages directory does.
 *
 * - `index.tsx` maps to `/`, and `about.tsx` maps to `/about`.
 * - `users/[id].tsx` maps to `/users/:id`.
 * - `_layout.tsx` wraps each page in its directory and below.
 * - `404.tsx` at the top level is the page for a URL that matches no route.
 * - The router ignores each other file or directory whose name starts with `_` or `.`.
 *
 * @param files The page files, relative to `pages/`, with `/` as the separator.
 * @throws {RouteManifestError} If two files map to the same URL, or a file name is not valid.
 */
export function createManifest(files: readonly string[]): RouteManifest {
  const layouts = new Map<string, string>();
  const pages: { file: string; parts: string[] }[] = [];

  for (const file of [...files].sort()) {
    const stem = stripExtension(file);
    if (stem === null) continue;
    const parts = stem.split("/");
    const name = parts.pop() ?? "";
    if (parts.some(isHidden)) continue;
    const dir = parts.join("/");
    if (name === LAYOUT) {
      const other = layouts.get(dir);
      if (other !== undefined) {
        throw new RouteManifestError(`Two layouts are in one directory: ${other} and ${file}.`);
      }
      layouts.set(dir, file);
      continue;
    }
    if (isHidden(name)) continue;
    pages.push({ file, parts: [...parts, name] });
  }

  const layoutsFor = (parts: readonly string[]): string[] => {
    const result: string[] = [];
    for (let depth = 0; depth < parts.length; depth++) {
      const layout = layouts.get(parts.slice(0, depth).join("/"));
      if (layout !== undefined) result.push(layout);
    }
    return result;
  };

  const routes: ManifestRoute[] = [];
  const owners = new Map<string, string>();
  let notFound: ManifestView | null = null;

  for (const { file, parts } of pages) {
    if (parts.length === 1 && parts[0] === "404") {
      notFound = { file, layouts: layoutsFor(parts) };
      continue;
    }
    const segments = parts.map((part) => toSegment(part, file));
    if (segments.at(-1) === "index") segments.pop();
    const routePath = `/${segments.join("/")}`;

    // `/users/:id` and `/users/:name` match the same URLs.
    const key = routePath.replace(/:[^/]+/g, ":");
    const owner = owners.get(key);
    if (owner !== undefined) {
      throw new RouteManifestError(`Two pages map to the URL ${routePath}: ${owner} and ${file}.`);
    }
    owners.set(key, file);
    routes.push({ path: routePath, file, layouts: layoutsFor(parts) });
  }

  return { routes, notFound };
}

/** Return each file below `dir`, relative to `dir`, with `/` as the separator. */
export async function listFiles(dir: string, prefix = ""): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const files: string[] = [];
  for (const entry of entries) {
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) files.push(...(await listFiles(path.join(dir, entry.name), `${relative}/`)));
    else if (entry.isFile()) files.push(relative);
  }
  return files;
}

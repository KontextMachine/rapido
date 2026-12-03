/** The part of a URL that the router reads. */
export interface RouterLocation {
  /** The path, for example `/users/42`. It always starts with `/`. */
  pathname: string;
  /** The query string with its `?`, or an empty string. */
  search: string;
  /** The fragment with its `#`, or an empty string. */
  hash: string;
}

/**
 * The source of the current location.
 *
 * The router reads and changes the location only through this interface. A different
 * implementation can keep the location in the URL fragment, for a host with no rewrites.
 */
export interface RouterHistory {
  /** Return the current location. */
  location(): RouterLocation;
  /** Return the `href` attribute for a link to `to`. */
  createHref(to: string): string;
  /** Add a new entry for `to`. */
  push(to: string): void;
  /** Replace the current entry with `to`. */
  replace(to: string): void;
  /** Call `listener` after each change of the location. Return a function that stops the calls. */
  listen(listener: () => void): () => void;
}

/** The options of {@link createBrowserHistory}. */
export interface BrowserHistoryOptions {
  /**
   * The URL path where the app starts, for example `/my-proto/`. The router removes
   * it from each location and adds it to each link. The default is `/`.
   */
  base?: string | undefined;
}

/** Return the base path with no `/` at the end, for example `/my-proto`. The root is an empty string. */
function basePrefix(base: string | undefined): string {
  if (base === undefined) return "";
  const withSlash = base.startsWith("/") ? base : `/${base}`;
  return withSlash.replace(/\/+$/, "");
}

/** Remove the base prefix from a path. A path outside the base does not change. */
function stripBase(pathname: string, prefix: string): string {
  if (prefix === "") return pathname;
  if (pathname === prefix) return "/";
  if (pathname.startsWith(`${prefix}/`)) return pathname.slice(prefix.length);
  return pathname;
}

/** Create a history that keeps the location in the URL path, with the History API. */
export function createBrowserHistory(options: BrowserHistoryOptions = {}): RouterHistory {
  const prefix = basePrefix(options.base);
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  // Only a path from the app root gets the base. A query or a fragment stays relative.
  const href = (to: string) => (to.startsWith("/") ? `${prefix}${to}` : to);

  return {
    location() {
      const { pathname, search, hash } = window.location;
      return { pathname: stripBase(pathname, prefix), search, hash };
    },
    createHref(to) {
      return href(to);
    },
    push(to) {
      window.history.pushState(null, "", href(to));
      notify();
    },
    replace(to) {
      window.history.replaceState(null, "", href(to));
      notify();
    },
    listen(listener) {
      listeners.add(listener);
      if (listeners.size === 1) window.addEventListener("popstate", notify);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("popstate", notify);
      };
    },
  };
}

/** Read a location from the text after the `#` of the URL, for example `/users/42?tab=1`. */
function parseHashPath(text: string): RouterLocation {
  const path = text.startsWith("/") ? text : `/${text}`;
  const hashAt = path.indexOf("#");
  const beforeHash = hashAt === -1 ? path : path.slice(0, hashAt);
  const hash = hashAt === -1 ? "" : path.slice(hashAt);
  const searchAt = beforeHash.indexOf("?");
  const pathname = searchAt === -1 ? beforeHash : beforeHash.slice(0, searchAt);
  const search = searchAt === -1 ? "" : beforeHash.slice(searchAt);
  return { pathname, search, hash };
}

/**
 * Create a history that keeps the location in the URL fragment, for example
 * `index.html#/users/42`.
 *
 * The server always gets the request for the same file, so the app runs on a static
 * host with no rewrites and from any directory. The router ignores the URL path.
 */
export function createHashHistory(): RouterHistory {
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    location() {
      return parseHashPath(window.location.hash.slice(1));
    },
    createHref(to) {
      return `#${to}`;
    },
    push(to) {
      // pushState does not send `hashchange`, so the history tells the listeners.
      window.history.pushState(null, "", `#${to}`);
      notify();
    },
    replace(to) {
      window.history.replaceState(null, "", `#${to}`);
      notify();
    },
    listen(listener) {
      listeners.add(listener);
      // The back button and a change in the address bar send `hashchange`.
      if (listeners.size === 1) window.addEventListener("hashchange", notify);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("hashchange", notify);
      };
    },
  };
}

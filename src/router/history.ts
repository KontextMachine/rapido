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

/** Create a history that keeps the location in the URL path, with the History API. */
export function createBrowserHistory(): RouterHistory {
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    location() {
      const { pathname, search, hash } = window.location;
      return { pathname, search, hash };
    },
    createHref(to) {
      return to;
    },
    push(to) {
      window.history.pushState(null, "", to);
      notify();
    },
    replace(to) {
      window.history.replaceState(null, "", to);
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

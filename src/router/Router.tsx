import {
  createContext,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createBrowserHistory, type RouterHistory, type RouterLocation } from "./history.js";
import { createMatcher } from "./match.js";
import type { RouteParams, RouteTable, RouteView } from "./types.js";

/** The options of a navigation. */
export interface NavigateOptions {
  /** If true, the navigation replaces the current history entry. */
  replace?: boolean;
}

/** A function that goes to a different URL in the prototype. */
export type NavigateFunction = (to: string, options?: NavigateOptions) => void;

interface RouterState {
  history: RouterHistory;
  location: RouterLocation;
  params: RouteParams;
  navigate: NavigateFunction;
}

const RouterContext = createContext<RouterState | null>(null);

function useRouterState(hook: string): RouterState {
  const state = useContext(RouterContext);
  if (state === null) throw new Error(`${hook} must be inside a <Router>.`);
  return state;
}

/** The page that the router shows if no route matches and the app has no `pages/404`. */
export function DefaultNotFound(): ReactNode {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem" }}>
      <h1>404</h1>
      <p>This page does not exist.</p>
    </main>
  );
}

const defaultNotFound: RouteView = { component: DefaultNotFound, layouts: [] };
const noParams: RouteParams = {};

function sameLocation(a: RouterLocation, b: RouterLocation): boolean {
  return a.pathname === b.pathname && a.search === b.search && a.hash === b.hash;
}

/** The props of {@link Router}. */
export interface RouterProps {
  /** The route table. The default entry gives the table from `virtual:rapido/routes`. */
  routes: RouteTable;
  /**
   * The source of the location. The default keeps the location in the URL path.
   * The router reads this prop only at the first render.
   */
  history?: RouterHistory;
}

/**
 * Render the page that matches the current URL, inside its layouts.
 *
 * The router loads each page on demand. It keeps the old page on the screen until
 * the new page is ready.
 */
export function Router({ routes, history: historyProp }: RouterProps): ReactNode {
  const [history] = useState(() => historyProp ?? createBrowserHistory());
  const [location, setLocation] = useState(() => history.location());

  useEffect(() => {
    const update = () => {
      const next = history.location();
      startTransition(() => {
        setLocation((current) => (sameLocation(current, next) ? current : next));
      });
    };
    const stop = history.listen(update);
    // The location can change before the effect runs.
    update();
    return stop;
  }, [history]);

  const match = useMemo(() => createMatcher(routes.routes), [routes]);
  const found = useMemo(() => match(location.pathname), [match, location.pathname]);
  const view: RouteView = found?.route ?? routes.notFound ?? defaultNotFound;
  const params = found?.params ?? noParams;

  const navigate = useCallback<NavigateFunction>(
    (to, options) => {
      if (options?.replace === true) history.replace(to);
      else history.push(to);
    },
    [history],
  );

  const state = useMemo(
    () => ({ history, location, params, navigate }),
    [history, location, params, navigate],
  );

  let tree: ReactNode = <view.component />;
  for (const Layout of [...view.layouts].reverse()) {
    tree = <Layout>{tree}</Layout>;
  }

  return (
    <RouterContext value={state}>
      <Suspense fallback={null}>{tree}</Suspense>
    </RouterContext>
  );
}

/** Return the parameters of the dynamic segments, for example `{ id: "42" }` for `/users/:id`. */
export function useParams<T extends string = string>(): Readonly<Record<T, string>> {
  return useRouterState("useParams").params;
}

/** Return the current location. */
export function useLocation(): RouterLocation {
  return useRouterState("useLocation").location;
}

/** Return a function that goes to a different URL. */
export function useNavigate(): NavigateFunction {
  return useRouterState("useNavigate").navigate;
}

/** The props of {@link Link}. */
export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  /** The target URL, for example `/users/42`. */
  to: string;
  /** If true, the navigation replaces the current history entry. */
  replace?: boolean;
}

function isExternal(to: string): boolean {
  return /^[a-z][a-z\d+.-]*:/i.test(to) || to.startsWith("//");
}

/**
 * Render a link to a different page of the prototype.
 *
 * A click goes to the page without a reload. A modified click, for example
 * Ctrl+click, keeps the browser behaviour.
 */
export function Link({ to, replace, onClick, target, ...rest }: LinkProps): ReactNode {
  const { history, navigate } = useRouterState("Link");
  const external = isExternal(to);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      external ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      (target !== undefined && target !== "_self")
    ) {
      return;
    }
    event.preventDefault();
    navigate(to, { replace: replace === true });
  };

  return (
    <a {...rest} href={external ? to : history.createHref(to)} target={target} onClick={handleClick} />
  );
}

/**
 * Return the location and the navigate function, or `null` outside a `<Router>`.
 * Rapido uses this function inside the package. The router index does not export it.
 */
export function useOptionalRouter(): {
  history: RouterHistory;
  location: RouterLocation;
  navigate: NavigateFunction;
} | null {
  return useContext(RouterContext);
}

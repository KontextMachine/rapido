/**
 * The React side of the fake login: `<AuthProvider>`, `useAuth()`,
 * `useCurrentUser()` and `<RequireLogin>`.
 */

import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useOptionalRouter } from "../router/Router.js";
import { AuthContext } from "./auth-context.js";
import type { ScenarioAuth } from "./auth-store.js";
import { LoginScreen } from "./LoginScreen.js";
import type { Persona } from "./scenario.js";

/** The props of `<AuthProvider>`. */
export interface AuthProviderProps {
  /** The login state that `useAuth()` and `useCurrentUser()` read. `createScenarioAuth()` makes it. */
  readonly auth: ScenarioAuth;
  readonly children?: ReactNode;
}

/**
 * Give a login state to `useAuth()` and `useCurrentUser()`.
 *
 * `<ScenarioProvider>` puts this component around the app. A prototype needs it
 * only without a `<ScenarioProvider>`.
 */
export function AuthProvider({ auth, children }: AuthProviderProps): ReactNode {
  return <AuthContext value={auth}>{children}</AuthContext>;
}

/** The value of `useAuth()`. */
export interface AuthValue {
  /** The personas of the active scenario. */
  readonly personas: readonly Persona[];
  /** The persona that is logged in, or `null`. */
  readonly persona: Persona | null;
  /**
   * Log in as a persona. The login survives a reload.
   *
   * @throws If no persona of the active scenario has the id.
   */
  readonly login: (personaId: string) => void;
  /** Log out. */
  readonly logout: () => void;
}

function useAuthStore(hook: string): ScenarioAuth {
  const auth = useContext(AuthContext);
  if (auth === null) {
    throw new Error(
      `${hook} needs a <ScenarioProvider>. Add a scenarios/ directory, or put a <ScenarioProvider> around the app.`,
    );
  }
  return auth;
}

function usePersona(auth: ScenarioAuth): Persona | null {
  const subscribe = useCallback((listener: () => void) => auth.subscribe(listener), [auth]);
  const read = useCallback(() => auth.current(), [auth]);
  return useSyncExternalStore(subscribe, read, read);
}

/**
 * Return the personas of the active scenario, the persona that is logged in,
 * and the functions `login` and `logout`.
 *
 * @example
 * const { personas, login, logout } = useAuth();
 * <Button onClick={() => { login(personas[0].id); }}>Log in</Button>
 */
export function useAuth(): AuthValue {
  const auth = useAuthStore("useAuth()");
  const persona = usePersona(auth);
  return useMemo(
    () => ({
      personas: auth.personas,
      persona,
      login: (personaId: string) => {
        auth.login(personaId);
      },
      logout: () => {
        auth.logout();
      },
    }),
    [auth, persona],
  );
}

/** The value of `useCurrentUser()` while a persona is logged in. */
export interface CurrentUser<R = Record<string, unknown>> {
  /** The persona that is logged in. */
  readonly persona: Persona;
  /**
   * The user record of the persona. See `model` and `userId` of `Persona`.
   * The value is `undefined` while the record loads, or if the persona has no
   * user record. The value is `null` if no record has the id.
   */
  readonly user: R | null | undefined;
}

interface LoadedUser {
  readonly auth: ScenarioAuth;
  readonly key: string;
  readonly user: Record<string, unknown> | null;
}

/**
 * Return the persona that is logged in and its user record, or `null` if no
 * persona is logged in.
 *
 * The hook reads the user record again after each change to its model. Give
 * the type of the record as `R`.
 *
 * @example
 * const me = useCurrentUser<InferRecord<typeof User>>();
 * if (me === null) return <LoginScreen />;
 * return <p>Hello, {me.user?.name ?? me.persona.name}</p>;
 */
export function useCurrentUser<R = Record<string, unknown>>(): CurrentUser<R> | null {
  const auth = useAuthStore("useCurrentUser()");
  const persona = usePersona(auth);
  const model = persona?.model;
  const userId = persona?.userId;
  const key = model === undefined || userId === undefined ? undefined : `${model.name}:${userId}`;
  const [loaded, setLoaded] = useState<LoadedUser | undefined>(undefined);

  useEffect(() => {
    const backend = auth.backend;
    if (key === undefined || model === undefined || userId === undefined || backend === undefined) {
      return undefined;
    }
    const collection = backend.collection(model);
    let live = true;
    const load = () => {
      // The login must not fail at random, so this read has no simulated errors.
      collection.get(userId, { errorRate: 0 }).then(
        (record) => {
          if (live) setLoaded({ auth, key, user: (record as Record<string, unknown> | undefined) ?? null });
        },
        () => {
          // The read fails only if the backend fails. The user stays unknown.
        },
      );
    };
    load();
    const stop = collection.subscribe(load);
    return () => {
      live = false;
      stop();
    };
  }, [auth, key, model, userId]);

  return useMemo(() => {
    if (persona === null) return null;
    const user = loaded?.auth === auth && loaded.key === key ? loaded.user : undefined;
    return { persona, user: user as R | null | undefined };
  }, [persona, loaded, auth, key]);
}

/** The props of `<RequireLogin>`. */
export interface RequireLoginProps {
  /**
   * The path of the login page, for example `"/login"`. If you give it, a visitor
   * with no login goes to this page. The page gets the current URL in the
   * `next` query parameter, and `<LoginScreen>` returns there after the login.
   * If you do not give it, `<RequireLogin>` shows `<LoginScreen>` in place of
   * its children.
   */
  readonly to?: string;
  /** The page that needs a login. */
  readonly children?: ReactNode;
}

/**
 * Show the children only to a visitor with a login.
 *
 * A visitor with no login sees the login screen. After the login, the visitor
 * sees the page again. Put this component in a layout to guard all its pages.
 *
 * @example
 * // pages/_layout.tsx
 * export default function Layout({ children }: LayoutProps) {
 *   return <RequireLogin>{children}</RequireLogin>;
 * }
 */
export function RequireLogin({ to, children }: RequireLoginProps): ReactNode {
  const { persona } = useAuth();
  const router = useOptionalRouter();
  if (to !== undefined && router === null) {
    throw new Error('<RequireLogin to="..."> must be inside a <Router>.');
  }
  const redirect = persona === null && to !== undefined && router !== null ? loginHref(to, router.location) : undefined;
  const navigate = router?.navigate;

  useEffect(() => {
    if (redirect !== undefined && navigate !== undefined) navigate(redirect, { replace: true });
  }, [redirect, navigate]);

  if (persona !== null) return children;
  if (to !== undefined) return null;
  return <LoginScreen />;
}

function loginHref(to: string, location: { pathname: string; search: string; hash: string }): string {
  const here = `${location.pathname}${location.search}${location.hash}`;
  const separator = to.includes("?") ? "&" : "?";
  return `${to}${separator}next=${encodeURIComponent(here)}`;
}

/**
 * The "log in as" screen: it lists the personas of the active scenario.
 */

import { useContext, useId, useState, type ReactNode, type SyntheticEvent } from "react";
import { useOptionalRouter } from "../router/Router.js";
import { Button } from "../ui/components/button.js";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../ui/components/card.js";
import { Input } from "../ui/components/input.js";
import { Label } from "../ui/components/label.js";
import { cn } from "../ui/lib/utils.js";
import { AuthContext } from "./auth-context.js";
import type { Persona } from "./scenario.js";

/** The props of `<LoginScreen>`. */
export interface LoginScreenProps {
  /** The title of the screen. The default is `"Log in"`. */
  readonly title?: ReactNode;
  /** The text under the title. */
  readonly description?: ReactNode;
  /**
   * Rapido calls this function after the login. If the URL has a `next` query
   * parameter, the screen goes to that path after the call.
   */
  readonly onLogin?: (persona: Persona) => void;
  readonly className?: string;
}

/**
 * Show a "log in as" screen. The screen lists the personas of the active
 * scenario. It accepts any password and stores no password.
 *
 * After the login, the screen goes to the path in the `next` query parameter,
 * if the URL has one. `<RequireLogin to="/login">` sets that parameter.
 *
 * @example
 * // pages/login.tsx
 * export default function Login() {
 *   return <LoginScreen />;
 * }
 */
export function LoginScreen({ title = "Log in", description, onLogin, className }: LoginScreenProps): ReactNode {
  const auth = useContext(AuthContext);
  if (auth === null) {
    throw new Error(
      "<LoginScreen> needs a <ScenarioProvider>. Add a scenarios/ directory, or put a <ScenarioProvider> around the app.",
    );
  }
  const router = useOptionalRouter();
  const personas = auth.personas;
  const [selected, setSelected] = useState<string | undefined>(() => auth.current()?.id ?? personas[0]?.id);
  const passwordId = useId();

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    // The fake login accepts any password. The form does not read the password.
    const persona = personas.find((item) => item.id === selected);
    if (persona === undefined) return;
    auth.login(persona.id);
    onLogin?.(persona);
    const next = router === null ? null : safeNext(router.location.search);
    if (next !== null && router !== null) router.navigate(next, { replace: true });
  };

  return (
    <div className={cn("flex min-h-svh items-center justify-center p-6", className)}>
      <Card className="w-full max-w-sm">
        <form onSubmit={submit} className="flex flex-col gap-6">
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>
              {description ?? "This is a prototype. Choose a persona. Any password works."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {personas.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                The active scenario has no personas. Add a &quot;personas&quot; list to the scenario.
              </p>
            ) : (
              <div role="radiogroup" aria-label="Personas" className="flex flex-col gap-2">
                {personas.map((persona) => (
                  <Button
                    key={persona.id}
                    type="button"
                    role="radio"
                    aria-checked={persona.id === selected}
                    variant={persona.id === selected ? "default" : "outline"}
                    className="h-auto flex-col items-start gap-0.5 py-2 text-left whitespace-normal"
                    onClick={() => {
                      setSelected(persona.id);
                    }}
                  >
                    <span className="font-medium">{persona.name}</span>
                    {persona.description === undefined ? null : (
                      <span className="text-xs font-normal opacity-80">{persona.description}</span>
                    )}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor={passwordId}>Password</Label>
              <Input id={passwordId} type="password" autoComplete="off" placeholder="Any password" />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={selected === undefined}>
              Log in
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}

/** Return the `next` path of the query, or `null`. Only a path inside the app is valid. */
function safeNext(search: string): string | null {
  const next = new URLSearchParams(search).get("next");
  if (next === null || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

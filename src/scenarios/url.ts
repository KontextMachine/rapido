/**
 * The `?scenario=<name>` URL parameter. A shared URL with the parameter opens
 * that scenario.
 */

import { pickScenario, type Scenario } from "./scenario.js";

/** The name of the URL query parameter that selects a scenario. */
export const SCENARIO_PARAM = "scenario";

/** The parts of `window.location` that the functions in this module read. */
type UrlParts = Pick<Location, "search" | "hash">;

/**
 * Return the value of `?scenario=` in the URL, or `null` if the URL has none.
 *
 * The function reads the query of the URL first. Then it reads a query in the
 * fragment, for example `#/users?scenario=empty`, because the hash router keeps
 * its query there.
 */
export function readScenarioParam(location: UrlParts | undefined = currentLocation()): string | null {
  if (location === undefined) return null;
  const fromSearch = new URLSearchParams(location.search).get(SCENARIO_PARAM);
  if (fromSearch !== null && fromSearch !== "") return fromSearch;
  const queryAt = location.hash.indexOf("?");
  if (queryAt === -1) return null;
  const query = location.hash.slice(queryAt + 1).split("#")[0] ?? "";
  const fromHash = new URLSearchParams(query).get(SCENARIO_PARAM);
  return fromHash === null || fromHash === "" ? null : fromHash;
}

/**
 * Put `?scenario=<name>` in the query of the current URL.
 *
 * The function keeps the path, the other parameters and the fragment. It replaces
 * the current history entry, so the page does not reload and the back button
 * does not return to the old scenario.
 */
export function writeScenarioParam(name: string): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (url.searchParams.get(SCENARIO_PARAM) === name) return;
  url.searchParams.set(SCENARIO_PARAM, name);
  window.history.replaceState(window.history.state, "", url.href);
}

/** The scenario at the start, and the unknown `?scenario=` value, if any. */
export interface InitialScenario<S extends Scenario = Scenario> {
  /** The scenario at the start. */
  readonly scenario: S;
  /** The value of `?scenario=` if no scenario has that name, or `null`. */
  readonly unknownParam: string | null;
}

/**
 * Choose the scenario at the start.
 *
 * The order is: the `?scenario=` parameter, then `initial`, then the scenario with
 * `default: true`, then the first scenario. If no scenario has the name in the
 * parameter, the function ignores the parameter and returns its value as
 * `unknownParam`.
 *
 * @throws If the list is not valid, or if no scenario has the name `initial`.
 */
export function chooseInitialScenario<S extends Scenario>(
  scenarios: readonly S[],
  initial: string | undefined,
  param: string | null,
): InitialScenario<S> {
  if (param !== null && scenarios.some((scenario) => scenario.name === param)) {
    return { scenario: pickScenario(scenarios, param), unknownParam: null };
  }
  return { scenario: pickScenario(scenarios, initial), unknownParam: param };
}

/** Return the warning for a `?scenario=` value that no scenario has. */
export function unknownParamMessage(param: string, scenarios: readonly Scenario[]): string {
  const known = scenarios.map((scenario) => `"${scenario.name}"`).join(", ");
  return `Rapido: no scenario has the name "${param}" from ?${SCENARIO_PARAM}=. Rapido uses the default scenario. The scenarios are ${known}.`;
}

function currentLocation(): UrlParts | undefined {
  return typeof window === "undefined" ? undefined : window.location;
}

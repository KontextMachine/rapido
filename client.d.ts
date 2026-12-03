/**
 * The types of the virtual modules that Rapido supplies to a prototype.
 *
 * Add `/// <reference types="@kontextmachine/rapido/client" />` to a file of the prototype, or add
 * `"@kontextmachine/rapido/client"` to `compilerOptions.types` in its `tsconfig.json`.
 */

declare module "virtual:rapido/routes" {
  import type { RouteEntry, RouteTable, RouteView } from "@kontextmachine/rapido";

  /** The routes that the files in `pages/` define. */
  export const routes: readonly RouteEntry[];
  /** The view of `pages/404`, or `null` if the prototype has none. */
  export const notFound: RouteView | null;
  /** The route table. Give it to `<Router routes={...} />`. */
  const table: RouteTable;
  export default table;
}

declare module "virtual:rapido/history" {
  import type { RouterHistory } from "@kontextmachine/rapido";

  /**
   * The history that `--router` and `--base` select. Give it to
   * `<Router history={...} />` in a prototype with its own entry. Each import gets the
   * same instance.
   */
  const history: RouterHistory;
  export default history;
}

declare module "virtual:rapido/scenarios" {
  import type { Scenario } from "@kontextmachine/rapido";

  /** The default export of each file in `scenarios/`, sorted by file name. */
  export const scenarios: readonly Scenario[];
  export default scenarios;
}

/**
 * The Rapido style sheet: Tailwind CSS and the shadcn/ui theme. The default entry
 * imports it. A prototype with its own entry imports it once, in that entry.
 */
declare module "@kontextmachine/rapido/styles.css" {}

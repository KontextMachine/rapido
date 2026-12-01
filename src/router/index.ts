/**
 * The Rapido router: client-side routes for the pages in `pages/**`.
 */

export { createBrowserHistory } from "./history.js";
export type { RouterHistory, RouterLocation } from "./history.js";
export { createMatcher } from "./match.js";
export type { RouteMatch } from "./match.js";
export { DefaultNotFound, Link, Router, useLocation, useNavigate, useParams } from "./Router.js";
export type { LinkProps, NavigateFunction, NavigateOptions, RouterProps } from "./Router.js";
export type { LayoutProps, RouteEntry, RouteParams, RouteTable, RouteView } from "./types.js";

import type { ComponentType, ReactNode } from "react";

/** The props of a layout component. A layout wraps the page in `children`. */
export interface LayoutProps {
  children: ReactNode;
}

/** A page and the layouts that wrap it. */
export interface RouteView {
  /** The page component. */
  component: ComponentType;
  /** The layouts that wrap the page, from the outermost to the innermost. */
  layouts: readonly ComponentType<LayoutProps>[];
}

/** One route of the route table. */
export interface RouteEntry extends RouteView {
  /** The URL pattern, for example `/users/:id`. */
  path: string;
}

/**
 * The route table of a prototype.
 *
 * The Vite plugin generates it from `pages/**` as the module `virtual:rapido/routes`.
 */
export interface RouteTable {
  routes: readonly RouteEntry[];
  /** The view for a URL that matches no route. If it is absent, the router shows a default page. */
  notFound?: RouteView | null | undefined;
}

/** The parameters of the dynamic segments in the current URL. */
export type RouteParams = Readonly<Record<string, string>>;

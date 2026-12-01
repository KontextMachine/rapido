/**
 * The app shell: a header, a side navigation and a content area.
 */

import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";

import { ComponentStyles, cx } from "./styles.js";

/** The props of `AppShell`. Each native `<div>` prop applies too, except `title`. */
export interface AppShellProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** The app name in the header. */
  title?: ReactNode;
  /** The content at the right end of the header, for example a user avatar. */
  actions?: ReactNode;
  /** The side navigation, for example a `SideNav`. */
  nav?: ReactNode;
  /** The label of the side navigation for screen readers. The default is `"Main"`. */
  navLabel?: string;
}

/**
 * The page layout of an app. It has a header at the top, an optional side
 * navigation at the left, and the children in the content area.
 */
export function AppShell({
  title,
  actions,
  nav,
  navLabel = "Main",
  className,
  children,
  ...rest
}: AppShellProps): ReactNode {
  const hasNav = nav !== undefined && nav !== null;
  return (
    <>
      <ComponentStyles />
      <div {...rest} className={cx("rapido-shell", className)} data-nav={hasNav}>
        <header className="rapido-shell-header">
          {title === undefined ? null : <h1 className="rapido-shell-title">{title}</h1>}
          {actions === undefined ? null : <div className="rapido-shell-actions">{actions}</div>}
        </header>
        {hasNav ? (
          <nav className="rapido-shell-nav" aria-label={navLabel}>
            {nav}
          </nav>
        ) : null}
        <main className="rapido-shell-content">{children}</main>
      </div>
    </>
  );
}

/** One link of a `SideNav`. */
export interface SideNavItem {
  label: ReactNode;
  href: string;
  /** If true, the link shows as the current page and gets `aria-current="page"`. */
  active?: boolean;
  /** The link calls this function on a click, for example to route on the client. */
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/** The props of `SideNav`. Each native `<ul>` prop applies too, except `children`. */
export interface SideNavProps extends Omit<ComponentPropsWithRef<"ul">, "children"> {
  items: readonly SideNavItem[];
}

/** A vertical list of links for the `nav` slot of `AppShell`. */
export function SideNav({ items, className, ...rest }: SideNavProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <ul {...rest} className={cx("rapido-nav-list", className)}>
        {items.map((item) => (
          <li key={item.href}>
            <a
              className="rapido-nav-link"
              href={item.href}
              aria-current={item.active === true ? "page" : undefined}
              onClick={item.onClick}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

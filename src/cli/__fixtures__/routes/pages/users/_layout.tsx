import type { LayoutProps } from "@kontextmachine/rapido";

export default function UsersLayout({ children }: LayoutProps) {
  return <section aria-label="Users">{children}</section>;
}

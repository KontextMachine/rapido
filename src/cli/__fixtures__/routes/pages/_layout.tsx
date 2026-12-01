import type { LayoutProps } from "rapido";
import { Link } from "rapido";

export default function RootLayout({ children }: LayoutProps) {
  return (
    <>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/users/42">User 42</Link>
      </nav>
      <main>{children}</main>
    </>
  );
}

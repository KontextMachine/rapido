import { MoonIcon, SunIcon } from "lucide-react";
import {
  Button,
  Link,
  RequireLogin,
  ThemeProvider,
  Toaster,
  useAuth,
  useCurrentUser,
  useLocation,
  useTheme,
  type LayoutProps,
} from "@kontextmachine/rapido";
import type { UserRecord } from "../models.js";

/** The header of each page after the login. */
function Header() {
  const me = useCurrentUser<UserRecord>();
  const { logout } = useAuth();
  const { mode, toggleMode } = useTheme();

  return (
    <header className="border-b">
      <nav className="mx-auto flex max-w-4xl items-center gap-4 p-4">
        <Link to="/" className="font-semibold">
          Team Tasks
        </Link>
        <Link to="/me" className="text-sm text-muted-foreground hover:text-foreground">
          My tasks
        </Link>
        <span className="ml-auto text-sm text-muted-foreground">
          {me?.user?.name ?? me?.persona.name}
        </span>
        <Button variant="ghost" size="icon" onClick={toggleMode} aria-label="Change the theme">
          {mode === "light" ? <MoonIcon /> : <SunIcon />}
        </Button>
        <Button variant="outline" size="sm" onClick={logout}>
          Log out
        </Button>
      </nav>
    </header>
  );
}

/**
 * The root layout. It wraps each page.
 *
 * Each page except `/login` needs a login. `<RequireLogin to="/login">` sends a
 * visitor with no login to the login page, and the login page returns to the
 * first URL after the login.
 */
export default function RootLayout({ children }: LayoutProps) {
  const { pathname } = useLocation();

  return (
    <ThemeProvider>
      {pathname === "/login" ? (
        children
      ) : (
        <RequireLogin to="/login">
          <Header />
          <main className="mx-auto max-w-4xl p-4">{children}</main>
        </RequireLogin>
      )}
      <Toaster />
    </ThemeProvider>
  );
}

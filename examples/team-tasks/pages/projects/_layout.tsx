import { Link, Separator, type LayoutProps } from "@kontextmachine/rapido";

/** A nested layout. It wraps each page in `pages/projects/`, inside the root layout. */
export default function ProjectsLayout({ children }: LayoutProps) {
  return (
    <div className="flex flex-col gap-4">
      <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
        All projects
      </Link>
      <Separator />
      {children}
    </div>
  );
}

import type { RouteEntry, RouteParams } from "./types.js";

/** A route that matches a path, with the values of its dynamic segments. */
export interface RouteMatch<T extends Pick<RouteEntry, "path"> = RouteEntry> {
  route: T;
  params: RouteParams;
}

type Segment = { kind: "static"; value: string } | { kind: "param"; name: string };

interface CompiledRoute<T> {
  route: T;
  segments: Segment[];
}

function splitPath(pathname: string): string[] {
  return pathname.split("/").filter((segment) => segment !== "");
}

function compile<T extends Pick<RouteEntry, "path">>(route: T): CompiledRoute<T> {
  const segments = splitPath(route.path).map((part): Segment =>
    part.startsWith(":") ? { kind: "param", name: part.slice(1) } : { kind: "static", value: part },
  );
  return { route, segments };
}

/** A static segment comes before a dynamic segment at the same position. */
function compareSpecificity<T>(a: CompiledRoute<T>, b: CompiledRoute<T>): number {
  const length = Math.min(a.segments.length, b.segments.length);
  for (let i = 0; i < length; i++) {
    const rankA = a.segments[i]?.kind === "static" ? 0 : 1;
    const rankB = b.segments[i]?.kind === "static" ? 0 : 1;
    if (rankA !== rankB) return rankA - rankB;
  }
  return a.segments.length - b.segments.length;
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Create a function that finds the route for a path.
 *
 * A static segment wins over a dynamic segment, so `/users/new` matches before
 * `/users/:id`. The function returns `null` if no route matches.
 */
export function createMatcher<T extends Pick<RouteEntry, "path">>(
  routes: readonly T[],
): (pathname: string) => RouteMatch<T> | null {
  const compiled = routes.map(compile).sort(compareSpecificity);

  return (pathname) => {
    const parts = splitPath(pathname);
    for (const { route, segments } of compiled) {
      if (segments.length !== parts.length) continue;
      const params: Record<string, string> = {};
      const matched = segments.every((segment, i) => {
        const part = parts[i] ?? "";
        if (segment.kind === "static") return segment.value === part;
        params[segment.name] = decode(part);
        return true;
      });
      if (matched) return { route, params };
    }
    return null;
  };
}

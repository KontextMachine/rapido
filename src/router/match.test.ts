import { describe, expect, it } from "vitest";
import { createMatcher } from "./match.js";

const match = createMatcher([
  { path: "/" },
  { path: "/about" },
  { path: "/users/:id" },
  { path: "/users/new" },
  { path: "/users/:id/posts/:postId" },
]);

describe("createMatcher", () => {
  it("matches static routes", () => {
    expect(match("/")).toEqual({ route: { path: "/" }, params: {} });
    expect(match("/about")?.route.path).toBe("/about");
    expect(match("/about/")?.route.path).toBe("/about");
  });

  it("matches dynamic segments and decodes them", () => {
    expect(match("/users/42")).toEqual({ route: { path: "/users/:id" }, params: { id: "42" } });
    expect(match("/users/a%20b/posts/7")?.params).toEqual({ id: "a b", postId: "7" });
  });

  it("prefers a static segment to a dynamic segment", () => {
    expect(match("/users/new")?.route.path).toBe("/users/new");
  });

  it("returns null if no route matches", () => {
    expect(match("/missing")).toBeNull();
    expect(match("/users")).toBeNull();
    expect(match("/about/more")).toBeNull();
  });
});

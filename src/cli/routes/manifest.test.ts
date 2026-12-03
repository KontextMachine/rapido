import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createManifest, listFiles, RouteManifestError } from "./manifest.js";
import { generateRoutesModule } from "./plugin.js";

describe("createManifest", () => {
  it("maps static files to URLs", () => {
    expect(createManifest(["index.tsx", "about.tsx", "docs/index.jsx", "docs/intro.ts"]).routes).toEqual([
      { path: "/about", file: "about.tsx", layouts: [] },
      { path: "/docs", file: "docs/index.jsx", layouts: [] },
      { path: "/docs/intro", file: "docs/intro.ts", layouts: [] },
      { path: "/", file: "index.tsx", layouts: [] },
    ]);
  });

  it("maps a [name] segment to a dynamic segment", () => {
    expect(createManifest(["users/[id].tsx", "users/[id]/posts/[postId].tsx"]).routes).toEqual([
      { path: "/users/:id", file: "users/[id].tsx", layouts: [] },
      { path: "/users/:id/posts/:postId", file: "users/[id]/posts/[postId].tsx", layouts: [] },
    ]);
  });

  it("wraps each page in the layouts of its directory and of each parent directory", () => {
    const manifest = createManifest([
      "_layout.tsx",
      "index.tsx",
      "users/_layout.tsx",
      "users/index.tsx",
      "users/[id].tsx",
      "settings/profile.tsx",
    ]);
    expect(manifest.routes).toEqual([
      { path: "/", file: "index.tsx", layouts: ["_layout.tsx"] },
      { path: "/settings/profile", file: "settings/profile.tsx", layouts: ["_layout.tsx"] },
      { path: "/users/:id", file: "users/[id].tsx", layouts: ["_layout.tsx", "users/_layout.tsx"] },
      { path: "/users", file: "users/index.tsx", layouts: ["_layout.tsx", "users/_layout.tsx"] },
    ]);
  });

  it("takes the top-level 404 page as the not-found page", () => {
    const manifest = createManifest(["_layout.tsx", "404.tsx", "index.tsx"]);
    expect(manifest.notFound).toEqual({ file: "404.tsx", layouts: ["_layout.tsx"] });
    expect(manifest.routes.map((route) => route.path)).toEqual(["/"]);
    expect(createManifest(["index.tsx"]).notFound).toBeNull();
  });

  it("ignores hidden files, private directories and other file types", () => {
    const manifest = createManifest([
      "index.tsx",
      "_components/Button.tsx",
      "_helpers.ts",
      ".DS_Store",
      "styles.css",
      "types.d.ts",
    ]);
    expect(manifest.routes.map((route) => route.file)).toEqual(["index.tsx"]);
  });

  it.each([
    [["about.tsx", "about/index.tsx"]],
    [["users/[id].tsx", "users/[name].tsx"]],
    [["page.tsx", "page.jsx"]],
    [["users/[id.tsx"]],
    [["_layout.tsx", "_layout.jsx"]],
  ])("rejects %j", (files) => {
    expect(() => createManifest(files)).toThrow(RouteManifestError);
  });
});

describe("listFiles", () => {
  it("lists the files below a directory with / as the separator", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "rapido-pages-"));
    try {
      await mkdir(path.join(dir, "users"));
      await writeFile(path.join(dir, "index.tsx"), "");
      await writeFile(path.join(dir, "users", "[id].tsx"), "");
      expect((await listFiles(dir)).sort()).toEqual(["index.tsx", "users/[id].tsx"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("returns no files for a missing directory", async () => {
    expect(await listFiles(path.join(tmpdir(), "rapido-no-such-directory"))).toEqual([]);
  });
});

describe("generateRoutesModule", () => {
  it("makes one lazy component for each file", () => {
    const code = generateRoutesModule(createManifest(["_layout.tsx", "index.tsx", "about.tsx", "404.tsx"]), "/app/pages");
    expect(code.match(/lazy\(/g)).toHaveLength(4);
    expect(code).toContain('import("/app/pages/_layout.tsx")');
    expect(code).toContain('{ path: "/", component: ');
    expect(code).toMatch(/export const notFound = \{ component: C\d, layouts: \[C\d\] \};/);
  });
});

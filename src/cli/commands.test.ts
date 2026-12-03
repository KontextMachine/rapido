import { existsSync } from "node:fs";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { runBuild } from "./commands.js";
import { createViteConfig } from "./config.js";

const fixture = fileURLToPath(new URL("./__fixtures__/basic", import.meta.url));
const routesFixture = fileURLToPath(new URL("./__fixtures__/routes", import.meta.url));
const shadcnFixture = fileURLToPath(new URL("./__fixtures__/shadcn", import.meta.url));
const scenariosFixture = fileURLToPath(new URL("./__fixtures__/scenarios", import.meta.url));

/** Read all the files in `<outDir>/assets` that end with `extension`. */
async function readAssets(outDir: string, extension: string): Promise<string> {
  const names = (await readdir(path.join(outDir, "assets"))).filter((name) =>
    name.endsWith(extension),
  );
  const files = await Promise.all(names.map((name) => readFile(path.join(outDir, "assets", name), "utf8")));
  return files.join("\n");
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
};

/**
 * Start a plain static file server on a free port. It sends the files of `dir` under
 * the URL path `mount`. Like GitHub Pages, it sends `404.html` with the status 404 for
 * a missing file, if the directory has one. It has no rewrite rule.
 */
async function serveStatic(dir: string, mount = "/"): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
    const send = async (file: string, status: number) => {
      const body = await readFile(file);
      res.writeHead(status, {
        "Content-Type": CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
      });
      res.end(body);
    };
    const fallback = async () => {
      try {
        await send(path.join(dir, "404.html"), 404);
      } catch {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not found");
      }
    };
    if (!pathname.startsWith(mount)) {
      void fallback();
      return;
    }
    let relative = pathname.slice(mount.length);
    if (relative === "" || relative.endsWith("/")) relative += "index.html";
    const file = path.join(dir, relative);
    if (!file.startsWith(dir)) {
      void fallback();
      return;
    }
    send(file, 200).catch(fallback);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${String(port)}` };
}

/** Return the `src` of each module script in an HTML page. */
function scriptSources(html: string): string[] {
  return [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"/g)].map((match) => match[1] ?? "");
}

describe("runBuild", () => {
  let outDir: string | undefined;

  let server: Server | undefined;

  afterEach(async () => {
    if (server !== undefined) {
      const open = server;
      await new Promise((resolve) => open.close(resolve));
      server = undefined;
    }
    if (outDir !== undefined) await rm(outDir, { recursive: true, force: true });
  });

  it("writes index.html and the JS assets of the fixture", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: fixture, outDir, silent: true });

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    const assets = await readdir(path.join(outDir, "assets"));
    const scripts = assets.filter((name) => name.endsWith(".js"));

    expect(scripts.length).toBeGreaterThan(0);
    for (const script of scripts) expect(html).toContain(`/assets/${script}`);

    const code = await Promise.all(
      scripts.map((name) => readFile(path.join(outDir ?? "", "assets", name), "utf8")),
    );
    expect(code.join("\n")).toContain("Hello from the Rapido basic fixture");

    // The entry of the fixture imports `@kontextmachine/rapido/styles.css`.
    const css = await readAssets(outDir, ".css");
    expect(css).toContain("--primary:");
    expect(html).toMatch(/\/assets\/[^"]+\.css/);
  }, 60_000);

  it("writes a default index.html and each page of an app with no index.html", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: routesFixture, outDir, silent: true });

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    expect(html).toContain('<div id="root"></div>');
    const assets = await readdir(path.join(outDir, "assets"));
    const scripts = assets.filter((name) => name.endsWith(".js"));
    // Each page is a lazy import, so the build splits it into its own chunk.
    expect(scripts.length).toBeGreaterThan(4);

    const code = await Promise.all(
      scripts.map((name) => readFile(path.join(outDir ?? "", "assets", name), "utf8")),
    );
    const all = code.join("\n");
    for (const text of [
      "Rapido routes fixture: home page",
      "Rapido routes fixture: about page",
      "Rapido routes fixture: user",
      "Rapido routes fixture: no page here",
      "/users/:id",
    ]) {
      expect(all.includes(text), text).toBe(true);
    }
    // The fixture has no scenarios/ directory, so the entry does not load the scenarios.
    expect(all).not.toContain("must export a scenario");
  }, 60_000);

  it("writes the Tailwind CSS and the theme of an app that uses a shadcn/ui component", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: shadcnFixture, outDir, silent: true });

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    expect(html).toMatch(/\/assets\/[^"]+\.css/);
    const css = await readAssets(outDir, ".css");

    // The theme variables of shadcn/ui, in the light mode and the dark mode.
    expect(css).toMatch(/:root\s*\{[^}]*--primary:/);
    expect(css).toMatch(/\.dark\s*\{[^}]*--primary:/);
    // Classes that only the Rapido Button holds. Tailwind found them in the package.
    expect(css).toContain(".bg-primary");
    expect(css).toContain(".bg-destructive");
    expect(css).toContain(".shadow-xs");
    // A class that only the page of the fixture holds. Tailwind scans the prototype too.
    expect(css).toContain(".tracking-widest");
  }, 60_000);

  it("puts the scenarios of an app with a scenarios/ directory into the default entry", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: scenariosFixture, outDir, silent: true });

    const all = await readAssets(outDir, ".js");
    expect(all).toContain("Rapido scenarios fixture: pinned task");
    expect(all).toContain("must export a scenario");
    expect(all).not.toContain("Rapido scenarios fixture: ignored file");
  }, 60_000);

  it("writes a hash-mode bundle that runs from any directory of a static server", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: routesFixture, outDir, silent: true });
    // The default router is hash, so a deep link needs no 404 page.
    expect(existsSync(path.join(outDir, "404.html"))).toBe(false);

    const started = await serveStatic(outDir, "/some/dir/");
    server = started.server;
    const page = `${started.url}/some/dir/`;

    const response = await fetch(page);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<div id="root"></div>');
    const sources = scriptSources(html);
    expect(sources.length).toBe(1);
    // The asset URL is relative, so it works under any directory.
    expect(sources[0]).toMatch(/^\.\/assets\//);

    const script = await fetch(new URL(sources[0] ?? "", page));
    expect(script.status).toBe(200);
    expect(script.headers.get("content-type")).toBe("text/javascript");
    // The entry selects the hash history, and it listens to `hashchange`.
    expect(await script.text()).toContain("hashchange");
  }, 60_000);

  it("writes a 404.html that opens a deep link in the browser mode with a base path", async () => {
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    await runBuild({ root: routesFixture, outDir, router: "browser", base: "/my-proto", silent: true });

    const index = await readFile(path.join(outDir, "index.html"), "utf8");
    expect(await readFile(path.join(outDir, "404.html"), "utf8")).toBe(index);

    const started = await serveStatic(outDir, "/my-proto/");
    server = started.server;

    // The server has no file for the deep link, so it sends 404.html. That page starts the app.
    const deepLink = `${started.url}/my-proto/users/42`;
    const response = await fetch(deepLink);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe(index);

    const sources = scriptSources(index);
    expect(sources.length).toBe(1);
    expect(sources[0]).toMatch(/^\/my-proto\/assets\//);
    const script = await fetch(new URL(sources[0] ?? "", deepLink));
    expect(script.status).toBe(200);
    const code = await script.text();
    expect(code).toContain("popstate");
    // The entry gives the base to the browser history. The minifier can change the quotes.
    expect(code).toMatch(/[`"']\/my-proto\/[`"']/);
  }, 60_000);

  it("writes 404.html next to index.html for a relative outDir", async () => {
    // Copy the fixture, so that the build output stays out of the repository.
    outDir = await mkdtemp(path.join(tmpdir(), "rapido-build-"));
    const root = path.join(outDir, "proto");
    await cp(routesFixture, root, { recursive: true });
    // The process directory is not the root, so a path from the process directory is wrong.
    expect(process.cwd()).not.toBe(root);

    await runBuild({ root, outDir: "out", router: "browser", silent: true });

    const index = await readFile(path.join(root, "out", "index.html"), "utf8");
    expect(await readFile(path.join(root, "out", "404.html"), "utf8")).toBe(index);
  }, 60_000);
});

describe("createViteConfig", () => {
  it("keeps exactly one / at the end of the base", () => {
    const base = (value: string) =>
      createViteConfig({ root: routesFixture, mode: "production", router: "browser", base: value }).base;
    expect(base("/my-proto//")).toBe("/my-proto/");
    expect(base("/my-proto/")).toBe("/my-proto/");
    expect(base("/my-proto")).toBe("/my-proto/");
    expect(base("/")).toBe("/");
  });
});

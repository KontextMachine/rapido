---
title: Routes
sources:
  - src/router/
  - src/cli/routes/manifest.ts
  - src/cli/routes/plugin.ts
  - client.d.ts
---

# Routes

```mermaid
flowchart LR
  files["Page files"] --> manifest["Route manifest"]
  manifest --> table["Route table"]
  table --> router["Router"]
  history["History: hash or browser"] --> router
  router --> match["Route match"]
  match --> view["Layouts around the page"]
  match --> params["Route parameters"]
```

## Abstract

The routes feature maps each page file to a URL. The router then shows the page of
the current URL inside its layouts.

## Introduction

A prototype has many pages, and a developer wants to add a page with no extra setup.
So the file system is the route config. The rules follow a well-known convention:
one file is one route, a name in square brackets is a dynamic segment, and a layout
file wraps the pages in its directory.

## Related Work

- [Rapido](../README.md): the parent paper.
- [Command line](../command-line/README.md): the route plugin is part of the command line.
- [Scenarios](../scenarios/README.md): the login guard of the personas uses the router to send a visitor to the login page.

## Description

The route manifest reads the page directory and applies these rules:

```
(page directory)
├── index        →  /
├── about        →  /about
├── _layout      →  wraps each page below
├── 404          →  the page for an unknown URL
└── projects/
    ├── _layout  →  wraps each page in projects, inside the outer layout
    └── [id]     →  /projects/:id
```

The manifest ignores each other file or directory with a name that starts with an
underscore or a dot. If two files map to one URL, the manifest stops with an error.

The route plugin turns the manifest into the route table. Each page and each layout
loads on demand. Two routes that share a layout share one layout component, so the
layout stays on the screen after a navigation.

The router reads the location from a history. The history keeps the location in the
URL fragment or in the URL path. The command line selects the history from the
router mode and the base path. A custom entry gets the same history from a virtual
module.

```mermaid
sequenceDiagram
  participant User
  participant Link
  participant History
  participant Router
  User->>Link: click
  Link->>History: push the new location
  History->>Router: notify
  Router->>Router: match the route
  Router-->>User: show the layouts and the page
```

The router keeps the old page on the screen until the new page is ready. A link with
a modifier key, or a link to a different site, keeps the normal browser behavior.

A page reads the route parameters, the location and a navigate function from the
router. The router gives these values only to a component inside it.

## Conclusion

The routes feature turns a directory of files into an app with many pages. Read the
scenario paper next, because the login guard works with the router.

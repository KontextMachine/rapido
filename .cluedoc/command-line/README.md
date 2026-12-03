---
title: Command line
sources:
  - src/cli/index.ts
  - src/cli/args.ts
  - src/cli/commands.ts
  - src/cli/config.ts
  - src/cli/create.ts
  - src/cli/package-info.ts
  - src/cli/routes/plugin.ts
  - src/cli/scenarios/plugin.ts
  - templates/default/
---

# Command line

```mermaid
flowchart TD
  args["Arguments"] --> parse["Argument parser"]
  parse -->|dev| devcmd["Dev command"]
  parse -->|build| buildcmd["Build command"]
  parse -->|create| create["Create command"]
  devcmd --> config["Build tool config"]
  buildcmd --> config
  config --> plugins["Route plugin and scenario plugin"]
  buildcmd --> out["Static bundle"]
  devcmd --> server["Dev server"]
  create --> template["Copy of the starter template"]
```

## Abstract

The command line is the only tool that a developer runs. It starts a dev server,
writes a static build, or creates a new prototype from the starter template.

## Introduction

A prototype must not need its own build tool settings. So the command line owns the
complete build tool config. The developer gives only the prototype directory and a
few options. The same config serves the dev server and the static build.

## Related Work

- [Rapido](../README.md): the parent paper, with the overview of the package.
- [Routes](../routes/README.md): the route plugin of the command line makes the route table.
- [Scenarios](../scenarios/README.md): the scenario plugin of the command line makes the list of scenarios.
- [UI system](../ui-system/README.md): the build adds the style sheet of the components.

## Description

The command line has three commands.

| Command | Result |
| --- | --- |
| dev | A dev server with a hot reload. |
| build | A static bundle in an output directory. |
| create | A new prototype directory, copied from the starter template. |

The argument parser checks each option before a command starts. If an option is not
valid, the command line shows the error and the usage text. Then it stops with an
error code.

The config has these parts:

- the React plugin and the Tailwind plugin;
- the route plugin, which makes the route table, the history and the default entry;
- the scenario plugin, which makes the list of scenarios;
- the aliases that send React and the package name to the copy inside the package.

The aliases make sure that the prototype and the package use one copy of React and
one copy of the router. Thus a prototype needs no dependency other than Rapido.

The config reads the package name, `@kontextmachine/rapido`, from the package
manifest. Only that exact name and its style sheet get an alias. The bare name
`rapido` gets no alias, because it is a different package on npm.

In the dev server, each plugin watches its directory: `pages/` or `scenarios/`. If a
file appears or disappears there, the plugin makes its module again. Then the dev
server reloads the page. A change to an existing file needs no plugin, because the
dev server tracks each imported file.

The router mode and the base path decide how the app reads the URL.

| Mode | Location | Default for |
| --- | --- | --- |
| hash | The URL fragment. The app runs from any directory. | build |
| browser | The URL path. A deep link needs a fallback page. | dev |

In the browser mode, the build also writes a fallback page. The fallback page is a
copy of the main page, so a static host can start the app for any path.

The build always runs with the production environment value. If a shell or a test
runner sets a different value, the build still gives the production version of
React.

The create command refuses a target directory that holds a file. It copies the
starter template, gives the ignore file its real name, and writes the package name
of the app. It reads the name and the version of Rapido from the package manifest,
and it writes them as the dependency. It does not install the dependencies.

The create command then prints the next steps. If the package manifest marks Rapido
as private, npm does not have the package. The command then adds a note: install
Rapido from the clone that runs the command. A released Rapido is not private, so the
note does not show.

## Conclusion

The command line hides the build tool from the developer. Read the route paper and
the scenario paper next, because the two plugins of the command line feed them.

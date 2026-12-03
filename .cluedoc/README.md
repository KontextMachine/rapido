---
title: Rapido
sources:
  - src/index.ts
  - src/cli/
  - src/router/
  - src/ui/
  - src/data/
  - src/scenarios/
  - templates/default/
  - examples/team-tasks/
  - client.d.ts
---

# Rapido

```mermaid
flowchart LR
  dev["Developer"] -->|writes pages, models, scenarios| proto["Prototype directory"]
  proto --> cli["Command line"]
  cli -->|dev server or static build| bundle["App in the browser"]
  subgraph bundle_parts["Inside the app"]
    routes["Routes"] --> ui["UI system"]
    routes --> data["Fake data"]
    scenarios["Scenarios"] --> data
    scenarios --> login["Fake login"]
  end
  bundle --> bundle_parts
```

## Abstract

Rapido is one package for web-app prototypes that never go to production. A
prototype has pages, a UI system, fake data and presets of that data. The whole app
runs in the browser, and no server process runs.

## Introduction

A team often needs a prototype that looks and acts like a real app. A real backend
takes time, and a static mockup cannot show a flow. Rapido gives a prototype a fake
backend, fake users and named presets of the data. The developer writes only pages,
models and scenarios. Rapido supplies the build tool settings, the router, the
components and the data layer.

Rapido is not for production. The backend, the login and the data are fake, and the
browser of each visitor keeps the data.

## Related Work

- [Command line](./command-line/README.md): the commands that start, build and create a prototype.
- [Routes](./routes/README.md): the map from page files to URLs.
- [UI system](./ui-system/README.md): the components, the styles and the theme.
- [Fake data](./fake-data/README.md): the models, the data generator, the fake backend and the data hooks.
- [Scenarios](./scenarios/README.md): the presets of data, the personas and the scenario toolbar.

## Description

The package has two halves. The first half runs in Node, and the second half runs in
the browser.

```
 Node (build time)                     Browser (run time)
 ┌──────────────────────┐              ┌──────────────────────────────┐
 │ Command line         │   bundle     │ Default entry                │
 │  - dev server        │ ───────────► │  ├─ Scenario provider        │
 │  - static build      │              │  │   ├─ fake backend         │
 │  - create            │              │  │   └─ login state          │
 │ Route plugin         │              │  ├─ Router                   │
 │ Scenario plugin      │              │  │   └─ layouts and pages    │
 └──────────────────────┘              │  └─ Scenario toolbar         │
                                       └──────────────────────────────┘
```

The command line reads the prototype directory. Its plugins turn the page files into
a route table and the scenario files into a list of scenarios. The default entry
then puts the scenario provider around the router, and adds the scenario toolbar.

In the browser, a page reads and writes records through the data hooks. The hooks
talk to the fake backend of the active scenario. The fake backend saves the records
in the local storage of the browser.

A prototype imports everything from one package name, `@kontextmachine/rapido`. The
build maps that name to the runtime of the package, so the prototype needs no other
dependency. The command of the package keeps the short name `rapido`.

The repository also holds a starter template and an example app. The create command
copies the template. The example app uses each feature, and a test builds it.

## Conclusion

Rapido joins five capabilities into one package: the command line, the routes, the
UI system, the fake data and the scenarios. Start with the command line to see how a
prototype becomes an app. Then read the fake data and the scenarios to see how the
app gets its data.

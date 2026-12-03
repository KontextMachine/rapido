---
title: Scenarios
sources:
  - src/scenarios/scenario.ts
  - src/scenarios/ScenarioProvider.tsx
  - src/scenarios/ScenarioToolbar.tsx
  - src/scenarios/url.ts
  - src/scenarios/auth-store.ts
  - src/scenarios/auth.tsx
  - src/scenarios/LoginScreen.tsx
  - src/scenarios/flow.ts
  - src/cli/scenarios/plugin.ts
---

# Scenarios

```mermaid
flowchart TD
  files["Scenario files"] --> list["List of scenarios"]
  url["URL parameter"] --> choose["Choice of the active scenario"]
  list --> choose
  toolbar["Scenario toolbar"] -->|select or reset| provider["Scenario provider"]
  choose --> provider
  provider --> backend["Fake backend of the scenario"]
  provider --> auth["Login state of the scenario"]
  auth --> guard["Login guard and login screen"]
  provider --> flow["Flow runner of the scenario"]
  flow -->|actions and checks| backend
  flow -->|open a path| router["Router history"]
  toolbar -->|next, back or restart| flow
```

## Abstract

A scenario is a named preset of the data and the login state. A prototype can have
many scenarios, for example a busy team and an empty team. A person who looks at the
prototype can change the scenario with no reload.

## Introduction

A prototype must show more than one state: a full list, an empty list, an admin and
a guest. Without scenarios, the author must change the data by hand for each demo.
With scenarios, each state has a name, and a URL can open it.

## Related Work

- [Rapido](../README.md): the parent paper.
- [Fake data](../fake-data/README.md): a scenario generates its records with the data generator and keeps them in a fake backend.
- [Routes](../routes/README.md): the login guard sends a visitor to the login page through the router.
- [UI system](../ui-system/README.md): the login screen and the scenario toolbar use its components.
- [Command line](../command-line/README.md): the scenario plugin finds the scenario files.

## Description

A scenario holds these settings:

- the models, the counts and the seed of the data generator;
- the fixed records, for example a user with a known key;
- the personas, which are the fake users that can log in;
- the persona that is logged in at the start, or no persona;
- an optional flag that makes it the default scenario;
- an optional flow, which is a guided list of steps.

The scenario plugin finds each scenario file. It ignores a file with a name that
starts with an underscore, so such a file can hold shared parts. If the prototype has
a scenario file, the default entry puts the scenario provider around the app.

The scenario provider selects the active scenario in this order:

1. the scenario that the URL parameter names;
2. the scenario with the default flag;
3. the first scenario.

```mermaid
stateDiagram-v2
  [*] --> Active: start
  Active --> Active: write data
  Active --> Other: select a different scenario
  Other --> Active: select it again, with its saved data
  Active --> Fresh: reset
  Fresh --> Active
```

Each scenario has its own fake backend and its own login state. Both save their
values under a key with the name of the scenario. Thus a change of scenario keeps
the changes in each scenario. A reset restores the records and the login of the
active scenario. If a scenario file changes, its data fingerprint changes, and the
backend loads the new records.

The login state lists the personas of the active scenario. The login guard shows the
page only to a visitor with a login. Otherwise, it shows the login screen, or it
sends the visitor to a login page with a return address. The login screen accepts
any password and stores no password. The current-user hook gives the persona and its
user record from the fake backend.

The scenario toolbar floats in a corner of the app. It lists the scenarios, changes
the active scenario, and resets the data. A build option hides the toolbar for a
demo, but the URL parameter still works.

### Flows

A flow guides a person through a demo or a user test. Each step has a title and
instructions. A step can also open a path, run an action when the flow reaches it,
and hold a check. When the check returns true, the flow moves to the next step.

```mermaid
stateDiagram-v2
  [*] --> Step1: start, open the path, run the action
  Step1 --> Step2: Next, or the check returns true
  Step2 --> Step1: Back, open the path again, keep the data
  Step2 --> Finished: Next, or the check returns true
  Finished --> Step2: Back
  Finished --> Step1: Restart, reset the data
```

The scenario provider makes one flow runner for each active scenario. The runner
runs the check again after each change to the data, to the login and to the location.
An epoch number guards the checks. A check that ends after a step change has no
effect. The runner saves the step before the action runs. So a second start, for
example in the React strict mode, does not run the action again.

Back does not run the action again, so the data stays. On a step that the flow
reaches by Back, the check must return false one time before a true result moves
the flow on. Restart resets the scenario and goes to the first step.

The runner saves the step of each scenario under its own key, so the step survives a
reload. The default entry gives the router history to the scenario provider. Thus a
step can open a path in the browser mode and in the hash mode. The toolbar shows the
current step, and a hook gives the same state to a custom flow UI.

## Conclusion

Scenarios turn one prototype into many prepared demos. Read the fake data paper for
the details of the records that a scenario generates.

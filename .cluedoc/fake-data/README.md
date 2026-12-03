---
title: Fake data
sources:
  - src/data/fields.ts
  - src/data/model.ts
  - src/data/generate/
  - src/data/store/
  - src/data/hooks/
---

# Fake data

```mermaid
flowchart LR
  models["Models and fields"] --> gen["Data generator"]
  gen -->|initial records| backend["Fake backend"]
  backend <-->|save and load| storage["Local storage"]
  hooks["Data hooks"] -->|read and write| backend
  backend -->|change notice| hooks
  page["Page"] --> hooks
```

## Abstract

The fake data feature gives a prototype a data layer with no server. The developer
declares models. Rapido generates records, keeps them in a fake backend in the
browser, and gives pages hooks to read and write them.

## Introduction

A prototype must show realistic data, load states and errors. A real backend gives
these, but it takes time to build. The fake backend acts like a remote service: each
call returns later, a call can fail, and a change stays after a reload.

## Related Work

- [Rapido](../README.md): the parent paper.
- [Scenarios](../scenarios/README.md): a scenario selects the counts, the seed and the fixed records, and makes one fake backend for each scenario.

## Description

A model has a name and a set of fields. Each field has a kind, and it can be
optional, nullable or have a default value. Two kinds of field make a relation:

```mermaid
erDiagram
  USER ||--o{ TASK : "has many"
  PROJECT ||--o{ TASK : "has many"
  TASK {
    string id
    string title
    boolean done
    string projectId "belongs to a project"
    string assigneeId "belongs to a user"
  }
```

A "belongs to" field stores the key of a record of the other model. A "has many"
relation is virtual, and the other model stores the key. The type system derives the
record type and the input type of each model from the fields.

The data generator makes records for a set of models. It is deterministic: the same
seed, counts and reference date give the same records. The generator reads the name
of a field to choose a value, for example an email address for an email field. A
field can also have a custom generator. A fixed record can replace a generated
record or add a new record.

The fake backend keeps the records of each model in memory. It has these behaviors:

- Each call waits for a latency. The default is a random time from 100 to 300 ms.
- A call can fail at random with a simulated error, if an error rate is set.
- The backend checks each input against the fields of the model.
- The backend saves the records in the local storage of the browser. A fingerprint
  of the initial data tells the backend when the saved records are old.
- A reset restores the initial records.

The data hooks connect React components to the backend:

| Hook | Result |
| --- | --- |
| Query hook | A list of records, with a filter, a sort order and a page. |
| Record hook | One record by its key. |
| Mutation hook | Functions that create, update and delete records. |

Each hook reads again after a change to its model. A failed write sets an error
value and does not throw, so an event handler needs no error trap.

## Conclusion

The fake data feature lets a prototype act like an app with a real backend. Read the
scenario paper next to see how named presets of this data work.

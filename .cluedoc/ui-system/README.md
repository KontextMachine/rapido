---
title: UI system
sources:
  - src/ui/
  - src/ui/SHADCN.md
  - src/ui/styles.css
  - src/ui/theme/
  - src/ui/components/
---

# UI system

```mermaid
flowchart TD
  sheet["Style sheet: Tailwind and the theme variables"] --> comps["Components"]
  theme["Theme provider: light or dark"] -->|dark class on the root element| sheet
  comps --> page["Pages of the prototype"]
  helpers["Toast, form and class helpers"] --> page
```

## Abstract

The UI system gives a prototype a set of ready components and one style sheet. A
prototype gets a consistent look with no design work.

## Introduction

A prototype must look like a real product, but its author must not spend time on
styles. Rapido includes a copy of a popular component collection and its neutral
theme. The prototype installs only Rapido, so the package also passes on the helper
functions that some components need.

## Related Work

- [Rapido](../README.md): the parent paper.
- [Command line](../command-line/README.md): the build adds the style sheet and the Tailwind plugin.
- [Scenarios](../scenarios/README.md): the login screen and the scenario toolbar use these components.

## Description

The UI system has three parts:

| Part | Responsibility |
| --- | --- |
| Components | Buttons, cards, dialogs, forms, tables, a sidebar and other controls. |
| Style sheet | Tailwind CSS, the animation classes and the theme variables. |
| Theme provider | The mode switch between light and dark. |

The components are a copy of the upstream source. A separate note in the repository
states the upstream version and each local change. One local change connects the
toast component to the theme provider of Rapido.

The style sheet tells Tailwind to scan the components and the scenario screens. The
reason is that these files are inside the installed package, outside the prototype
directory. Tailwind also scans the prototype, so a page can use any Tailwind class.

```
 light mode                       dark mode
 ┌──────────────────────┐         ┌──────────────────────┐
 │ root element         │ toggle  │ root element + dark  │
 │ light variables      │ ──────► │ dark variables       │
 └──────────────────────┘         └──────────────────────┘
```

The theme provider puts the dark class on the root element of the document. Thus a
dialog or a toast in a portal also gets the correct mode. The components work
without the provider. The provider only adds the mode switch.

## Conclusion

The UI system makes each prototype look the same and look finished. Read the
scenario paper to see two screens that Rapido builds from these components.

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
  theme["Theme provider: theme and mode"] -->|classes on the root element| sheet
  comps --> page["Pages of the prototype"]
  helpers["Toast, form and class helpers"] --> page
```

## Abstract

The UI system gives a prototype a set of ready components and one style sheet. A
prototype gets a consistent look with no design work. By default, that look is a
hand-drawn sketch.

## Introduction

A prototype must look like a real product, but its author must not spend time on
styles. Rapido includes a copy of a popular component collection and its neutral
theme. The prototype installs only Rapido, so the package also passes on the helper
functions that some components need.

A prototype that looks finished makes people judge the visual design, not the flow.
Thus the default theme is a sketch theme. A prototype can select the neutral theme
when it needs a finished look.

## Related Work

- [Rapido](../README.md): the parent paper.
- [Command line](../command-line/README.md): the build adds the style sheet and the Tailwind plugin.
- [Scenarios](../scenarios/README.md): the login screen and the scenario toolbar use these components.

## Description

The UI system has three parts:

| Part | Responsibility |
| --- | --- |
| Components | Buttons, cards, dialogs, forms, tables, a sidebar and other controls. |
| Style sheet | Tailwind CSS, the animation classes, a handwriting font and the variables of the two themes. |
| Theme provider | The theme selection and the mode switch between light and dark. |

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

The style sheet has two themes, and each theme has a light mode and a dark mode:

| Theme | Look | How to select it |
| --- | --- | --- |
| Sketch | A handwriting font, 2px ink lines, uneven corners, dotted paper, grayscale only, no shadows | The default. It needs no class. |
| Neutral | The upstream neutral theme, with a system font, soft borders and shadows | The neutral class on the root element |

```
 root element classes          theme      mode
 ─────────────────────         ─────────  ─────
 (none)                    ──► sketch     light
 dark                      ──► sketch     dark
 neutral                   ──► neutral    light
 neutral + dark            ──► neutral    dark
```

The sketch theme gives the boxes of one group three different sets of corners.
Thus two boxes side by side do not have the same shape. The package includes the
handwriting font, so a prototype also works offline.

The sketch theme removes the shadows of the components. The focus rings stay,
because the rings use a different style value from the shadows.

The theme provider puts the dark class on the root element of the document. For the
neutral theme, it also puts the neutral class there. Thus a dialog or a toast in a
portal also gets the correct theme and mode. The components work without the
provider. Then they use the sketch theme in the light mode. A prototype without the
provider can add the neutral class to the root element itself.

## Conclusion

The UI system makes each prototype look the same. By default, it looks like a
hand-drawn sketch, and one setting gives it a finished look. Read the
scenario paper to see two screens that Rapido builds from these components.

# The shadcn/ui source in Rapido

The files in `components/` and `hooks/` are copies of shadcn/ui source. Rapido ships
them inside the package, so a prototype installs only `@kontextmachine/rapido`.

## Source

| Item | Value |
| --- | --- |
| Registry | `https://ui.shadcn.com/r/styles/new-york-v4/<name>.json` |
| Style | `new-york-v4` |
| Theme | `theme-neutral` (the CSS variables in `styles.css`) |
| shadcn CLI version on the copy date | `4.23.1` |
| Copy date | 2026-12-01 |

The copied items are `avatar`, `badge`, `button`, `card`, `checkbox`, `dialog`,
`form`, `input`, `label`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`,
`sonner`, `switch`, `table`, `textarea`, `tooltip` and `use-mobile`.

## Rapido changes to the copy

- Each import of `@/registry/new-york-v4/...` is a relative import with a `.js`
  extension.
- `cn` comes from `lib/utils.ts`, with `clsx` and `tailwind-merge`. The registry
  now imports `cn` from the `cn` package.
- The `"use client"` lines are removed. Vite does not use them, and the build warns
  about them.
- `sonner.tsx` reads the mode from the Rapido `ThemeProvider`, not from
  `next-themes`.
- `form.tsx` uses `null` as the default of the field context. The upstream check for
  a missing `<FormField>` never fails.
- A few lines change to pass the strict ESLint rules of this repository. Each change
  keeps the behaviour.
- `styles.css` sets the `theme-neutral` variables on the `.theme-neutral` class, not
  on `:root`. The Rapido sketch theme uses `:root`. The radius and font tokens read
  `--theme-*` variables, so each theme sets its own values.
- `styles.css` does not import `shadcn/tailwind.css`. The copied components do not
  use its custom variants.

## Update the copy

1. Fetch each item from the registry URL above.
2. Compare it with the file in `components/`.
3. Apply the upstream change, and keep the Rapido changes above.
4. Change the table above.

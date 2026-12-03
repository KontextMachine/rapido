# Rapido prototype

This prototype uses [Rapido](https://github.com/KontextMachine/rapido). It has no real
backend. Rapido generates fake data in the browser.

## Start

Install the dependencies:

    npm install

Start the dev server:

    npm run dev

Write a static build to `dist/`:

    npm run build

## Files

| File | Holds |
| --- | --- |
| `pages/` | The pages. Each file is one route. `pages/index.tsx` is the home page. |
| `models.ts` | The models of the fake data. |
| `scenarios/` | The scenarios. Each file is one preset of the data. |

The scenario toolbar shows in the app. Use it to change the scenario. The URL
parameter `?scenario=<name>` also selects a scenario.

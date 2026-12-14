# Rapido

Rapido is one npm package for web-app prototypes. A prototype made with Rapido has
pages, a UI system, fake data and presets of that data. The stack is React 19, Vite
and shadcn/ui.

A prototype builds to one static bundle. The fake backend runs in the browser, so no
server process runs. You can put the bundle on any static host.

## What Rapido is not

Rapido is not a framework for production apps. Do not put a Rapido app into
production.

- The backend is fake. It keeps the data in the browser of each visitor.
- The login is fake. It accepts any password, and it stores no password.
- The data is fake. A seeded generator makes it.

Use Rapido to show an idea, to test a flow with users, or to agree on a design. Then
write the real app with a real backend.

## Quick start

The npm name of Rapido is `@kontextmachine/rapido`. The command is `rapido`.

You need [Node.js](https://nodejs.org/) 20 or later.

1. Create a new prototype. npx runs the one command of the package, `rapido`:

       npx @kontextmachine/rapido create my-app

2. Install the dependencies:

       cd my-app
       npm install

3. Start the dev server, and open the URL that the command prints:

       npm run dev

   The dev server reloads the app when you add, change or remove a file.

4. Write a static build to `dist/`. Any static file server can serve it:

       npm run build

Do not install the npm package `rapido`. It is a different package.

### Use Rapido from a clone

Use a clone if you change Rapido itself. You also need git and
[pnpm](https://pnpm.io/). If you do not have pnpm, run `corepack enable`.

1. Clone the repository, and build Rapido:

       git clone https://github.com/KontextMachine/rapido.git
       cd rapido
       pnpm install
       pnpm build

2. Create a new prototype next to the clone:

       node dist/cli/index.js create ../my-app

3. Install Rapido from the clone into the new prototype:

       cd ../my-app
       npm install ../rapido

   npm reads the name `@kontextmachine/rapido` from the `package.json` of the clone.

4. Start the dev server with `npm run dev`, or write a build with `npm run build`.

## The example app

`examples/team-tasks/` is a small prototype that uses each feature: routes, UI,
models, hooks, scenarios and personas. The package does not include it.

Start the dev server on it from the root of the clone:

    node dist/cli/index.js dev --root examples/team-tasks

Or build it, and serve the build:

    node dist/cli/index.js build --root examples/team-tasks --out-dir /tmp/team-tasks
    node_modules/.bin/vite preview --outDir /tmp/team-tasks

The login page lists two personas. Ada is an admin, and Ben is a member. Use the
scenario toolbar in the corner to change to the `empty` scenario.

## The files of a prototype

A prototype is a directory with these files. Rapido owns the Vite config, so a
prototype has no `vite.config` file.

| File | Holds |
| --- | --- |
| `pages/` | The pages. Each file is one route. |
| `models.ts` | The models of the fake data. Any file name works. |
| `scenarios/` | The scenarios. Each file is one preset of the data. |
| `index.html` | Optional. A custom entry. See [Custom entry](#custom-entry). |

## CLI

    rapido dev [options]
    rapido build [options]
    rapido create <dir>

| Command | Does |
| --- | --- |
| `rapido dev` | Starts the Vite dev server for the prototype. |
| `rapido build` | Writes a static build of the prototype. |
| `rapido create <dir>` | Copies the starter template to `<dir>`. The directory must be new or empty. |

| Option | Command | Value |
| --- | --- | --- |
| `--root <dir>` | `dev`, `build` | The prototype directory. The default is the current directory. |
| `--port <number>` | `dev` | The port of the dev server. |
| `--out-dir <dir>` | `build` | The build output directory. The default is `<root>/dist`. |
| `--router <mode>` | `dev`, `build` | `hash` or `browser`. The default is `hash` for `build` and `browser` for `dev`. |
| `--base <path>` | `dev`, `build` | The URL path where the app starts, for example `/my-proto/`. It must start with `/`. |
| `--no-toolbar` | `dev`, `build` | Hides the scenario toolbar, for example for a demo. `?scenario=<name>` still works. |
| `-h`, `--help` | all | Shows the help. |
| `-v`, `--version` | all | Shows the version. |

The default build uses the `hash` router and the base `./`. The app then runs from
any directory of any static host, for example `index.html#/projects/42`.

The `browser` router keeps the location in the URL path, for example `/projects/42`.
A static host then needs a fallback page for a deep link. So `rapido build --router
browser` also writes `404.html`, a copy of `index.html`. GitHub Pages and many other
hosts send that page for an unknown path.

## Routes

Each file in `pages/` is one route. The file names follow the Next.js pages
directory.

| File | Route |
| --- | --- |
| `pages/index.tsx` | `/` |
| `pages/about.tsx` | `/about` |
| `pages/projects/[id].tsx` | `/projects/:id` |
| `pages/_layout.tsx` | A layout. It wraps each page in its directory and below. |
| `pages/projects/_layout.tsx` | A nested layout, inside the layout above. |
| `pages/404.tsx` | The page for a URL that matches no route. |

The router ignores each other file or directory with a name that starts with `_` or
`.`. Use such a file for a shared component, for example `pages/_components/`.

A layout gets the page in `children`:

```tsx
import { Link, type LayoutProps } from "@kontextmachine/rapido";

export default function Layout({ children }: LayoutProps) {
  return (
    <>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>
      </nav>
      <main>{children}</main>
    </>
  );
}
```

| Name | Use |
| --- | --- |
| `<Link to="/path">` | A link to a page. A click goes to the page with no reload. Add `replace` to replace the history entry. |
| `useParams()` | Returns the dynamic segments, for example `{ id: "42" }`. Give the names as a type: `useParams<"id">()`. |
| `useNavigate()` | Returns `navigate(to, { replace? })`, which goes to a different page. |
| `useLocation()` | Returns `{ pathname, search, hash }` of the current page. |

### Custom entry

The default entry mounts the router, the scenarios and the style sheet. If a prototype
needs its own entry, add an `index.html` with a script:

```html
<div id="root"></div>
<script type="module" src="./main.tsx"></script>
```

```tsx
/// <reference types="@kontextmachine/rapido/client" />
import { createRoot } from "react-dom/client";
import { Router, ScenarioProvider, ScenarioToolbar } from "@kontextmachine/rapido";
import "@kontextmachine/rapido/styles.css";
import history from "virtual:rapido/history";
import routes from "virtual:rapido/routes";
import scenarios from "virtual:rapido/scenarios";

createRoot(document.getElementById("root")!).render(
  <ScenarioProvider scenarios={scenarios} history={history}>
    <Router routes={routes} history={history} />
    <ScenarioToolbar />
  </ScenarioProvider>,
);
```

| Module | Exports |
| --- | --- |
| `virtual:rapido/routes` | The route table of the files in `pages/`. |
| `virtual:rapido/history` | The history that `--router` and `--base` select. |
| `virtual:rapido/scenarios` | The scenarios of the files in `scenarios/`. |

The type `@kontextmachine/rapido/client` declares these modules. `createHashHistory()` and
`createBrowserHistory({ base })` make a history yourself.

## UI

Rapido includes the shadcn/ui components, the `new-york-v4` style. Import each
component from `@kontextmachine/rapido`:

```tsx
import { Button, Card, CardContent, CardHeader, CardTitle } from "@kontextmachine/rapido";
```

The components are `Avatar`, `Badge`, `Button`, `Card`, `Checkbox`, `Dialog`, `Form`,
`Input`, `Label`, `Select`, `Separator`, `Sheet`, `Sidebar`, `Skeleton`, `Toaster`,
`Switch`, `Table`, `Textarea` and `Tooltip`, with their parts, for example
`CardHeader`. `src/ui/SHADCN.md` states the version of the source.

A prototype installs only `@kontextmachine/rapido`. So Rapido also exports these
items:

- `toast` from `sonner`, for the `Toaster`;
- `useForm`, `useFormContext` and `useWatch` from `react-hook-form`, for the `Form`;
- `cn`, which joins class names and merges Tailwind classes.

Tailwind CSS v4 styles the components and the prototype. Write Tailwind classes in
any file of the prototype. The default entry imports the style sheet. A custom entry
imports `@kontextmachine/rapido/styles.css` once.

`<ThemeProvider defaultMode="light">` adds the dark mode. `useTheme()` inside it
returns `{ mode, setMode, toggleMode }`.

The default theme is the sketch theme. It looks like a pen drawing on dotted paper:

- a handwriting font, Patrick Hand, that the package includes;
- 2px ink lines with uneven corners;
- grayscale only, with no shadows.

A prototype then looks like a draft, so people judge the flow and not the visual
design.

The shadcn/ui neutral theme gives a finished look. To use it, set the `theme` prop:

```tsx
<ThemeProvider theme="neutral">{children}</ThemeProvider>
```

A prototype without a `ThemeProvider` adds the `theme-neutral` class to the `<html>`
element.

## Data

### Models

`defineModel(name, fields)` defines a model. The `f` builders define the fields.

```ts
import { defineModel, f, type Model } from "@kontextmachine/rapido";

export const User = defineModel("User", {
  id: f.id(),
  name: f.string(),
  role: f.enum(["admin", "member"]),
  tasks: f.hasMany((): Model => Task, "assigneeId"),
});

export const Task = defineModel("Task", {
  id: f.id(),
  title: f.string(),
  done: f.boolean().default(false),
  dueDate: f.date().optional(),
  assigneeId: f.belongsTo(() => User),
});
```

| Builder | Value |
| --- | --- |
| `f.id()` | The primary key, a string. Each model has exactly one. |
| `f.string()`, `f.number()`, `f.boolean()` | A string, a number or a boolean. |
| `f.date()` | A `Date` object. |
| `f.enum(["a", "b"])` | One of the given strings. |
| `f.belongsTo(() => Model)` | The id of a record of the other model. |
| `f.hasMany(() => Model, "foreignKey")` | A relation that a record does not store. The other model holds the `belongsTo` field. |

Each field has these modifiers: `.optional()`, `.nullable()`, `.default(value)` and
`.generate(({ faker, index, record }) => value)`. If two models refer to each other,
give one function an explicit return type: `(): Model => Task`.

`InferRecord<typeof Task>` is the type of a record. `InferCreate<typeof Task>` is the
type of the input to a create operation.

### Fake data

`generateData({ models, counts, seed, overrides })` makes records for the models.
The same options give the same records. The generator reads the field name to choose
a value, for example an email address for `email`. A scenario calls the generator for
you.

### Fake backend

`createFakeBackend({ models, initialData })` makes a backend that runs in the browser.
A scenario makes one for you. Make one yourself only for a prototype with no
scenarios.

- Each call waits 100 to 300 ms by default, so the prototype shows its load states.
  Set `latency: 0` to turn the delay off. Set `latency: 500` or `latency: [200, 800]`
  for a different delay.
- `errorRate: 0.1` makes 10% of the calls fail with a `FakeBackendError`.
- The backend saves the data in `localStorage` under `rapido:fake-backend:<namespace>`.
  So a change stays after a reload. Set `persist: false` to keep the data only in
  memory.
- `backend.reset()` restores the initial data.

Give a backend to the hooks with `<FakeBackendProvider backend={backend}>`. A scenario
does this for you.

## Hooks

| Hook | Returns |
| --- | --- |
| `useQuery(Model, query?)` | `{ data, error, isLoading, isFetching, refetch }`. `data` is `{ items, total }`. |
| `useRecord(Model, id)` | The same object. `data` is the record, or `null` if no record has the id. |
| `useMutation(Model)` | `{ create, update, delete, isPending, error, reset }`. |

A query takes `where`, `orderBy`, `offset` and `limit`. `where` is an object of field
values or a function. After each write to a model, each `useQuery` and `useRecord` of
that model reads the data again.

```tsx
const { id } = useParams<"id">();
const project = useRecord(Project, id);
const tasks = useQuery(Task, {
  where: { projectId: id },
  orderBy: { field: "dueDate", direction: "asc" },
  limit: 20,
});
const { update } = useMutation(Task);

// A failed write sets `error`. It does not throw.
await update(taskId, { done: true });
```

## Scenarios

A scenario is a preset of data and state. Put each scenario in its own file in
`scenarios/`, as the default export. Rapido ignores a file with a name that starts
with `_`, so such a file can hold shared parts.

```ts
// scenarios/busy.ts
import { defineScenario } from "@kontextmachine/rapido";
import { models } from "../models.js";

export default defineScenario({
  name: "busy",
  description: "A team with many tasks.",
  models,
  seed: 7,
  counts: { User: 6, Task: 60 },
  overrides: { User: [{ id: "ada", name: "Ada Lovelace", role: "admin" }] },
  default: true,
});
```

| Option | Value |
| --- | --- |
| `name` | The name. Use letters, digits and `-`. |
| `models` | The models of the prototype. |
| `counts` | The number of records for each model. The default is 10. |
| `seed` | The seed of the generator. The default is 1. |
| `overrides` | Records to change or to add. An entry with a fixed `id` gives a record that a persona or a test can find. |
| `personas`, `currentUser` | The fake users. See [Personas](#personas-and-login). |
| `default` | If `true`, the prototype starts with this scenario. The default is the first file. |
| `flow` | A guided list of steps. See [Flows](#flows). |

The prototype selects a scenario in this order:

1. the URL parameter `?scenario=<name>`;
2. the scenario with `default: true`;
3. the first scenario, by file name.

The scenario toolbar floats in a corner of the app. It lists the scenarios, and a
click changes the scenario with no reload. Each scenario keeps its own saved data.
The **Reset data** button restores the data and the login of the active scenario.

If you change a scenario file, Rapido discards the saved data of that scenario.

`useScenario()` returns `{ scenario, scenarios, backend, currentUser, select, reset }`.

## Personas and login

A persona is a fake user that can log in. Give the personas to the scenario:

```ts
import { defineScenario } from "@kontextmachine/rapido";
import { models, User } from "../models.js";

export default defineScenario({
  name: "busy",
  models,
  overrides: { User: [{ id: "ada", name: "Ada Lovelace", role: "admin" }] },
  personas: [
    { id: "ada", name: "Ada (admin)", model: User, userId: "ada" },
    { id: "guest", name: "A guest" },
  ],
  currentUser: null,
});
```

`model` and `userId` connect a persona to a user record. `currentUser` is the id of
the persona that is logged in at the start, or `null` for no login.

| Name | Use |
| --- | --- |
| `<RequireLogin>` | Shows its children only after a login. Put it in a layout to guard each page below. |
| `<RequireLogin to="/login">` | Sends a visitor with no login to `/login?next=<url>`. |
| `<LoginScreen>` | A "log in as" screen that lists the personas. After the login, it goes to `next`. |
| `useCurrentUser<R>()` | Returns `{ persona, user }`, or `null` with no login. `user` is the user record. |
| `useAuth()` | Returns `{ personas, persona, login, logout }`. |

```tsx
// pages/_layout.tsx
import { RequireLogin, useCurrentUser, type InferRecord, type LayoutProps } from "@kontextmachine/rapido";
import type { User } from "../models.js";

function Greeting() {
  const me = useCurrentUser<InferRecord<typeof User>>();
  return <p>Hello, {me?.user?.name ?? me?.persona.name}</p>;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <RequireLogin>
      <Greeting />
      {children}
    </RequireLogin>
  );
}
```

The login survives a reload. Each scenario keeps its own login. **Reset data**
restores the `currentUser` of the active scenario.

## Flows

A flow is a guided list of steps for a demo or a user test. A scenario can have one
flow. The scenario toolbar shows the flow title, "Step N of M", the step title and
its instructions.

```ts
import { defineScenario } from "@kontextmachine/rapido";
import { models, Task } from "../models.js";

export default defineScenario({
  name: "busy",
  models,
  // ...
  flow: {
    title: "Finish the launch",
    steps: [
      {
        title: "Log in as Ada",
        instructions: "Choose Ada on the login screen.",
        until: ({ user }) => user?.persona.id === "ada",
      },
      {
        title: "Open the launch project",
        instructions: "The app opens the project.",
        navigate: "/projects/launch",
      },
      {
        title: "Mark the task done",
        instructions: "Tick 'Write the launch announcement'.",
        enter: async ({ backend }) => {
          await backend.collection(Task).update("first", { done: false });
        },
        until: async ({ backend }) => (await backend.collection(Task).get("first"))?.done === true,
      },
    ],
  },
});
```

| Step field | Use |
| --- | --- |
| `title` | The title of the step. |
| `instructions` | The text that tells the user what to do. |
| `navigate` | A path that the app opens when the flow reaches the step. It starts with `/`. |
| `enter(ctx)` | An action that runs when the flow reaches the step, for example a data change. |
| `until(ctx)` | A check. When it returns `true`, the flow moves to the next step by itself. It can be async. |

`enter` and `until` get a context with these fields:

| Field | Value |
| --- | --- |
| `backend` | The fake backend of the active scenario. |
| `user` | `{ persona, user }` of the login, as `useCurrentUser()` returns it, or `null`. |
| `location` | `{ pathname, search, hash }` of the current page. |
| `navigate(to)` | Goes to a different page. |
| `scenario` | The active scenario. |

The flow runs `until` again after each change to the data, to the login and to the
location. These rules apply to the buttons:

- **Next** always moves to the next step and runs its `navigate` and `enter`.
- **Back** keeps the data. It opens the `navigate` path of the earlier step again,
  and it does not run `enter` again.
- After **Back**, the check of that step must return `false` one time before a
  `true` result moves the flow on. So **Back** works also on a step that is done.
- **Restart** restores the data and the login of the scenario, and goes to step 1.

Each scenario keeps its own current step, and the step survives a reload. The flow
opens a path through the router history. The default entry gives the history to
`<ScenarioProvider>`. A custom entry must give it as the `history` prop, or put the
provider inside the `<Router>`.

`useFlow()` returns `{ flow, step, index, count, finished, next, back, restart }`.
Use it to build your own flow UI. If the scenario has no flow, `flow` is `null`.

## Development

    pnpm install
    pnpm lint
    pnpm typecheck
    pnpm test
    pnpm build

`AGENTS.md` states the rules for a change to this repository.

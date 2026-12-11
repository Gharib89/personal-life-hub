# The Expo app is sliced by feature over a small core, and only its data folders reach the local store

The Expo app (`apps/app`) keeps its source in three roots under `src/`. `app/` holds Expo Router's route files: each route is one line that renders a feature's screen (or, for sign-in and sign-up, `core/auth`'s, and for the development-only `/kit`, `core/ui`'s `KitPage`), and the root `_layout.tsx` only composes the providers and the auth gate that `core/` exports around the navigator. `features/<name>/` holds one feature: its screens, `components/`, `hooks/`, `data/` (the repository and the SQL of its queries), `model.ts` for its types and pure helpers, and `index.ts`. `core/<name>/` holds what every feature shares, in six areas: `api` (the one HTTP client), `sync` (the PowerSync database and its schema, which lists every table and exports each row's type, its connector, its React provider, `useDatabase`, which reads that provider, a reactive query hook, a sync-status hook, `localWrite`, `localCreate` with `newId`, `localDelete`, and `settleUploads`, which a reload waits on so it does not cut an upload short), `auth` (Supabase sign-in, the session and the auth gate), `ui` (shared components, styles and `message`, which turns a caught error into the text they show), `i18n` (the language, its translation files and the date, time and number formatters, added by #38; its `data/` folder reads the language, time zone and hijri columns of the Preferences row, which the Preferences feature alone writes) and `config` (configuration checked at start-up). Dependencies run one way: `app -> features -> core`.

Each feature and each `core/` area is a deep module. In this ADR, the coding standards and the agent rules, "module" means such a code module, never the glossary's **Module** (a capability such as Calendar or Tasks). A module's root files are its entry points and are public; everything in its subfolders is private to it. Code outside a module imports only its entry points. A module may expose several small entry points, such as a screen file and `index.ts`, rather than one barrel that re-exports a subtree. Modules are flat: a module never contains another module.

Inside a feature, data flows through three layers:

- **Screens and components do no data access.** They run no SQL, import no Supabase or PowerSync, call no `fetch` and import no `data/` folder; they get data and actions from the feature's hooks, row types from `model.ts` (which may re-export them from `core/sync`), and the sync status from `core/sync`'s sync-status hook. A screen may keep UI state of its own in `useState`, such as a form draft.
- **Hooks own data state.** A hook takes the database from `core/sync`'s `useDatabase` and passes it to the feature's repository, and runs the repository's queries through `core/sync`'s reactive query hook. Outside `data/` itself, only `hooks/` imports it.
- **Only `data/` folders and `core/sync` touch PowerSync**, its packages and its database module alike, so the React hooks that wrap `@powersync/react` live in `core/sync` and the SQL lives in `data/`. A repository takes the database as a parameter, and every local write goes through `localWrite` in `core/sync`, which applies the local version bump that ADR 0010's base version depends on, every local create through `localCreate`, which starts the row at that version 1, and every local delete through `localDelete`, which uploads that version as the delete's base.

Beyond the feature, only `core/auth` imports Supabase and only `core/api` calls `fetch`. `app/` imports features and `core/`; a feature imports other features' entry points and `core/`; `core/` never imports a feature, and a `core/` area imports another only through its entry points. Code moves to `core/` only when a second feature needs it. No dependency cycles: where two `core/` areas need each other (the sync connector needs the session token, sign-out stops the sync), one takes the other's function as a parameter.

Each module is tested through its entry points, never by importing its subfolders, the way the backend's seam tests go through `app.request()`. A module's tests live in its `tests/` subfolder, and nothing outside a test imports from a `tests/` folder. There is no percentage coverage threshold yet.

The backend stays the only authority for business rules (ADR 0010), so the app carries no copy of them: it shows the backend's rejection. The app makes no context provider of its own for the database or the auth client until a test needs one, since a parameter is enough for a repository and the clients are module singletons. The one provider that stays is PowerSync's own `PowerSyncContext`, which `@powersync/react`'s hooks read: `core/sync` exports a provider component that mounts it with the database, and the root layout renders that component without importing PowerSync.

We chose this because the app is still one feature (Preferences) and every later feature will copy whatever exists. As built, its source was split by file type, its screen ran its own SQL including the version bump, and three files besides the Supabase client imported it, so the sync rule lived in two places and nothing said where new code goes. The rules follow the `setup-ts-deep-modules` skill's principles with two changes: two module roots (`features/` and `core/`) instead of one `packages/` folder, and the convention lives here and in the coding standards rather than in a separate README.

## Enforcement

| Rule                                                                                                                | Enforced by                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Outside a module, import only its entry points (module privacy)                                                     | dependency-cruiser                                                                                            |
| `core/` never imports a feature; `app/` imports only feature and `core/` entry points (layering)                    | dependency-cruiser                                                                                            |
| No dependency cycles                                                                                                | dependency-cruiser                                                                                            |
| Nothing outside a test imports a `tests/` folder; tests reach their module only through entry points                | dependency-cruiser                                                                                            |
| Only a `tests/` folder imports `test-support/`, the tests' shared helpers and Node stand-ins                        | dependency-cruiser                                                                                            |
| Only `data/` folders and `core/sync` import PowerSync's packages or its database module                             | dependency-cruiser                                                                                            |
| Only `core/auth` imports Supabase                                                                                   | dependency-cruiser                                                                                            |
| Outside `data/` itself, only a feature's `hooks/` imports its `data/` folder                                        | dependency-cruiser                                                                                            |
| SQL is written only in `data/` folders and `core/sync`                                                              | review-only                                                                                                   |
| Only `core/api` calls `fetch`                                                                                       | ESLint `no-restricted-globals`, with `no-restricted-properties` for `globalThis.fetch` and `window.fetch`     |
| Every string a screen shows goes through `useI18n`'s `t` (the development-only kit page aside)                      | ESLint `no-restricted-syntax`, on JSX text and on literals in JSX children and visible props                  |
| Every local write goes through `localWrite`, every create through `localCreate`, every delete through `localDelete` | review-only, narrowed to `data/` folders by the PowerSync import rule and backed by `core/sync`'s entry tests |
| Route files in `app/` are one line; the root layout only composes `core/`'s providers and gate                      | review-only                                                                                                   |
| Hooks own data state; a screen keeps only UI state                                                                  | review-only                                                                                                   |
| A repository takes the database as a parameter; no provider of the app's own for the database or auth               | review-only                                                                                                   |
| Modules are flat                                                                                                    | review-only                                                                                                   |
| Code moves to `core/` only when a second feature needs it                                                           | review-only                                                                                                   |
| The app holds no copy of the backend's business rules                                                               | review-only                                                                                                   |

#92 moves the code into this layout and turns the tool checks on, in `scripts/check.sh` and pre-commit.

## Deferred

- **A schema per feature**: today one PowerSync schema in `core/sync` lists every table. Reopen at the second synced table.
- **A typed query layer** such as Drizzle or Kysely over the repositories' SQL. Reopen at the third feature.
- **Validation in the app**: reopen the first time the app needs a check before saving. The rules then move to one shared workspace package that the app and the backend both import, never a second hand-kept copy. The backend's rules use `Intl.supportedValuesOf` and `Intl` time-zone resolution, whose support on Hermes must be confirmed before that move.

## Considered Options

- **Keep the layout by file type** (`lib/`, `powersync/`, `api/`): rejected, since each feature then spreads across every folder and nothing marks what is private.
- **One `packages/` root of workspace packages**, as the skill's starter assumes: rejected for now, since a package per feature adds a manifest and build wiring per feature for an app with one feature; two folder roots give the same boundaries.
- **Ban `useState` in screens**, as the architecture review of PR #90 proposed: rejected, since a form draft is UI state, and moving it into a hook adds a layer with nothing to hide.
- **Share the backend's validation now**: rejected, since the app has no pre-save check yet, and the package would be the workspace's first, built for a need that does not exist.

## Consequences

- A new feature starts as `features/<name>/` with a one-line route; the coding standards' "where new code goes" table and `.claude/rules/app-layers.md` point here.
- The backend (`apps/backend`) is out of scope: its test support imports a clock adapter by its subfolder path, which these rules would forbid.
- A feature's tests cannot reach its repository or hooks directly, so a repository's behaviour is proved through an entry point: a hook the feature's `index.ts` exports, or its screen.
- While one schema lists every table, a feature's tables live in `core/sync`'s schema, not in its `data/` folder; the schema-per-feature trigger under Deferred moves them.

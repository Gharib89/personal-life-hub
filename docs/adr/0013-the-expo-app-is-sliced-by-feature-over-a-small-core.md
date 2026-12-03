# The Expo app is sliced by feature over a small core, and only its data folders reach the local store

The Expo app (`apps/app`) keeps its source in three roots under `src/`. `app/` holds Expo Router's route files, each one line that renders a feature's screen. `features/<name>/` holds one feature: its screens, `components/`, `hooks/`, `data/` (the repository and its tables), `model.ts` for its types and rules, and `index.ts`. `core/<name>/` holds what every feature shares, in five areas: `api` (the one HTTP client), `sync` (the PowerSync database, its connector and `localWrite`), `auth` (Supabase sign-in and the session), `ui` (shared components and styles) and `config` (configuration checked at start-up). Dependencies run one way: `app -> features -> core`.

Each feature and each `core/` area is a deep module. Its root files are its entry points and are public; everything in its subfolders is private to it. Code outside a module imports only its entry points. A module may expose several small entry points, such as a screen file and `index.ts`, rather than one barrel that re-exports a subtree. Modules are flat: a module never contains another module.

Inside a feature, data flows through three layers:

- **Screens and components do no data access.** They run no SQL, import no Supabase and call no `fetch`; they get data and actions from the feature's hooks. A screen may keep UI state of its own in `useState`, such as a form draft.
- **Hooks own data state** and call the feature's repository.
- **Only `data/` touches PowerSync.** A repository takes the database as a parameter, and every local write goes through `localWrite` in `core/sync`, which applies the local version bump that ADR 0010's base version depends on.

Beyond the feature, only `core/auth` imports Supabase and only `core/api` calls `fetch`. `app/` imports features and `core/`; a feature imports other features' entry points and `core/`; `core/` never imports a feature. Code moves to `core/` only when a second feature needs it. No dependency cycles.

Each module is tested through its entry points, never by importing its subfolders, the way the backend's seam tests go through `app.request()`. A module's tests live in its `tests/` subfolder, and nothing outside a test imports from a `tests/` folder. There is no percentage coverage threshold yet.

The backend stays the only authority for business rules (ADR 0010), so the app carries no copy of them: it shows the backend's rejection. No context provider holds the database or the auth client until a test needs one, since a parameter is enough for a repository and the clients are module singletons.

We chose this because the app is still one feature (Preferences) and every later feature will copy whatever exists. As built, its source was split by file type, its screen ran its own SQL including the version bump, and three files imported Supabase, so the sync rule lived in two places and nothing said where new code goes. The rules follow the `setup-ts-deep-modules` skill's principles with two changes: two module roots (`features/` and `core/`) instead of one `packages/` folder, and the convention lives here and in the coding standards rather than in a separate README.

## Enforcement

| Rule                                                                                                 | Enforced by                                      |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Outside a module, import only its entry points (module privacy)                                      | dependency-cruiser                               |
| `core/` never imports a feature; `app/` imports only feature and `core/` entry points (layering)     | dependency-cruiser                               |
| No dependency cycles                                                                                 | dependency-cruiser                               |
| Nothing outside a test imports a `tests/` folder; tests reach their module only through entry points | dependency-cruiser                               |
| Only `data/` folders and `core/sync` import the PowerSync database module                            | dependency-cruiser                               |
| Only `core/auth` imports Supabase                                                                    | dependency-cruiser                               |
| Screens and components import no `data/` folder                                                      | dependency-cruiser                               |
| Only `core/api` calls `fetch`                                                                        | ESLint `no-restricted-globals`                   |
| Every local write goes through `localWrite`                                                          | review-only, backed by `core/sync`'s entry tests |
| Route files in `app/` are one line                                                                   | review-only                                      |
| Hooks own data state; a screen keeps only UI state                                                   | review-only                                      |
| A repository takes the database as a parameter; no database or auth-client provider                  | review-only                                      |
| Modules are flat                                                                                     | review-only                                      |
| Code moves to `core/` only when a second feature needs it                                            | review-only                                      |
| The app holds no copy of the backend's business rules                                                | review-only                                      |

#92 moves the code into this layout and turns the tool checks on, in `scripts/check.sh` and pre-commit.

## Deferred

- **A schema per feature**: today one PowerSync schema lists every table. Reopen at the second synced table.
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
- A feature's tests cannot reach its repository directly, so a repository's behaviour is proved through the hook or entry point that uses it.

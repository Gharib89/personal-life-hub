---
paths:
  - 'apps/app/**'
---

# Expo app layers

ADR 0013 (`docs/adr/0013-the-expo-app-is-sliced-by-feature-over-a-small-core.md`) holds these rules, why, and the tool that enforces each; the coding standards' "App layers" table says where new code goes. "Module" here means a code module (a feature or a `core/` area), not the glossary's **Module**.

- `src/app/` route files are one line that renders a feature's screen (sign-in and sign-up render `core/auth`'s, and the development-only `/kit` renders `core/ui`'s `KitPage`); the root `_layout.tsx` only composes `core/`'s providers and auth gate around the navigator.
- A feature lives in `src/features/<name>/`; shared code in `src/core/<api|sync|auth|ui|i18n|config>/`, moved there only when a second feature needs it.
- Every string a screen shows (the kit page aside, which no User sees) comes from `core/i18n`'s translation files through `useI18n`'s `t`, with a key in both `en.ts` and `ar.ts`; every date, time or number goes through `useI18n`'s `format`, never `Intl` or `toLocale*` directly.
- Dependencies run `app -> features -> core`; `core/` never imports a feature; no cycles.
- A module's root files are its public entry points; its subfolders are private, so import another module only through its root files.
- Modules are flat: a module never contains another module.
- A feature's screens and components do no data access (no SQL, Supabase, PowerSync, `fetch` or `data/` import); a screen may keep UI state such as a form draft in `useState`.
- Hooks own data state: they take the database from `core/sync`'s `useDatabase`, pass it to the repository, and run its queries through `core/sync`'s reactive query hook; outside `data/` itself, only `hooks/` imports `data/`.
- Screens get row types from the feature's `model.ts` and the sync status from `core/sync`'s sync-status hook.
- While one schema lists every table, a feature's tables live in `core/sync`'s schema; `data/` holds the repository and its SQL.
- A `core/` area imports another only through its entry points; where two need each other (sync needs the token, sign-out stops sync), one takes the other's function as a parameter.
- Only `data/` folders and `core/sync` import PowerSync (its packages or the database module); the SQL lives in `data/`, the React hooks wrapping `@powersync/react` in `core/sync`; a repository takes the database as a parameter.
- Every local write goes through `localWrite` in `core/sync`, which applies the version bump; every local create goes through `localCreate`, with its id from `newId`; every local delete goes through `localDelete`.
- Only `core/auth` imports Supabase; only `core/api` calls `fetch` (`globalThis.fetch` and `window.fetch` included).
- No context provider of the app's own for the database or the auth client until a test needs one; PowerSync's own `PowerSyncContext` is mounted by a provider component `core/sync` exports.
- The backend owns business rules; the app keeps no copy of them.
- Tests live in the module's `tests/`, import only its entry points and the shared `test-support/`, and nothing else imports a `tests/` folder or `test-support/`.

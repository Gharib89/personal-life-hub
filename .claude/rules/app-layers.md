---
paths:
  - 'apps/app/**'
---

# Expo app layers

ADR 0013 (`docs/adr/0013-the-expo-app-is-sliced-by-feature-over-a-small-core.md`) holds these rules, why, and the tool that enforces each; the coding standards' "App layers" table says where new code goes.

- `src/app/` route files are one line that renders a feature's screen.
- A feature lives in `src/features/<name>/`; shared code in `src/core/<api|sync|auth|ui|config>/`, moved there only when a second feature needs it.
- Dependencies run `app -> features -> core`; `core/` never imports a feature; no cycles.
- A module's root files are its public entry points; its subfolders are private, so import another module only through its root files.
- Modules are flat: a module never contains another module.
- Screens and components do no data access (no SQL, Supabase, `fetch` or `data/` import); a screen may keep UI state such as a form draft in `useState`.
- Hooks own data state and call the feature's repository.
- Only `data/` folders and `core/sync` import the PowerSync database; a repository takes it as a parameter.
- Every local write goes through `localWrite` in `core/sync`, which applies the version bump.
- Only `core/auth` imports Supabase; only `core/api` calls `fetch`.
- No context provider for the database or the auth client until a test needs one.
- The backend owns business rules; the app keeps no copy of them.
- Tests live in the module's `tests/`, import only its entry points, and nothing else imports a `tests/` folder.

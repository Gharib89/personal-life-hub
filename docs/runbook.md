# Runbook

## The demo seed

Every demo runs on one seeded **User**, the Cairo persona: time zone Africa/Cairo, week starting Saturday, base currency EGP, AI on. Its dates follow the backend Clock's today in Cairo, so the seeded day is always the day of the demo, and a fixed Clock (`HUB_CLOCK_FIXED_AT`) gives the same data every run. The seed and the reset live in `apps/backend/src/seed.ts`; each feature adds its own rows there.

The persona signs in as `cairo.persona@example.com` with the password in `HUB_PERSONA_PASSWORD`. Both commands make sure that sign-in exists, through the Supabase Auth admin API.

### Seed

```sh
pnpm seed
```

It seeds the persona if it is missing and changes nothing if it is there.

### Reset

The reset deletes every row the persona owns, by its user id and never by truncating the tables, signs out each of its sessions, and seeds again, all in one transaction. It refuses to run unless the confirmation is exactly `reset-demo-seed`.

1. **Sign every demo device out first** (Preferences, then Sign out). Signing out clears the device's local rows. A device still signed in during the reset holds rows that no longer exist, and its queued changes would upload them back. The reset also deletes the persona's Supabase Auth sessions, so a device missed here signs itself out at its next token refresh, within the hour; do not count on that during a rehearsal.
2. Run the reset:
   - **Demo environment:** run the **Seed reset** workflow (Actions, Seed reset, Run workflow) and type `reset-demo-seed` as the confirmation. It runs in the `demo` GitHub Environment, whose secrets are `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `HUB_PERSONA_PASSWORD`.
   - **Locally:** with the local Supabase up (`pnpm db:start`):

     ```sh
     SUPABASE_SECRET_KEY=<SECRET_KEY from pnpm exec supabase status -o env> \
     HUB_PERSONA_PASSWORD=<any password> \
     pnpm seed:reset --confirm reset-demo-seed
     ```

3. Sign the demo devices in again as the persona.

The reset does not change the persona's sign-in: its password stays as it was.

# Runbook

## The demo seed

Every demo runs on one seeded **User**, the Cairo persona: time zone Africa/Cairo, week starting Saturday, base currency EGP, AI on, and two **Saved Locations**, Home in Nasr City (the **Default Location**) and Work in Sheikh Zayed. Its dates follow the backend Clock's today in Cairo, so the seeded day is always the day of the demo, and a fixed Clock (`HUB_CLOCK_FIXED_AT`) gives the same data every run. The seed and the reset live in `apps/backend/src/seed.ts`; each feature adds its own rows there. The seed also backfills 30 days of demo **Rate Snapshots** ending on the Clock's day, which belong to no User: it never replaces a day the daily fetch stored, and the reset leaves them alone.

The persona signs in as `cairo.persona@example.com` with the password in `HUB_PERSONA_PASSWORD`. Both commands make sure that sign-in exists, through the Supabase Auth admin API, and put the seeded Note's whiteboard image in the private `attachments` Storage bucket.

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

## The demo environment

One hosted demo environment: the backend and the web build run as containers on an always-on Azure VM, behind Caddy for HTTPS on a free Azure DNS label (ADR 0005). Postgres and sign-in are the free Supabase project's, and sync is the free PowerSync Cloud instance's. The files live in `deploy/`.

### One-time setup (a human)

1. **The VM.** Create a small Ubuntu VM in Azure with Docker Engine and the compose plugin, and a user in the `docker` group that signs in with an SSH key. Open ports 22, 80 and 443 in its network security group.
2. **The DNS label.** On the VM's public IP, set a DNS name label, which gives `<label>.<region>.cloudapp.azure.com`. Caddy gets the certificate for it on the first deploy.
3. **The admin values.** Copy `.env.example` at the repo root to `.env` and fill it in as the steps below produce each value; the commands below read it with `set -a; . ./.env; set +a`. That reads it as shell, so single-quote each value and keep single quotes out of the values, and percent-encode the password inside `DATABASE_URL`.
4. **Supabase.** Create a free project near the VM, then apply the migrations and create PowerSync's replication role (the same grants as `supabase/dev/powersync-role.sql`, with a password of your own):

   ```sh
   pnpm exec supabase db push --db-url "$DATABASE_URL" --yes
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v pw="$POWERSYNC_DB_PASSWORD" <<'SQL'
   create role powersync_role with replication bypassrls login password :'pw';
   grant usage on schema public to powersync_role;
   grant select on all tables in schema public to powersync_role;
   alter default privileges in schema public grant select on tables to powersync_role;
   SQL
   ```

   The migrations create the `powersync` publication. psql quotes the password (`:'pw'`) in the SQL, so a value `.env` holds intact reaches the role intact.

5. **PowerSync.** Create a project in the PowerSync dashboard with one instance in the EU region, then point `powersync/service.yaml` at the Supabase project's ref and deploy it with `sync-config.yaml`:

   ```sh
   cd powersync
   pnpm dlx powersync@0.10.6 link cloud --instance-id=<id> --project-id=<id>   # ids from: pnpm dlx powersync@0.10.6 fetch instances
   pnpm dlx powersync@0.10.6 deploy
   pnpm dlx powersync@0.10.6 status   # connected, initial replication done
   ```

   A first deploy can fail with "Failed to reach instance after provision" while the instance's host name is new; run it again a few minutes later.

6. **EAS.** In `apps/app`, run `pnpm dlx eas-cli@28.2.0 init` once and commit the `extra.eas.projectId` and `owner` it adds to `app.json`, then create a robot access token on expo.dev for the workflow. Drop any other key it writes to `app.json` from the resolved config, such as `extra.router`.
7. **The `demo` GitHub Environment.** Beside the seed reset's secrets (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `HUB_PERSONA_PASSWORD`), add:

   | Name                       | Kind     | Value                                                 |
   | -------------------------- | -------- | ----------------------------------------------------- |
   | `SITE_ADDRESS`             | variable | the DNS label's host name, no scheme                  |
   | `VM_HOST`, `VM_USER`       | secrets  | the VM's host name and its docker user                |
   | `VM_SSH_KEY`               | secret   | the private key of that user's SSH key pair           |
   | `VM_SSH_KNOWN_HOSTS`       | secret   | the output of `ssh-keyscan <VM_HOST>`                 |
   | `SUPABASE_PUBLISHABLE_KEY` | secret   | the project's publishable key                         |
   | `POWERSYNC_URL`            | secret   | the PowerSync Cloud instance URL                      |
   | `ANTHROPIC_API_KEY`        | secret   | the AI provider's key; empty turns AI off             |
   | `EXPO_TOKEN`               | secret   | an expo.dev robot access token                        |
   | `HUB_KEEPALIVE_PASSWORD`   | secret   | any long random password for the keep-alive's sign-in |

   `DATABASE_URL` is the session-mode pooler's URL (ADR 0005), and no value may hold a single quote: the env file quotes each value with them. The deploy also writes `SUPABASE_SECRET_KEY` into the backend's env file, since the backend keeps image Attachments in Storage (ADR 0020).

### Deploy

Push a phase tag (`git tag p1 && git push origin p1`). The **Deploy** workflow then:

1. builds the backend, migrate and web images and pushes them to GHCR under the tag;
2. writes the env file from the `demo` Environment (mode 600), copies it with `deploy/compose.yaml` and `deploy/deploy.sh` to `~/hub-demo` on the VM, and runs `deploy.sh`, which pulls the images, runs the migrations as a one-shot service, and only then brings the stack up. A failed migration stops it there, and the old containers keep running;
3. builds the Android APK on EAS and attaches it to the tag's GitHub Release, creating the Release if the tag has none.

The web app is then at `https://<SITE_ADDRESS>`, and Caddy sends `/v1` to the backend on the same origin. No COOP or COEP headers are sent: the web store uses PowerSync's OPFS VFS, which needs no cross-origin isolation.

### Rollback

Run the **Deploy** workflow by hand (Actions, Deploy, Run workflow) with the previous phase tag. It builds nothing: it redeploys the images that tag pushed to GHCR with `deploy.sh --no-migrate`, and the previous Release keeps its own APK. A hand run never migrates, so a migration fix ships as a new tag. Migrations are not re-run because an older tag's migrations are a subset of what the database holds, and `supabase db push` refuses a database holding migrations it does not know. Migrations are additive within a phase, so the older backend runs on the newer schema.

### Running a demo

1. **Start the VM** if it is stopped, and wait for `https://<SITE_ADDRESS>` to answer (the containers restart with Docker):

   ```sh
   az vm start -g <resource group> -n <vm name> --subscription "<subscription>"
   ```

2. **Reset the seed** if an earlier demo changed the data (The demo seed, Reset), so the persona's day is today's.
3. **Web:** open `https://<SITE_ADDRESS>` and sign in as `cairo.persona@example.com` with `HUB_PERSONA_PASSWORD`.
4. **Android:** install the APK from the latest phase tag's GitHub Release (allow installs from unknown sources) and sign in as the same persona.
5. **Show sync:** change something on one device and watch it appear on the other; then turn on airplane mode, change something, turn it off, and watch the change upload.

Between demos, stop the VM so it bills only its disk and IP; the keep-alive needs no VM, since it talks to Supabase and PowerSync directly:

```sh
az vm deallocate -g <resource group> -n <vm name> --subscription "<subscription>"
```

## Keep-alive

A free Supabase project pauses, and a free PowerSync Cloud instance is deactivated, after about a week without activity. The **Keep-alive** workflow runs daily (and by hand) in the `demo` Environment: it signs in as its own service User, `keep-alive@example.com` (created on the first run, never the persona, so a seed reset leaves it alone), reads the `preferences` table through Supabase's REST API, and runs one headless PowerSync sync to a complete checkpoint. A red run means one of the services refused; read its log before the next demo.

Run it locally against the local stack (`pnpm db:start`, `pnpm sync:start`):

```sh
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY from pnpm exec supabase status -o env> \
SUPABASE_SECRET_KEY=<SECRET_KEY from the same> \
POWERSYNC_URL=http://127.0.0.1:8080 \
HUB_KEEPALIVE_PASSWORD=<any password> \
pnpm --filter @hub/backend keep-alive
```

### Does background traffic alone keep the plans awake?

**Result: pending**, tracked in #115. The backend's pg-boss polls Postgres all day through the session pooler; the probe asks whether that traffic alone, with no Supabase API call and no sync, keeps both services awake.

Method: disable the Keep-alive workflow, leave the backend running on the VM, and use no client for 8 days. Each day, read the project status on the Supabase dashboard and the instance status on the PowerSync dashboard, and note any pause warning email. Re-enable the workflow at the end, or at the first pause warning, and record the result and the dates here.

## Phase-end checklist

Before each phase checkpoint, every row is green or explained:

- [ ] The phase tag's Deploy workflow is green.
- [ ] The APK is on the tag's GitHub Release.
- [ ] The seed reset is green.
- [ ] The Keep-alive workflow has been green for 3 days.
- [ ] CI is green on the tag, web E2E included.
- [ ] BR coverage is clean.
- [ ] The nightlies are green or explained.
- [ ] The APK smoke is green.
- [ ] The demo script has run once on the deployed URL and the Release APK, the day before the checkpoint, with each step screen-recorded.
- [ ] The stage kit is checked.

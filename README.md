# Morrow

One Expo app (web and Android) on a TypeScript backend, with Supabase for Postgres and sign-in and PowerSync for sync ([ADR 0005](docs/adr/0005-one-expo-app-on-free-tier-supabase-and-powersync.md)). The domain language is in [GLOSSARY.md](GLOSSARY.md) and the decisions are in [docs/adr/](docs/adr/).

## Layout

- `apps/app`: the Expo app (Expo Router). Every device reads and writes its local PowerSync SQLite store.
- `apps/backend`: the Node service. It provisions a new User (`POST /v1/account`) and is the write API every signed-in device's change goes through (`POST /v1/changes`, [ADR 0010](docs/adr/0010-queued-changes-carry-their-base-and-a-rule-failure-is-parked.md)). Domain time comes from its Clock port ([ADR 0012](docs/adr/0012-the-backend-reads-time-through-a-clock-port.md)). It reaches AI only through its AI port (`src/ai/`: Claude, or a scripted fake in the tests), never for a User whose AI is off, and logs each call as an **AI Interaction** the User lists and deletes at `/v1/ai-interactions`; a daily job removes each after 90 days. Another daily job fetches ExchangeRate-API's free endpoint (no key) and stores the day's **Rate Snapshot**; the last 7 days of snapshots sync to every device, a flag the job keeps marking them since a sync stream cannot filter on the time. A failed fetch keeps the last one and tries again an hour later.
- `supabase/`: the Supabase CLI project and its migrations.
- `powersync/`: the sync streams, plus the local PowerSync service that runs them.
- `deploy/`: the demo environment's images, compose file and deploy script. A phase tag deploys it and publishes the APK; a daily keep-alive keeps the free plans awake ([docs/runbook.md](docs/runbook.md)).

## Run it locally

You need Node 22.18 or later (the backend runs its TypeScript through Node's type stripping), pnpm, uv, and Docker (Docker Desktop, OrbStack or Colima). For Android you also need the Android SDK with an emulator, and `ANDROID_HOME` set.

`.claude/hooks/cloud-setup.sh --local` (in Git Bash on Windows, with Docker running) installs the tools the pre-commit hooks and the local gate run (gitleaks, actionlint, zizmor, prek) into `~/.local/bin`, with or without Go, and starts a Postgres on 54322 for the backend tests unless `pnpm db:start` already serves that port.

```sh
pnpm install
pnpm db:start        # local Supabase: API on 54321, Postgres on 54322
pnpm sync:start      # local PowerSync on 8080, on the Supabase Docker network
pnpm dev:backend     # backend on 8787
cp apps/app/.env.example apps/app/.env
pnpm web             # the web app on http://localhost:8081
```

To run on Android, start an emulator and forward the local ports to it, then build and install the development build. The first build takes several minutes, and a change to the app's native dependencies (such as the gesture and animation libraries the dashboard's Arrange mode uses) needs it again.

```sh
for port in 8081 54321 8080 8787; do adb reverse tcp:$port tcp:$port; done
pnpm android
```

The backend reads the AI provider's key from `ANTHROPIC_API_KEY` in its own environment; the key is a secret, never in a committed file or the app. It keeps a Note's image **Attachments** in a private Storage bucket with `SUPABASE_SECRET_KEY` (`SECRET_KEY` from `pnpm exec supabase status -o env` locally); without it the backend answers 503 to adding an image, and the rest of Notes works ([ADR 0020](docs/adr/0020-a-note-is-markdown-text-and-its-images-sit-in-private-storage-behind-the-backend.md)).

Start the backend with `HUB_CLOCK_FIXED_AT=<ISO instant>` to fix its Clock. Then `POST /test/clock` and `POST /test/clock/advance` set the Clock and run the jobs that have come due. These routes exist only while the Clock is fixed.

`pnpm sync:stop` stops PowerSync, and `pnpm exec supabase stop` stops Supabase.

`pnpm seed` seeds the Cairo demo persona, and `pnpm seed:reset` rebuilds it; [docs/runbook.md](docs/runbook.md) says how, and how to reset the demo environment.

## Checks

```sh
pnpm test            # backend tests (against a throwaway database on the local Supabase Postgres) and app tests
pnpm typecheck       # backend and app
pnpm --filter @hub/app lint:boundaries   # the app's import rules (ADR 0013)
pnpm --filter @hub/app lint              # only core/api calls fetch
pnpm e2e             # web E2E at desktop and phone size: needs db:start and sync:start; starts the backend on a fixed Clock and the web app
node scripts/br-coverage.mts             # business rules of the phase in progress with no test carrying their id
```

CI (`.github/workflows/ci.yml`) runs the app lint, the tests and BR coverage on every PR, and fails a PR that adds a migration whose version is not unique or not newer than main's newest. It also fails a PR that adds a suppression marker (the list is in `scripts/named-in-body.mts`) whose file, or a dependency whose package name, the body's `## Special things to note` does not name; it reads the body when it runs, so re-run its `named-in-body` job after editing the body. The web E2E, with the backend Clock and the browser frozen at one Cairo instant, runs on a push to main or a phase tag (`p1` to `p7`) and on a PR that changes the app, the e2e suite or the stack it runs on. On a phase tag, a business rule binding in that phase with no test carrying its id (`BR-09 ...`) fails the run; the table of rules by first phase is `scripts/br-phases.json`. Run `pnpm exec playwright install chromium` once before the first `pnpm e2e`. The e2e also screenshots the kit page (`/kit`, development builds only) and scans it with axe. Its baselines live in `e2e/kit.spec.ts-snapshots/`; change one on purpose with `pnpm e2e kit.spec --update-snapshots`, and say why in the PR body.

`scripts/check.sh` is the repo's check harness. It runs these checks plus the formatters and linters; see [docs/agents/harness.md](docs/agents/harness.md).

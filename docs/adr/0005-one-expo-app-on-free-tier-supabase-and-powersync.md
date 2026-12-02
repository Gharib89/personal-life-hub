# One Expo app, a TypeScript backend, and free-tier Supabase and PowerSync

Personal Life Hub is one Expo app (React Native with its web target) for web, Android and iOS, backed by a TypeScript Node service. Data lives in Postgres on Supabase's free plan, which also handles hub sign-in. The mobile local store is SQLite, synced with Postgres by PowerSync Cloud's free plan. Scheduled work (calendar sync, the morning briefing, refreshes) runs on pg-boss, a job queue stored in the same Postgres. Web reads and writes through PowerSync's local SQLite too, so every platform has one data layer. The backend and the web build run as containers from one `docker-compose.yml` on a small always-on Azure VM. The repo is a pnpm workspace, and each phase end ships an Android APK built on EAS's free plan, with iPhone shown through the web app.

We chose this because the brief requires the same capabilities on web and mobile at every phase end, and only a single-codebase client builds them once. It also keeps the team in one language, TypeScript, from screen to job, and the owner asked for the lowest running cost: every service here is $0 until the hub outgrows a free plan.

The costs are known up front. Free Supabase and PowerSync projects pause after about a week of low activity, so a phase-end demo needs the app used the day before, or a paid month. On native, switching between Arabic and English reloads the app after a confirmation, because React Native applies RTL at start-up. Web push needs its own path beside `expo-notifications`.

## Considered Options

- **Next.js web plus Expo mobile in one monorepo**: rejected, since every screen would be built twice.
- **Flutter with a .NET backend**: rejected for the team's ramp-up in Dart and C#, and a third-party hijri package where `Intl` with `islamic-umalqura` covers both targets in TypeScript.
- **Neon Postgres with our own auth, or a self-hosted Postgres**: rejected, as Supabase is the same Postgres with sign-in included at $0.
- **A hand-built offline queue on `expo-sqlite`**: rejected, since PowerSync's upload queue already sends one transaction at a time and drops it only after the backend confirms, which is BR-12.
- **BullMQ on Redis**: rejected, since it adds a service to run and pay for, and at hub scale Postgres carries the job load.
- **A sleeping free host such as Render's free plan**: rejected, since it spins down after 15 minutes without traffic, so calendar webhooks time out and pg-boss schedules stop.
- **The web app calling the backend directly**: rejected, since every screen would carry two data paths, SQLite on mobile and HTTP on web.
- **iOS on TestFlight**: deferred, since it needs a $99 a year Apple Developer account; the Expo code is unchanged when it is added.

## Consequences

- Supabase Auth signs the User in to the hub only. Microsoft and Google Connected Account tokens stay in our backend, encrypted with AES-256-GCM and a key held outside the database (BR-25).
- All writes from a device go through our backend's write API, where business rules live; PowerSync only carries them in order and downloads changes.
- Moving to PowerSync's self-hosted Open Edition or Supabase Pro is a configuration change, not a rewrite: the app code stays the same.
- pg-boss connects to Postgres directly or through a session-mode pooler, not Supabase's transaction pooler.
- RTL testing needs Expo development builds, since Expo Go resets RTL.
- Whatever serves the web build sends `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`, which SQLite on the web needs.
- Calendar webhooks and the briefing schedule need the backend always awake, which is why it runs on a VM rather than a free serverless or sleeping host.

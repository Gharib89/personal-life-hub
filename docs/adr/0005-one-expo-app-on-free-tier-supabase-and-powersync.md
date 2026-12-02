# The hub is one Expo app on a TypeScript backend, with Supabase and PowerSync on free plans

Personal Life Hub is one Expo app (React Native with its web target and Expo Router) for web, Android and iOS. Web and mobile both read and write through PowerSync's local SQLite, so every platform has one data layer. The backend is a TypeScript Node service (Hono or Fastify).

Postgres and hub sign-in run on Supabase's free plan, PowerSync Cloud's free plan syncs the local store with it, and pg-boss runs scheduled work (calendar sync, the morning briefing, refreshes) as a job queue in the same Postgres. The backend and the web build run as containers from one `docker-compose.yml` on a small always-on Azure VM. The repo is a pnpm workspace, and each phase end ships an Android APK built on EAS's free plan, with iPhone shown through the web app.

We chose this because the brief requires the same capabilities on web and mobile at every phase end, and only a single-codebase client builds them once. It keeps the team in one language, TypeScript, from screen to job, and the owner asked for the lowest running cost: every service here is $0 until the hub outgrows a free plan (free-plan terms read on the vendors' pricing pages on 2026-12-02).

The costs are known up front. A free Supabase project pauses, and a free PowerSync Cloud instance is deactivated, after about a week without activity, so a phase-end demo needs the app used the day before, or a paid month. On native, switching between Arabic and English reloads the app after a confirmation, because React Native applies RTL at start-up. Web push would need its own path beside `expo-notifications`; ADR 0009 leaves it out of the MVP.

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

- Supabase Auth signs the User in to the hub only. Microsoft and Google Connected Account tokens stay in our backend, encrypted with a key held outside the database (BR-25).
- All writes from a signed-in User's device go through our backend's write API, where business rules live; PowerSync only carries them in order and downloads changes. A Guest's data never leaves the device until sign-up (ADR 0002).
- Moving to PowerSync's self-hosted Open Edition or Supabase Pro is a configuration change, not a rewrite: the app code stays the same.
- pg-boss connects through Supabase's session-mode pooler, since the free plan's direct connection is IPv6 only, and never through the transaction pooler.
- RTL testing needs Expo development builds, since Expo Go resets RTL.
- If the web SQLite storage chosen needs `SharedArrayBuffer`, the web host sends the `Cross-Origin-Embedder-Policy` and `Cross-Origin-Opener-Policy` headers, and the choice is checked on Safari, where iPhone users run the web app.
- Calendar webhooks and the briefing schedule need the backend always awake, which is why it runs on a VM rather than a free serverless or sleeping host.

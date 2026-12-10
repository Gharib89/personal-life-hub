# Ship profile

Schema: 5

Every repo-specific fact `/ship-run` needs, one section per axis. Fourteen `##` headings, always present and in this order; a defaulted axis reads `None.` or `Default.` under its own heading. Facts sit on `Label:` lines and nowhere else, and the prose under a heading explains them. The `Schema:` line above is the profile schema `ship-run` checks at preflight; only a `setup-skills` re-run moves it.

## Host

Host: github

## Worktree

Carry: None.
Bootstrap: None.
Disposable: node_modules/, public/, .temp/, .branches/, test-results/

## Local gate

Location: scripts/local-gate.sh
Small node: a Vitest test file under `apps/backend/test/`, repo-relative, run with `vitest run` in `apps/backend`, e.g. `apps/backend/test/clock.test.ts` (it needs Postgres on 127.0.0.1:54322, `pnpm db:start` locally); a docs-class node is the path of the changed document, run through `prek run --files <path>`, e.g. `docs/adr/0012-the-backend-reads-time-through-a-clock-port.md`
Tripwires: None.

## CI

Legs:
tests: the app lint, then the backend-seam and app tests on a throwaway local Postgres
br-coverage: the BR coverage checker's own tests, then the business rules of the phase in progress that no test names; on a PR it only reports them, so red means the checker failed
migration-versions: the migration versions checker's own tests, then each migration the PR adds, which must have a version unique in the tree and newer than the base branch's newest
named-in-body: the named-in-body checker's own tests, then each suppression marker the PR adds (its file) and each key it adds to a package.json's dependencies or devDependencies (its package name), each of which the PR body must name under `## Special things to note`; the job reads the body when it runs, so after a body edit re-run the job
No-checks legal: no, ci.yml runs on every pull_request with no paths filter, so a PR always reports the tests, br-coverage, migration-versions and named-in-body legs
Push policy: Default.

The legs are jobs in `.github/workflows/ci.yml`. A phase tag is `p1` to `p7`, and only there does an untested binding rule fail `br-coverage`.

The same workflow's `web-e2e` job, the Playwright smoke on the local stack, runs on a push to main or a phase tag, and on a PR that changes a path of the `web-e2e` verification's `Paths:` below (its `e2e-scope` job decides, from a regex that copies that `Paths:` line, so a change to one changes the other in the same PR). It is not a leg, because it is skipped on a PR that changes none of those paths. A skipped `web-e2e` is expected; a failed one is red CI.

`.github/workflows/claude-review.yml` runs on `issue_comment`, not `pull_request`: it is a reviewer, not a leg.

Three more workflows never run on a PR, so none is a leg: `deploy.yml` (a phase tag or a manual dispatch: deploys the demo VM and publishes the APK), `keep-alive.yml` (scheduled: keeps the free plans awake) and `seed-reset.yml` (manual dispatch: resets the demo's seed data).

## Reviewers

Self-review cap: 3

### Claude Code

Login: claude[bot]
Trigger: on-request
Request: comment @claude
Workflow: .github/workflows/claude-review.yml
Cap: 3
Resolve: resolve-thread
Gating: no
Fallback-for: None.
Quota-check: None.
Instructions: docs/contributing/coding-standards.md

### Codex

Login: chatgpt-codex-connector[bot]
Trigger: on-request
Request: comment @codex review
Workflow: native codex
Cap: 1
Resolve: resolve-thread
Gating: no
Fallback-for: Claude Code
Quota-check: None.
Instructions: None.

Claude Code is the primary reviewer; Codex is its fallback (see `Fallback-for:`).

## Coding standards

docs/contributing/coding-standards.md

## Verification

### web-e2e

Proves: the web app signs in through the local Supabase Auth, syncs through the local PowerSync service and the backend, and renders Preferences, end to end in Chromium at desktop size and at two phone sizes (iPhone and Pixel profiles, still Chromium); and the kit page (/kit), with its Sheet and Menu open, matches its committed screenshots in light and dark at phone and desktop widths and passes an axe scan with no violations
Applies when: the change touches what the browser flow runs through: app screens, the kit (apps/app/src/core/ui), navigation or the sync client in apps/app, the backend's /v1 routes or auth, PowerSync sync rules or service config, the local Supabase config or a migration, the app's Expo build config (app.json, metro.config.js), the root scripts that start the stack, the e2e suite or its baselines (e2e/), or a bump of a package the app, the backend or the e2e suite depends on
Run: pnpm e2e
Needs: Supabase local (`pnpm exec supabase status` exits 0; start it with `pnpm db:start`), PowerSync local (`curl -fs http://127.0.0.1:8080/probes/liveness`; start it with `pnpm sync:start`), Chromium (`pnpm exec playwright install chromium`)
Without it: hand-off
Also proven by CI: None.
Claims to probe: PowerSync sync-rule and client API shapes, and Supabase Auth session behaviour, against the installed majors before building on them
Timebox: 15 minutes
Paths: apps/**, e2e/**, powersync/**, supabase/**, package.json, pnpm-lock.yaml, pnpm-workspace.yaml
Screenshots: the signed-in app's screens the specs reach, at desktop size (`chromium-`) and phone size (`iphone-`, `pixel-`)

CI's `web-e2e` job also runs this on a PR, as `## CI` says. `Also proven by CI:` stays `None.` because ship defers a verification only to a leg, and `web-e2e` is not one.

## Versioning and changelog

Tooling: none
Reads: None.
In-PR requirement: None.
Subject constraints: None.

## PR

Template: .github/pull_request_template.md
Body-check: None.
Merge-gate ruler: super-agent

## Public surface

Default.

## Triage

File as an issue labelled `needs-triage`.

An issue labelled `needs-design` is never shipped ([the design gate](triage-labels.md#design-gate)). A screen PR builds from the Approved page the screen's row in `docs/design/screens.md` links.

## Docs sync

Targets: README.md, GLOSSARY.md, docs/adr/, docs/runbook.md
Agent-facing: docs/agents/, .claude/skills/, CLAUDE.md

## Current docs

Sources: context7
Pinned: expo@58, react-native@0.88, typescript@7, vitest@5, pg-boss@12, @powersync/react-native@2, @powersync/web@2, @powersync/common@2, @powersync/react@2, @supabase/supabase-js@2

## Cloud lane

PR cap: 3
Sandbox merge: no
Bootstrap: scripts/cloud-ship-bootstrap.sh

# Harness profile

Schema: 4

Written by `/setup-harness`, which reads it back on a re-run. Facts sit on `Label:` lines; prose under a heading is yours and nothing parses it. A budget override reads `override <N>s: <reason>`.

## Claude Code

Floor: 2.1.277

## Check entry point

Location: scripts/check.sh

apps/app runs three tools the backend does not: Vitest as the tests of its `scripts/check.sh` row, and dependency-cruiser (ADR 0013's import rules) and ESLint (only `core/api` calls `fetch`, and screen text goes through `useI18n`'s `t`) as pre-commit hooks, which the commit and `full` rungs reach through the runner. The `edit` rung skips both (`SKIP=` in `EDIT_RUN`), since linting the whole app took 6 to 7 s against its 5 s budget, and the app's `turn` row runs them after its typecheck instead. The hooks lint the whole app, not the changed files: dependency-cruiser because the import rules read the whole module graph, and ESLint because it runs from `apps/app`, where the repo-root paths pre-commit passes do not resolve. ESLint fits the app alone: it pins TypeScript ~6.0.3, inside typescript-eslint's range, where the backend's 7.0.2 is not.

## Budgets

Edit: default
Turn: default
Commit: default
Full: default
Cloud setup: default

## Cloud

Verdict: cloud-first
Setup: .claude/hooks/cloud-setup.sh
Allowlist: None.
Proof: 79cd4dc51828d3cc61d6a20f8435380a0f919da1

## Secrets

Scanner: gitleaks

## Excluded

Excluded: None.

## Roots

Root: None.

## Local-only

Local-only: e2e-e2e: needs the local Supabase and PowerSync stack, which the cloud setup does not start

## Declined

Declined: ESLint in apps/backend: typescript-eslint requires typescript <6.1.0 and apps/backend pins 7.0.2
Declined: shfmt: every tracked shell script is written by setup-harness or setup-skills; shfmt would rewrite all 5 (859 lines) and the next skills refresh would undo it

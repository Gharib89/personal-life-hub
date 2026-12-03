# Harness profile

Schema: 3

Written by `/setup-harness`, which reads it back on a re-run. Facts sit on `Label:` lines; prose under a heading is yours and nothing parses it. A budget override reads `override <N>s: <reason>`.

## Claude Code

Floor: 2.1.277

## Check entry point

Location: scripts/check.sh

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
Proof: b6404789d0e74de8850fbccafe0dafc7346ec48d

## Excluded

Excluded: None.

## Roots

Root: None.

## Local-only

Local-only: None.

## App checks

apps/app adds three tools, all pinned dev dependencies of the app: Vitest (its turn row's tests, `src/**/tests/`), dependency-cruiser (`.dependency-cruiser.cjs`, ADR 0013's import rules) and ESLint with typescript-eslint (`eslint.config.mjs`, only `core/api` calls `fetch`). The last two run as the `app-boundaries` and `app-eslint` pre-commit hooks over the whole app, so the `edit` and `full` rungs run them through the runner. ESLint fits here because the app pins TypeScript ~6.0.3, inside typescript-eslint's range.

## Declined

Declined: ESLint in apps/backend: typescript-eslint requires typescript <6.1.0 and apps/backend pins 7.0.2
Declined: shfmt: every tracked shell script is written by setup-harness or setup-skills; shfmt would rewrite all 5 (859 lines) and the next skills refresh would undo it

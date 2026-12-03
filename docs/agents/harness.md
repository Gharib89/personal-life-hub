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

## Declined

Declined: ESLint: typescript-eslint requires typescript <6.1.0 and apps/backend pins 7.0.2
Declined: shfmt: no Go toolchain on the owner's machine, so every .sh edit would answer unavailable

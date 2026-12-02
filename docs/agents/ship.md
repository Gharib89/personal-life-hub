# Ship profile

Schema: 5

Every repo-specific fact `/ship-run` needs, one section per axis. Fourteen `##` headings, always present and in this order; a defaulted axis reads `None.` or `Default.` under its own heading. Facts sit on `Label:` lines and nowhere else, and the prose under a heading explains them. The `Schema:` line above is the profile schema `ship-run` checks at preflight; only a `setup-skills` re-run moves it.

## Host

Host: github

## Worktree

Carry: None.
Bootstrap: None.

The gitignored paths (`.claude/worktrees/`, `.playwright-mcp/`, `raw/`) are scratch and research material, not config a worktree needs.

## Local gate

Location: scripts/local-gate.sh
Small node: there are no tests; the small lane takes the path of the changed document, run through `prek run --files <path>` (prettier and markdownlint), e.g. `docs/adr/0012-the-backend-reads-time-through-a-clock-port.md`
Tripwires: None.

The gate runs `scripts/check.sh full` (the harness) plus the `secrets` gate (gitleaks over base..HEAD).

## CI

Legs: None.
No-checks legal: yes, the repo has no pull_request workflow, so a PR never reports checks
Push policy: Default.

`.github/workflows/claude-review.yml` runs on `issue_comment`, not `pull_request`: it is a reviewer, not a leg.

## Reviewers

Self-review cap: 3

### Claude Code

Login: claude[bot]
Trigger: on-request
Request: comment @claude
Workflow: .github/workflows/claude-review.yml
Cap: 2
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

Claude Code is the primary reviewer. Codex stands in for it only when Claude exits not reviewed, is capped with findings, or stops not landed.

## Coding standards

docs/contributing/coding-standards.md

## Verification

None.

Nothing in the repo talks to a real system yet: it holds the glossary and ADRs. Re-run `/setup-skills` when app code lands.

## Versioning and changelog

Tooling: none
Reads: None.
In-PR requirement: None.
Subject constraints: None.

## PR

Template: .github/pull_request_template.md
Body-check: None.

## Public surface

Default.

## Triage

File as an issue labelled `needs-triage`.

## Docs sync

Targets: GLOSSARY.md, docs/adr/
Agent-facing: docs/agents/, .claude/skills/, CLAUDE.md

## Current docs

Sources: context7
Pinned: None.

## Cloud lane

PR cap: 3
Sandbox merge: no
Bootstrap: scripts/cloud-ship-bootstrap.sh

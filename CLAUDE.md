# personal-life-hub

## Agent skills

### Issue tracker

Issues live in GitHub Issues for Gharib89/personal-life-hub, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, plus this repo's `needs-design`, the design gate on any issue that adds or changes a screen. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Harness

`scripts/check.sh` is this repo's check entry point, with rungs `edit <file>...`, `turn` and `full`: its header says what each runs and what it prints. Hooks in `.claude/settings.json` run `edit` after every Edit or Write and `turn` at every stop, and the pre-commit runner is the commit rung. Harness profile: `docs/agents/harness.md`. Re-run `/setup-harness` after adding a stack, a member or a tool.

### Run the app

`/run-personal-life-hub` starts the backend, the web app and the Android development build from this checkout, main or a branch, and signs in for a screenshot. This repo owns it: edit its `SKILL.md` here and its scripts in `scripts/run-app/`.

### Design a screen

`/design-screen <issue>` draws a `needs-design` issue's page on the Morrow · Screens canvas, refines it with the team, and registers it in `docs/design/screens.md` once a team member approves it. This repo owns it: edit its `SKILL.md` here.

### Ship

`/ship-run` drives one issue to a merge-ready PR. This repo's ship profile: `docs/agents/ship.md`. Without that file ship refuses: run `/setup-skills`. A `needs-design` issue is never shipped, and a screen PR builds from the Approved page the screen's row in `docs/design/screens.md` links.

Every skill under `.claude/skills/` except `run-personal-life-hub` and `design-screen` is a derived copy, changed at its source and refreshed here; `skills-lock.json` records each one's source. `ship-run`, `cloud-ship`, `setup-skills`, `update-skills` and any other skill the lock records from `Gharib89/skills` come from it; the skills ship and setup-skills compose come from `mattpocock/skills`, `upstash/context7` and `humanlayer/skills`, each at the pin of the skill that composes it. `/update-skills` refreshes them all in one PR. Each install line installs for Claude Code and Codex: `.agents/skills`, where Codex reads skills, is a tracked link to `.claude/skills`, so commit only `.claude/skills/` and the link. The link line fails when `.agents/skills` is a real folder: move its skills into `.claude/skills` and remove it first. By hand, refresh a skill by re-running its install line at project scope, without `-g`. Ship's refresh chains its preflight, so a profile the refreshed ship no longer reads is reported now, not on the next `/ship-run`: `mkdir -p .claude/skills .agents && { [ -e .agents/skills ] || ln -s ../.claude/skills .agents/skills; } && [ "$(readlink .agents/skills)" = ../.claude/skills ] && flags=$(jq -er '[.skills | to_entries[] | select(.value.source | ascii_downcase == "gharib89/skills") | .key | select(. != "ship")] + ["ship-run", "cloud-ship", "setup-skills", "update-skills"] | unique | map("--skill " + @sh) | join(" ")' skills-lock.json) && eval "npx skills@1.8.1 add Gharib89/skills $flags --agent claude-code codex -y" && .claude/skills/ship-run/scripts/preflight.sh none`.

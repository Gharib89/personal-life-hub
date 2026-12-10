#!/usr/bin/env bash
# .claude/hooks/cloud-setup.sh: this repo's cloud setup, written by
# setup-harness. On a cloud-first repo, a `SessionStart` hook in
# .claude/settings.json runs it in every Claude Code on the web session, on
# start and on resume, so every tool scripts/check.sh runs is installed before
# the session's first edit.
#
#   .claude/hooks/cloud-setup.sh [--local]
#   --local runs the same steps outside a cloud session: the local install
#   check.sh names when a check's tool is missing on this machine.
#
# stdout: one line, `harness cloud setup: ok` or `harness cloud setup: FAILED
#         <step>`, because a failed or timed-out SessionStart never stops the
#         session and this line is the session's only sign of it
# stderr: each step's own output
# exit:   0 ok, or not a cloud session and no --local · 1 a step failed
#
# Idempotent: a resumed session keeps its disk and runs this again, so a step
# whose done test passes is skipped and the second run is a fast no-op. Only
# routes the cloud sandbox's network passes belong here (apt, the package
# registries), or a host the environment's Custom allowlist admits (the harness
# profile's `Allowlist:`). A local-only repo's copy has no `SessionStart` entry,
# so only a --local run starts it.
set -uo pipefail
[ "${1:-}" = --local ] || [ "${CLAUDE_CODE_REMOTE:-}" = true ] || exit 0

# shellcheck disable=SC2016 # each step's own bash -c expands STEPS below
# >>> setup-harness configuration
# One step per line, run in order from the repo root:
#   <name>|<done test>|<command>
# The name and the done test carry no `|`; the command may. A step whose done
# test passes is skipped; one with no done test always runs, so its command
# must itself be a fast no-op when there is nothing to do (`uv sync --frozen`).
# After the command runs the done test must pass.
# The postgres row's port done test is this repo's own (#112): it reuses a
# stack already listening on 54322. Keep it on a /setup-harness re-run.
STEPS='actionlint|v=v1.7.12; [[ " $(actionlint --version 2>&1) " == *[!0-9.]${v#v}[!0-9.-]* ]]|if command -v go >/dev/null; then GOBIN="$HOME/.local/bin" go install github.com/rhysd/actionlint/cmd/actionlint@v1.7.12; else .claude/hooks/install-release.sh actionlint v1.7.12; fi
gitleaks|v=v8.30.1; [[ " $(gitleaks version 2>&1) " == *[!0-9.]${v#v}[!0-9.-]* ]] && exit 0; [[ "$(go version -m "$(command -v gitleaks)" 2>&1) " == *gitleaks/v8[[:space:]]v8.30.1[[:space:]]* ]]|if command -v go >/dev/null; then GOBIN="$HOME/.local/bin" go install github.com/zricethezav/gitleaks/v8@v8.30.1; else .claude/hooks/install-release.sh gitleaks v8.30.1; fi
zizmor|[[ " $(zizmor --version 2>&1) " == *[!0-9.]1.33.1[!0-9.-]* ]]|uv tool install zizmor==1.33.1
prek|[[ " $(prek --version 2>&1) " == *[!0-9.]0.6.0[!0-9.-]* ]]|uv tool install prek==0.6.0
deps||scripts/check.sh deps
prek-hooks||prek install --prepare-hooks --allow-missing-config
dockerd|docker info|setsid -f dockerd >"${TMPDIR:-/tmp}/dockerd.log" 2>&1 </dev/null; for i in $(seq 60); do docker info >/dev/null 2>&1 && exit 0; sleep 1; done; exit 1
postgres-image|docker image inspect postgres@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9|docker pull postgres:17.12@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9
shellcheck-image|docker image inspect koalaman/shellcheck@sha256:58f379f5dc85dd049c9795f66706745f7cf9c8638f5149f4a5b87c0d42de4149|docker pull koalaman/shellcheck:v0.12.0@sha256:58f379f5dc85dd049c9795f66706745f7cf9c8638f5149f4a5b87c0d42de4149
hadolint-image|docker image inspect hadolint/hadolint@sha256:32dac94127fd60b7b7e3fbfc65e1383b9b5e25c9bfd7b8536de7a539fe68a12d|docker pull hadolint/hadolint:v2.15.1@sha256:32dac94127fd60b7b7e3fbfc65e1383b9b5e25c9bfd7b8536de7a539fe68a12d
postgres|: </dev/tcp/127.0.0.1/54322|docker rm -f hub-test-postgres >/dev/null 2>&1; docker run -d --name hub-test-postgres -e POSTGRES_PASSWORD=postgres -p 127.0.0.1:54322:5432 postgres:17.12@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9 && for i in $(seq 60); do docker exec hub-test-postgres pg_isready -h 127.0.0.1 -U postgres -q && exit 0; sleep 1; done; exit 1
browsers-e2e|cd e2e && n=0 && for p in $(pnpm exec playwright install --dry-run chromium); do case $p in /*) if [ ! -e "$p/INSTALLATION_COMPLETE" ]; then exit 1; fi; n=1 ;; esac; done; [ $n = 1 ]|cd e2e && v=$(pnpm exec playwright --version) && c=$(docker create mcr.microsoft.com/playwright:v${v##* }-noble) && for p in $(pnpm exec playwright install --dry-run chromium); do case $p in /*) docker cp "$c:/ms-playwright/${p##*/}" "${p%/*}/" || { docker rm "$c"; exit 1; } ;; esac; done && docker rm "$c"'
# <<< setup-harness configuration
: "${STEPS=}"

root=$(git -C "$(dirname "$0")" rev-parse --show-toplevel 2>/dev/null) \
  || { echo "harness cloud setup: FAILED repo root"; exit 1; }
cd "$root" || { echo "harness cloud setup: FAILED repo root"; exit 1; }

while IFS='|' read -r name done_test cmd; do
  [ -n "$name" ] || continue
  if [ -n "$done_test" ] && bash -c "$done_test" >/dev/null 2>&1 </dev/null; then continue; fi
  if ! bash -c "$cmd" >&2 </dev/null \
    || { [ -n "$done_test" ] && ! bash -c "$done_test" >/dev/null 2>&1 </dev/null; }; then
    echo "harness cloud setup: FAILED $name"
    exit 1
  fi
done <<EOF
$STEPS
EOF
echo "harness cloud setup: ok"

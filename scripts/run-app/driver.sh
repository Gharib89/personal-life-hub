#!/usr/bin/env bash
# Driver for running Morrow locally: the stack, the backend, Metro (web and
# Android share one), the Android build, and a signed-in web screenshot.
# One run per machine: the ports (54321, 54322, 8080, 8787, 8081) are global.
# Usage: driver.sh <command> [args]; `driver.sh help` lists the commands.
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
STATE=${MORROW_RUN_STATE:-${XDG_RUNTIME_DIR:-/tmp}/morrow-run}
mkdir -p "$STATE"
# The repo's main checkout, even when this script runs from a worktree.
MAIN=$(dirname "$(git -C "$HERE" rev-parse --path-format=absolute --git-common-dir)")

say() { printf '[driver] %s\n' "$*" >&2; }
die() { say "error: $*"; exit 1; }
listening() { grep -q LISTEN <<<"$(ss -ltn "sport = :$1")"; }

# The checkout every command runs from: set by `checkout`, else this script's own.
src() {
  if [ -f "$STATE/src" ]; then cat "$STATE/src"
  else git -C "$HERE" rev-parse --show-toplevel; fi
}

wait_http() { # url seconds [accepted codes regex]
  local url=$1 secs=$2 ok=${3:-'^[23]'} code
  for _ in $(seq "$secs"); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "$url" || true)
    [[ $code =~ $ok ]] && return 0
    sleep 1
  done
  die "$url did not answer within ${secs}s (last code $code)"
}

# Start a long-running process detached: its own session (so `down` kills the whole
# group), output to $STATE/<name>.log, and no fd shared with the caller (an
# inherited stdout keeps a `driver.sh up | tail` pipe open forever).
bg() { # name dir cmd...
  local name=$1 dir=$2; shift 2
  (cd "$dir" && exec setsid "$@" > "$STATE/$name.log" 2>&1 < /dev/null) &
  echo $! > "$STATE/$name.pid"
}

# After start-up, prove the listener on <port> is ours: `bg` made <name>'s pid a
# session leader, so the listener's session id must equal it. Another session's
# `pnpm e2e` starts its own backend and web on the same ports, and wins a race
# silently (ours dies with EADDRINUSE while curl still gets answers).
own_port() { # name port
  local pid sid; pid=$(cat "$STATE/$1.pid")
  # `|| true`: a listener ss cannot name (another user's) leaves sid empty, and the die
  # below must still explain it instead of set -e ending the script silently.
  sid=$(ps -o sid= -p "$(ss -ltnpH "sport = :$2" | grep -o 'pid=[0-9]*' | head -n 1 | cut -d= -f2)" 2>/dev/null | tr -d ' ' || true)
  [ "$sid" = "$pid" ] || die "$1 lost port $2 to another process: $(ss -ltnpH "sport = :$2"); see $STATE/$1.log"
}

stop_pid() { # name
  local f="$STATE/$1.pid"
  [ -f "$f" ] || return 0
  local pid; pid=$(cat "$f")
  # setsid made the process a group leader: kill the group (pnpm, node, expo children).
  kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
  for _ in $(seq 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
  rm -f "$f"
}

cmd_checkout() { # [ref]
  local ref=${1:-}
  if [ -z "$ref" ]; then
    git -C "$HERE" rev-parse --show-toplevel > "$STATE/src"
    (cd "$(cat "$STATE/src")" && pnpm install --frozen-lockfile --reporter=silent)
    say "source: $(cat "$STATE/src") ($(git -C "$(cat "$STATE/src")" rev-parse --abbrev-ref HEAD))"
    return
  fi
  # A bare number is a pull request: GitHub serves its head at pull/<n>/head.
  local remote=$ref slug=${ref//\//-}
  [[ $ref =~ ^[0-9]+$ ]] && remote=pull/$ref/head slug=pr-$ref
  local wt="$MAIN/.claude/worktrees/run-$slug"
  git -C "$MAIN" fetch -q origin "$remote"
  # FETCH_HEAD is per worktree: resolve it in the main checkout, pass the sha.
  local sha; sha=$(git -C "$MAIN" rev-parse FETCH_HEAD)
  if [ -d "$wt" ]; then
    [ -z "$(git -C "$wt" status --porcelain)" ] || die "$wt has local changes; commit or remove them first"
    git -C "$wt" checkout -q --detach "$sha"
  else
    git -C "$MAIN" worktree add -q --detach "$wt" "$sha"
  fi
  (cd "$wt" && pnpm install --frozen-lockfile --reporter=silent)
  echo "$wt" > "$STATE/src"
  say "source: $wt (origin $remote @ $(git -C "$wt" rev-parse --short HEAD), worktree run-$slug)"
}

cmd_stack() { # [--migrate]
  local s; s=$(src)
  if listening 54321; then say "supabase already up"
  else (cd "$s" && pnpm db:start); fi
  if listening 8080; then say "powersync already up"
  else (cd "$s" && pnpm sync:start); fi
  if [ "${1:-}" = --migrate ]; then
    (cd "$s" && pnpm exec supabase migration up)
  fi
}

cmd_backend() { # [--fixed-clock ISO]
  local s env=(); s=$(src)
  if [ "${1:-}" = --fixed-clock ]; then
    [ -n "${2:-}" ] || die "--fixed-clock needs an ISO instant, e.g. 2026-12-03T07:00:00.000Z"
    env=(HUB_CLOCK_FIXED_AT="$2")
  fi
  stop_pid backend
  listening 8787 && die "port 8787 is taken by a process this driver did not start: $(ss -ltnpH 'sport = :8787')"
  bg backend "$s/apps/backend" env "${env[@]}" node src/main.ts
  # /v1 answers 401 without a token: that means up.
  wait_http http://127.0.0.1:8787/v1/account 30 '^(2|3|401)'
  own_port backend 8787
  say "backend up on 8787 (log $STATE/backend.log)"
}

cmd_metro() {
  local s; s=$(src); stop_pid metro
  listening 8081 && die "port 8081 is taken by a process this driver did not start: $(ss -ltnpH 'sport = :8081')"
  # CI=1: no interactive prompts, no browser opened. One Metro serves web and Android.
  bg metro "$s/apps/app" env CI=1 pnpm exec expo start --port 8081
  wait_http http://localhost:8081 120
  own_port metro 8081
  say "metro up: web at http://localhost:8081 (log $STATE/metro.log)"
}

cmd_web_shot() { # [out.png]
  local out=${1:-$STATE/web.png}
  (cd "$(src)" && node "$HERE/web-shot.mjs" "$out")
}

cmd_android() { # [avd]
  local s avd; s=$(src); avd=${1:-hub}
  if ! grep -qE '\s(device)$' <<<"$(adb devices)"; then
    say "no device attached; booting AVD $avd"
    bg emulator "$s" "$ANDROID_HOME/emulator/emulator" -avd "$avd" -no-snapshot-save
    adb wait-for-device
    until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
  fi
  for port in 8081 54321 8080 8787; do adb reverse tcp:$port tcp:$port > /dev/null; done
  listening 8081 || cmd_metro
  # --no-bundler: the Metro on 8081 serves the bundle (it refuses --port alongside). Builds, installs, opens.
  (cd "$s/apps/app" && CI=1 pnpm exec expo run:android --no-bundler)
  say "app installed and opened on $(adb devices | awk 'NR==2{print $1}')"
}

cmd_status() {
  say "source: $(src)"
  for p in 54321:supabase 8080:powersync 8787:backend 8081:metro; do
    if listening "${p%%:*}"; then say "${p#*:} up (:${p%%:*})"; else say "${p#*:} down (:${p%%:*})"; fi
  done
  adb devices | sed -n '2,$p' | grep . | sed 's/^/[driver] device /' >&2 || say "no android device"
}

cmd_down() { # Docker (Supabase, PowerSync) and the emulator stay up: other sessions share them.
  stop_pid metro; stop_pid backend
  rm -f "$STATE/src"
  say "stopped"
}

usage() {
  sed -n '2,5p' "$0"
  echo 'commands: checkout [ref] | stack [--migrate] | backend [--fixed-clock ISO] | metro | web-shot [out.png] | android [avd] | up [ref] | status | down'
}

case "${1:-help}" in
  checkout) shift; cmd_checkout "$@" ;;
  stack) shift; cmd_stack "$@" ;;
  backend) shift; cmd_backend "$@" ;;
  metro|web) shift; cmd_metro "$@" ;;
  web-shot) shift; cmd_web_shot "$@" ;;
  android) shift; cmd_android "$@" ;;
  up) shift; cmd_checkout "${1:-}"; cmd_stack; cmd_backend; cmd_metro ;;
  status) cmd_status ;;
  down) cmd_down ;;
  help|-h|--help) usage ;;
  *) usage >&2; die "unknown command: $1" ;;
esac

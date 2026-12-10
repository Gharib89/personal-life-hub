#!/usr/bin/env bash
# Local gate over the harness: the repo's `check.sh full`, plus the gates only
# Ship needs. Written by setup-skills where the repo has a harness profile
# (docs/agents/harness.md); owned by the repo from here.
#
#   scripts/local-gate.sh [--small <node>] [--base <ref>]
#   --help or -h prints that usage line and exits 0, before any check runs.
#
# Contract (ship's local-gate contract, the same in every repo):
#   stdout: one JSON object, {"verdict","base","lane","gates":{<name>:<status>}}
#   stderr: a failing gate's last 40 log lines, the last 40 lines of
#           check.sh's own stderr unless check.sh answered a clean pass, and
#           one line per missing prerequisite naming it and, where there is
#           one, the command that fixes it (the database's migrations are
#           checked only once the tools and the database itself are present
#           and the deps install has passed)
#   exit:   0 every gate passed · 1 a gate failed · 2 tooling, a missing
#           prerequisite among it: stdout is then {"error"} naming the first
#   gate status: pass | fail | deferred-to-ci | unavailable
#   verdict: pass | fail | unavailable; fail wins over unavailable
#   `secrets` is required in every lane. Base defaults to origin/HEAD.
#
# check.sh owns every check it runs, each one a gate of the same name here. This
# file owns only what check.sh cannot know: `secrets` over base..HEAD, `deps`,
# checks relative to the base, the small-lane node and `deferred-to-ci` marks.
# Bash 3.2 plus jq, so it runs on a stock macOS bash.
set -uo pipefail

small="" base=""
while [ $# -gt 0 ]; do
  case $1 in
    --small) [ $# -ge 2 ] || { printf '{"error":"--small needs a test node"}\n'; exit 2; }; small=$2; shift 2 ;;
    --base)  [ $# -ge 2 ] || { printf '{"error":"--base needs a ref"}\n'; exit 2; }; base=$2; shift 2 ;;
    -h|--help) echo 'usage: scripts/local-gate.sh [--small <node>] [--base <ref>]'; exit 0 ;;
    *) printf '{"error":"unknown flag: %s"}\n' "$1"; exit 2 ;;
  esac
done
command -v jq >/dev/null || { echo '{"error":"jq not installed"}'; exit 2; }
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || { echo '{"error":"not inside a git checkout"}'; exit 2; }
if [ -z "$base" ]; then
  base=$(git symbolic-ref -q refs/remotes/origin/HEAD 2>/dev/null) \
    || { echo '{"error":"cannot resolve origin/HEAD; run git remote set-head origin -a or pass --base"}'; exit 2; }
  base=${base#refs/remotes/}
fi
# gitleaks given a range it cannot resolve scans nothing and exits 0, so an
# unresolvable base would read as a `secrets` pass.
git rev-parse --verify -q "$base^{commit}" >/dev/null \
  || { jq -cn --arg b "$base" '{error: "base \($b) is not a commit; fetch it or pass --base <ref>"}'; exit 2; }
lane=full; [ -z "$small" ] || lane=small

log=$(mktemp) err=$(mktemp) deps_log=$(mktemp); trap 'rm -f "$log" "$err" "$deps_log"' EXIT

# --- prerequisites -------------------------------------------------------------
# Checked before any gate is written, so a machine missing one learns which and
# how to fix it instead of reading a test gate's log tail. Each missing one
# prints a line naming its fix; the first is the {"error"}. No tool is
# installed and no service started; the deps install after the tool checks is
# the one install that runs before the gates.
first=""
need() {   # need <what is missing> [<the command that fixes it>]
  local line="$1${2:+: run $2}"
  echo "prerequisite missing: $line" >&2
  [ -n "$first" ] || first=$line
}
prereq_exit() {
  [ -z "$first" ] || { jq -cn --arg e "prerequisite missing: $first" '{error: $e}'; exit 2; }
}
# The cloud setup's rows are the one place these tools' pins, done tests and
# install commands live; its configuration block only assigns STEPS. A row
# missing from it is an error, not a pass.
STEPS=""
eval "$(sed -n '/^# >>> setup-harness configuration/,/^# <<< setup-harness configuration/p' .claude/hooks/cloud-setup.sh)"
for name in actionlint gitleaks zizmor; do
  case $'\n'"$STEPS" in *$'\n'"$name|"*) ;; *)
    jq -cn --arg n "$name" '{error: ".claude/hooks/cloud-setup.sh has no \($n) row for the local gate to check"}'; exit 2 ;;
  esac
done
pnpm_pin=$(jq -r '.packageManager // "" | select(startswith("pnpm@")) | ltrimstr("pnpm@") | sub("\\+.*"; "")' package.json)
[ -z "$pnpm_pin" ] || [ "$(pnpm --version 2>/dev/null)" = "$pnpm_pin" ] \
  || need "pnpm $pnpm_pin, the root package.json's packageManager" "npm install -g pnpm@$pnpm_pin"
while IFS='|' read -r name done_test cmd; do
  case $name in
    actionlint | gitleaks | zizmor)
      bash -c "$done_test" >/dev/null 2>&1 </dev/null || need "$name at the version .claude/hooks/cloud-setup.sh pins" "$cmd" ;;
  esac
done <<EOF
$STEPS
EOF
# The database the backend tests use: TEST_DATABASE_URL, else the local
# Supabase's, which the root package.json's db:start script starts. Only that
# default is probed here; a TEST_DATABASE_URL may name any host or a socket,
# which the migrations check's pg connect reaches with its own timeout and
# cause. The small lane runs no backend test, so it needs no database.
db_local=127.0.0.1:54322
db_url=${TEST_DATABASE_URL:-postgresql://postgres:postgres@$db_local/postgres}
if [ "$lane" = full ] && [ -z "${TEST_DATABASE_URL:-}" ] && ! (: <"/dev/tcp/${db_local%:*}/${db_local#*:}") 2>/dev/null; then
  need "the local Supabase Postgres on $db_local" "pnpm db:start"
fi
prereq_exit

# Every lane installs: a fresh worktree has no dependencies yet. It runs here,
# its gate written in the gates below, because the migrations check reads the
# database through the backend's own pg; psql and the supabase CLI are not on
# PATH. The migrations checked are those the base and this checkout share: a
# branch's own new one need not be applied to the shared local database (the
# backend tests apply the tree's migrations to databases of their own), and
# one the base gained after this branch forked is one `migration up` from here
# cannot apply. A database with no supabase_migrations table is not
# Supabase's (the cloud setup's container), where nothing applies migrations.
scripts/check.sh deps >"$deps_log" 2>&1; deps_rc=$?
if [ "$lane" = full ] && [ "$deps_rc" -eq 0 ]; then
  # -z, so git quotes no file name; pipefail carries a failed listing out.
  if ! base_migrations=$(git ls-tree -z --name-only "$base" -- supabase/migrations/ 2>"$log" | tr '\0' '\n'); then
    need "the migrations of $base, unlistable: $(tail -n 1 "$log")"
  elif pending=$(cd apps/backend && DB_URL=$db_url MIGRATIONS=$base_migrations node -e '
    (async () => {
      const { readdirSync } = require("node:fs");
      const pg = require("pg");
      const tree = new Set(readdirSync("../../supabase/migrations"));
      const client = new pg.Client({ connectionString: process.env.DB_URL, connectionTimeoutMillis: 5000 });
      await client.connect();
      try {
        const { rows } = await client.query("select version from supabase_migrations.schema_migrations");
        const applied = new Set(rows.map((r) => r.version));
        // The version rule of scripts/migration-versions.mts, the file name up to its first underscore.
        for (const f of process.env.MIGRATIONS.split("\n").map((p) => p.split("/").pop()).filter((f) => f.endsWith(".sql") && tree.has(f)).sort()) {
          const version = /^(\d+)_/.exec(f)?.[1];
          if (version && !applied.has(version)) console.log(f);
        }
      } catch (e) {
        if (e.code !== "42P01") throw e;
      } finally {
        await client.end();
      }
    })().catch((e) => { console.error(String(e.message || e.code || e).split("\n")[0]); process.exit(1); });
  ' 2>"$log"); then
    [ -z "$pending" ] || need "every migration this checkout shares with $base applied to the local database ($(wc -l <<<"$pending" | tr -d ' ') not, first $(head -n 1 <<<"$pending"))" "pnpm exec supabase migration up"
  else
    need "the applied migrations of the local database, unreadable: $(tail -n 1 "$log")"
  fi
  prereq_exit
fi

gates='{}' checks='{}'
# A gate written twice keeps the worse status, so no later write can mask a failure.
# shellcheck disable=SC2016 # jq's own $a and $b
worse='def worse($a; $b): [$a // "pass", $b] | max_by({"pass": 0, "deferred-to-ci": 1, "unavailable": 2, "fail": 3}[.]);'
put()  { gates=$(jq -c --arg k "$1" --arg v "$2" "$worse"' .[$k] = worse(.[$k]; $v)' <<<"$gates"); }
record() { if [ "$2" -eq 0 ]; then put "$1" pass; else put "$1" fail; tail -n 40 "$3" >&2; fi; }   # record <name> <exit> <log>
run()  { local name=$1; shift; "$@" >"$log" 2>&1; record "$name" $? "$log"; }
mark() { put "$1" "$2"; }   # mark <name> deferred-to-ci|unavailable

# --- gates ---------------------------------------------------------------------
# secrets: required in every lane. Wired to the scanner setup-skills detected,
# which the prerequisites above found at its pin. Where the harness wires that
# scanner as a commit hook (`Scanner:` in its profile), this range scan stays:
# it is the backstop for what a staged scan never sees, a `--no-verify` commit,
# commits from before the hook, and a secret added then deleted on the branch.
run secrets gitleaks detect --no-banner --redact --log-opts="$base..HEAD"

# deps: installed with the prerequisites above, written here in its place.
record deps "$deps_rc" "$deps_log"
if [ "$lane" = small ]; then
  # The one node, run directly: check.sh has no rung for it. A backend test
  # file runs under Vitest in its member; any other node is a changed document.
  # shellcheck disable=SC2016 # "$1" expands in the child sh, not here
  case $small in
    apps/backend/test/*) run tests sh -c 'cd apps/backend && exec pnpm exec vitest run "$1"' _ "${small#apps/backend/}" ;;
    *) run tests prek run --files "$small" ;;
  esac
else
  # No CHECK_DEADLINE: `full` is measured only, and a deadline would have
  # check.sh skip whatever it had not reached.
  (unset CHECK_DEADLINE; exec scripts/check.sh full) >"$log" 2>"$err"; rc=$?
  # 0 to 3 all carry the one JSON line (2 is a check unavailable, 3 over
  # budget), so an unavailable tool still names its own check; a stdout outside
  # the contract (the usage path, not a git repo) leaves nothing to map, which
  # the jq guard catches. A status outside the gate vocabulary reads as
  # unavailable.
  if [ "$rc" -le 3 ] && parsed=$(jq -sce 'select(length == 1) | .[0].checks | objects
      | map_values(if . == "skipped" then "pass" elif . == "pass" or . == "fail" or . == "unavailable" then . else "unavailable" end)' \
      "$log" 2>/dev/null); then
    checks=$parsed
    [ "$rc" -eq 0 ] || tail -n 40 "$err" >&2
  else
    mark check unavailable
    tail -n 40 "$err" >&2
  fi
fi

# The repo's Ship-only gates go here: checks relative to "$base", and
# `mark <CI leg> deferred-to-ci` for what only CI can prove.
# --- end gates -----------------------------------------------------------------

# A name both report keeps the worse status, so neither side can mask a failure.
gates=$(jq -c --argjson c "$checks" "$worse"' reduce ($c | to_entries[]) as $e (.; .[$e.key] = worse(.[$e.key]; $e.value))' <<<"$gates")
verdict=$(jq -r 'if any(.[]; . == "fail") then "fail" elif any(.[]; . == "unavailable") then "unavailable" else "pass" end' <<<"$gates")
case $verdict in pass) rc=0 ;; fail) rc=1 ;; *) rc=2 ;; esac
jq -cn --arg v "$verdict" --arg b "$base" --arg l "$lane" --argjson g "$gates" \
  '{verdict: $v, base: $b, lane: $l, gates: $g}'
exit $rc

#!/usr/bin/env bash
# Deploys the demo stack on the VM (docs/runbook.md, Deploy). Run by the Deploy
# workflow over SSH, from the folder holding compose.yaml and the .env it wrote.
#
#   deploy.sh               pull, migrate, then bring the stack up
#   deploy.sh --no-migrate  the rollback: an older tag's migrations are a subset
#                           of what the database holds, so they are not re-run
#
# The migration runs as a one-shot service before `up`, and `set -e` stops the
# script at a failed migration, so the old containers keep running: `pull` only
# fetches images and replaces nothing.
set -euo pipefail
cd "$(dirname "$0")"

migrate=1
case ${1:-} in
  '') ;;
  --no-migrate) migrate=0 ;;
  *) echo "usage: deploy.sh [--no-migrate]" >&2; exit 2 ;;
esac
[ -f .env ] || { echo "deploy.sh: no .env beside compose.yaml; the Deploy workflow writes it" >&2; exit 2; }

compose() { docker compose --env-file .env "$@"; }
compose --profile migrate pull  # the migrate image too, so a pull failure stops before any change
if [ "$migrate" = 1 ]; then compose run --rm migrate; fi
compose up -d --remove-orphans

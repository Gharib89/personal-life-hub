#!/usr/bin/env bash
# Signs a throwaway User up on the local Supabase, signs in on the Android app
# through agent-device, waits for the dashboard and saves a screenshot.
# Usage: AD=<agent-device command from T3's device_open> android-signin.sh [out.png]
set -euo pipefail
: "${AD:?set AD to the agent-device path device_open returned}"
out=${1:-${XDG_RUNTIME_DIR:-/tmp}/morrow-run/android.png}
key=sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH # the local stack's publishable key
email="run-$(date +%s)-$RANDOM@example.com" pass="run-$RANDOM-$RANDOM-pass"

curl -sf -o /dev/null -X POST http://127.0.0.1:54321/auth/v1/signup \
  -H "apikey: $key" -H 'content-type: application/json' \
  -d "{\"email\":\"$email\",\"password\":\"$pass\"}"

"$AD" open com.itworx.morrow --relaunch > /dev/null
# A reinstall keeps app data, so the app may still be signed in from an earlier run.
if "$AD" wait 'id="module-calendar"' 15000 > /dev/null 2>&1; then
  "$AD" screenshot "$out" > /dev/null
  echo "already signed in (app data kept); screenshot $out"
  exit 0
fi
"$AD" wait 'id="auth-submit"' 60000 > /dev/null
# A field's label becomes its value once typed in, and each action expires the
# snapshot's refs: so take the Nth text-field ref from a fresh snapshot each time.
field() { "$AD" snapshot -i | grep '\[text-field\]' | sed -n "${1}p" | awk '{print $1}'; }
"$AD" fill "$(field 1)" "$email" > /dev/null
printf %s "$pass" | "$AD" fill "$(field 2)" --text-stdin > /dev/null
"$AD" press 'id="auth-submit"' > /dev/null
"$AD" wait 'id="module-calendar"' 60000 > /dev/null
"$AD" screenshot "$out" > /dev/null
echo "signed in as $email; screenshot $out"

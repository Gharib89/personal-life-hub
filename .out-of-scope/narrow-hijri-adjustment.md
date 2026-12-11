# Narrowing the Hijri Adjustment to one day either way

The **Hijri Adjustment** stays a shift of minus two to plus two days, as `GLOSSARY.md` defines it. The hub does not narrow it to one day either way.

## Why this is out of scope

The Adjustment exists to match the hijri date the User's own country announces. Countries that follow a local moon sighting can be two days away from a calculated calendar such as Umm al-Qura, so a one-day range would leave those Users with a wrong date and no setting to fix it.

Narrowing would also cost a migration for no gain to anyone else. Stored values of plus or minus two would have to be clamped or rewritten, and the backend check (`apps/backend/src/changes.ts`, reason `invalid_hijri_adjustment`) would reject what devices already hold.

The mismatch that raised the question came from the Approved Preferences page, which draws only -1, None and +1. ADR 0018 makes the repo canonical over the design pages, so the page follows the domain: the Preferences form offers all five values (-2, -1, None, +1, +2).

## Prior requests

- #196: "Narrow the Hijri Adjustment domain to one day either way?"

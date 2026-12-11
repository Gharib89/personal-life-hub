# A queued change carries the version it was made against, and a rule failure is parked on the device

Every change a device uploads through PowerSync carries the version of the Item it was made against. When the hub has moved on since because the Connected Account changed the Item, the write API records a Sync Conflict instead of applying the change. When the change breaks a business rule (its container was deleted on another device, a Microsoft Calendar keeps only one Reminder), the write API answers with a distinct rejection, and the device completes that upload transaction and keeps the change as a Rejected Change, with its reason, for the User to fix and resend or discard. Transient errors (no network, a backend fault) are thrown back to PowerSync, which retries in order.

We chose this because BR-10 forbids discarding a change and BR-12 forbids dropping one silently, while PowerSync uploads one transaction at a time: retrying a change that can never succeed would hold every later change behind it. Parking it keeps it visible and lets the rest through. The version is needed because the backend often pulls an account's edit before an offline phone reconnects; without it the write API cannot tell an offline edit from a fresh one and would overwrite the account's edit, which the provider's own `412` cannot catch, since the hub already holds the newest version.

## Considered Options

- **Retry a rejected change until accepted**: rejected, since one bad change freezes the device's queue.
- **Accept every change and park failures in a server table synced to every device**: rejected, since one device's broken change would appear everywhere and blur which writes really landed.
- **Last write wins in the hub**: rejected, since it silently loses the account's edit.

## Consequences

- The write API distinguishes three answers: applied, Sync Conflict, and rejected with a reason. A rejection is never used for a transient fault.
- A change the device sends again after the write API applied it (the app died before PowerSync marked the upload complete) still carries its old base. Each change carries a change id, the device's PowerSync client id joined with the queue entry's id, and the write API records each applied change id per User with the version it produced, so a repeat is answered as applied with that version and writes nothing, never as a Sync Conflict.
- A change that creates an Item carries no base: the write API creates it at version 1, the version the device gave it, and answers `already_exists` rather than overwrite an Item with the same id.
- A change that deletes an Item carries its base like an edit, so a delete made against an older version is a Sync Conflict, not a silent loss of the newer edit. The write API takes deletes only for a table whose spec opts in to them, and answers any other with `unsupported_op`.
- Creating the first **Saved Location** also fills the empty **Default Location** without bumping the Preferences version: no device made that change, so a Preferences change queued against the device's copy still applies, and one that sets the Default replaces the fill.
- A stale base caused by another of the User's devices is a Sync Conflict too, on Local and Synced Items alike, resolved on the same screen; nothing is last-write-wins.
- Later changes to an Item with a Rejected Change join it rather than being uploaded, since they rest on a change the hub does not have.
- Rejected Changes are device-local, so signing out lists them before the device's store is cleared.

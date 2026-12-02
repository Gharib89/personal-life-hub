# The hub commits an edit first and pushes it to the account from an outbox

A change the User makes to a synced Item is committed in the hub's Postgres together with an outbox row in one transaction, and a background job, one per Connected Account, pushes the outbox rows to Microsoft or Google in order. The write API never calls the provider. So the hub can briefly show a change the account does not have yet, and the account learns of it seconds later, or after an outage ends.

We chose this because BR-10 requires a failed synchronisation to keep the change queued, never discarded: the outbox row is that queue, and a provider outage never stalls the device's upload queue behind it. One job per account also keeps writes in order and inside Microsoft's limit of four concurrent requests per mailbox.

## Considered Options

- **The write API calls the provider before committing**: rejected. A provider error would fail the device's upload, and PowerSync retries uploads in order, so one unreachable account would block every later change from that device, local ones included.
- **Outbox plus an immediate inline push attempt**: rejected as two code paths for one write, for a gain of a few seconds.

## Consequences

- A push conflict (`412` on a conditional write) or a change found on pull while an outbox row is pending becomes a Sync Conflict, detected by comparing synced content against the last-synced baseline, not by version markers alone.
- Pulls are triggered by webhook hints, a 15-minute schedule per Connected Account, and the User's Sync now; the schedule catches hints the providers drop.

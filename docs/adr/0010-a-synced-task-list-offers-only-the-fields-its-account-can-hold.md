# A Synced Task List offers only the Task fields its account can hold

A hub Task has fields its providers' task lists lack. Google Tasks has no priority or recurrence, and neither Google Tasks nor Microsoft To Do keeps the time of a due date (Google by its docs; To Do by the team's probe on 2026-12-02, which found the time dropped on create and on edit). Neither has an Effort. So a Task in a Synced Task List offers only the fields its account can hold, and the hub hides the rest there instead of keeping them on its own side. Today that means no priority, recurrence, due time or Effort in a Google list, and no due time or Effort in a To Do list.

A reader will see the hub show fewer fields on a synced Task than on a local one and may want to "fix" it by storing the extras in the hub. That is the option this ADR turns down: the account is where a Synced Task lives, and a field only the hub knows about would go stale or contradict the Task as soon as it is edited in the provider's own app (a hub-only recurrence would keep creating Tasks the User already finished, or deleted, elsewhere).

## Considered Options

- **Keep the missing fields hub-side beside the synced Task**: rejected for the reason above; two homes for one Task's data, with the account unaware of half of it.
- **Encode the missing fields in the provider's notes field**: rejected, since it writes hub markup into text the User reads and edits in the provider's app.

## Consequences

- Moving or Capturing a Recurring Task into a Google list asks the User to drop the rule.
- Due dates on both providers are dates only. The account stores a date as midnight in the zone it was written in, so the hub writes and reads due dates in the User's time zone and keeps only the date; reading in another zone can shift a date by a day.

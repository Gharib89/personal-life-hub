# A Synced Task List offers only the Task fields its account can hold

The Task form on a Synced Task List hides every field the list's provider cannot store. Google Tasks has no priority, no recurrence and no due time (its API keeps the date and discards the time), so a Task on a Google Synced Task List has a title, notes, a due date, Subtasks and completion, and nothing else. A Microsoft To Do list keeps importance, recurrence and one level of checklist items, so most fields stay. The hub's own fields with no provider counterpart, such as Effort, are hidden on Synced Task Lists of either provider.

We chose this because BR-08 says an Item must survive a round trip unchanged. A field the hub kept for itself would vanish from the User's view of the Task in the provider's own app, and any edit there could not tell whether the field still applied. Hiding it keeps the Synced Task List an honest copy of the account.

## Considered Options

- **Keep the field in the hub only, marked as not synced**: rejected. The hub's copy and the account's copy differ from the first save, and a later edit in the account leaves the hub-only field stale with no way to detect it.
- **Encode the field in the provider's notes text**: rejected. It writes hub markup into the User's own account, which BR-08's "unchanged" and the differentiator (adopting the hub costs nothing) both argue against.

## Consequences

- A Recurring Task cannot live on a Google Synced Task List. Moving one there, or Capturing one into it, asks the User to drop the rule first; cancelling leaves it where it was.
- Subtasks map to Microsoft checklist items and to Google child tasks. The hub writes only a Subtask's title and completion, so a Google child task's own notes and due date stay in Google untouched and unseen.
- The Suggested Order weighs only the fields a Task has, so Tasks on Google lists are ordered by due date alone.
- Capture fills only the fields the target list offers.
- Whether Microsoft To Do keeps a due time, and whether it refuses a stale edit, is not yet confirmed; until a probe shows it, its due time is treated like Google's.
- Google Tasks has no push and no sync token, so a Google Synced Task List is pulled on the 15-minute schedule and Sync now only, reading deleted and hidden Tasks too, since Tasks completed in Google's own apps come back hidden.

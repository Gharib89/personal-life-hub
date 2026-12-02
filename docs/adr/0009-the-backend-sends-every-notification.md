# The backend sends every Notification at its time, and phones schedule none

Every Notification, including Reminders, Task due dates and prayer Notifications, is created and sent by the backend: a pg-boss job fires at the Notification's time, applies BR-21 (the Module is enabled, push is switched on for that kind, Quiet Hours and the Critical flag), writes the Notification Centre row and sends one push through Expo's push service to each of the User's phones. Phones never schedule an operating-system notification of their own; they use `expo-notifications` only to register for push and to show what arrives. The web app has no push in the MVP: it shows the Notification Centre and an unread badge.

We chose this because BR-21 says no Module may issue a Notification the User has switched off, and checking that in one backend step is testable in one place, while the Notification Centre stays the same on every device through PowerSync. Prayer times come from `adhan`, which runs in Node as well as on the phone, so the backend can compute them. The brief allows push through a single provider with a small test audience.

The cost is that a phone without a network connection misses a Notification that falls due while it is offline: it arrives late, or only in the Notification Centre. A reader who expects reminders scheduled on the device, the usual pattern for a mobile calendar, will find none.

## Considered Options

- **Phones schedule time-based Notifications locally with `expo-notifications`**: rejected. They would fire offline, but every synced change would reschedule them, iOS keeps at most 64 pending, BR-21 would be enforced on every phone as well as the backend, and the web app could not take part.
- **Backend sends, phones keep a local copy as a fallback**: rejected as two paths for each Notification, plus de-duplication, for the offline case only.
- **Web push beside mobile push**: rejected for the MVP. It needs a service worker and keys, and on iPhone it works only for a web app added to the home screen, which is the only way iPhone users reach the hub (ADR 0005). Without it, iPhone users get no push; the owner accepted that cost.

## Consequences

- BR-21 is evaluated when a Notification is sent, not when it is scheduled, so a change to Preferences or Quiet Hours applies to Notifications already scheduled.
- A Notification held back by Quiet Hours is never pushed later; it waits unread in the Notification Centre.
- A sync problem becomes a Notification only when the User must act (reconnect needed, access revoked); a transient failure stays a banner while the outbox retries (ADR 0006).
- Prayer Notifications and Weather Notices follow the Default Location only. Because clients fetch the forecast for display themselves, the backend runs its own job every 3 hours to read the Default Location's forecast, and sends each kind of Weather Notice at most once a day.
- A push goes to every phone the User is signed in on, and all of them share one Notification Centre row. Reminders are sent for Events in Synced Calendars as well as Local ones, so a User who also runs the account's own app may get both.
- Until a native iOS build ships (ADR 0005), iPhone users get no push at all, Critical or not: they see Notifications only in the Notification Centre of the web app.
- A Guest gets no Notifications until sign-up, since none of their data reaches the backend (ADR 0002).
- A Task's due Notification is sent at a time of day set in Preferences (default 08:00), one per Task. The Daily Briefing's push carries counts only.
- This replaces ADR 0005's note that web push needs its own path: the MVP has none.

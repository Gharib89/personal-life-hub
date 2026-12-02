# The backend reads domain time through a Clock port

The backend has one Clock port, and every backend rule that depends on the User's date or time of day asks it for "now" instead of reading the system time. That is domain time: the Daily Briefing built each morning, each Notification's send time, Quiet Hours and the Task due time of day, the Sync Window re-anchor, the Weather Notice check and its once-a-day limit, the Bin's 30-day removal, the 30-day Notification Centre, the 90-day lapse of an AI Interaction, and in later phases the daily rate fetch, Rate Alerts and Habit days. Anything an outside service or the infrastructure enforces stays on real time: token expiry, Microsoft subscription and Google watch channel renewal, signed download URLs such as an Export's link, pg-boss's own scheduling and the keep-alive.

In production the Clock is the system time. CI and local runs start the backend with the Clock fixed at one Cairo date, the seed computes its run-relative dates from the Clock, and the web E2E freezes the browser to the same date. A job tied to a domain time carries its Clock due time in its payload, and when it runs it checks the Clock and waits again if that time has not come. In those runs a test-only control advances the Clock and runs every queued job whose due time is at or before the new time, so a test can step to 09:00 and see that Reminder sent.

We chose this because the test strategy (#22) runs the demo script on main with the clock frozen at one Cairo date, so recurrence, DST and screenshots come out the same every run. Freezing only the browser would leave the backend on real time: the Daily Briefing, the Notifications and the Sync Window would then depend on the day the test ran, and the demo would not repeat. Putting the seam in before build 1 costs one interface; adding it later means changing every job.

## Considered Options

- **Freeze the browser clock only** (Playwright's clock): rejected. It does not reach backend jobs, which hold most of the time rules.
- **Fake the system time for the whole backend process** (a library such as libfaketime): rejected. It would also move real time, which outside services enforce, so token refresh, renewals and pg-boss would fail in ways production never sees.

## Consequences

- Backend code reads domain time only from the Clock: no `Date.now()`, `new Date()` or `Date()` with no argument outside its adapters, and SQL takes the time as a parameter instead of using `now()` or `CURRENT_DATE`.
- The deployed demo environment always runs on the system Clock and has no advance control, which matches #22's rule of no fake switch in the deployed app. A `seed:reset` there computes its dates from the real day.
- The backend's Open-Meteo fetch for Weather Notices goes through the same fixtures in CI as the clients' fetch, since a frozen Clock alone would not make a live forecast repeat.
- The web and mobile clients use their own device time.

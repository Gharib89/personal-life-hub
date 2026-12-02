# The backend reads the time only through a Clock port

Every backend step that depends on the current time asks one injected Clock for it, never the system time directly. That covers the morning Daily Briefing build, each Notification's send job and its Quiet Hours check, the daily Sync Window re-anchor, the 3-hourly Weather Notice check, the 30-day Bin purge and the 24-hour Export link. pg-boss still schedules the jobs in real time; a job reads "now" from the Clock when it runs. In production the Clock is the system time. In tests, the seed and the web E2E set it to one fixed Cairo date and move it forward on purpose.

We chose this because the test strategy (#22) runs the demo script on main with the clock frozen at one Cairo date, so recurrence, DST and screenshots come out the same every run. Freezing only the browser would leave the backend on real time: the Briefing, the Notifications and the Sync Window would then depend on the day the test ran, and the demo would not repeat. Putting the seam in before build 1 costs one interface; adding it later means changing every job.

## Considered Options

- **Freeze the browser clock only** (Playwright's clock): rejected. It does not reach backend jobs, which hold most of the time rules.
- **Fake the system time for the whole backend process** (a library such as libfaketime): rejected. It also moves the time used for TLS, token expiry and pg-boss's own scheduling, so provider calls and jobs fail in ways the app never sees in production.

## Consequences

- No backend code calls `Date.now()` or `new Date()` without an argument outside the Clock adapter. A lint rule enforces this.
- The demo environment always runs on the system Clock. The fixed date is for CI and local runs only, so the deployed demo has no time switch, which matches #22's rule of no fake switch in the deployed app.
- The web and mobile clients use their own device time. The E2E freezes the browser to the same date as the backend, so both agree.

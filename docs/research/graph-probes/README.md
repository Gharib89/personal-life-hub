# Microsoft Graph calendar and To Do probes

Raw results for the ticket "Probe Microsoft Graph: conditional writes, personal-account webhooks, delta token lifetime". Run on 2026-12-01 against a throwaway personal Microsoft account (consumer Outlook mailbox), signed in by device code through Microsoft's public "Microsoft Graph Command Line Tools" client (`14d82eec-204b-4c2f-b7e8-296a70dab67e`, `consumers` authority, scopes `Calendars.ReadWrite User.Read offline_access`). No app registration was needed.

## 1. Conditional writes (`probe1.py`, `probe1.out`)

| Request | If-Match value | Status |
| --- | --- | --- |
| PATCH | current `@odata.etag` | 200, new changeKey |
| PATCH | stale `@odata.etag` | 412 `ErrorIrresolvableConflict` ("change key ... does not match") |
| PATCH | bare stale `changeKey` (no `W/"..."`) | 412, same error |
| PATCH | malformed (not base64) | 500 `ErrorInternalServerError` (`System.FormatException`) |
| DELETE | stale `@odata.etag` | 204, event deleted anyway |

PATCH honours `If-Match` as a real conditional write, with the stale write rejected and the event left at the earlier value. DELETE ignores `If-Match`. A malformed value returns 500, not 400, so the adapter must send only an etag it got from Graph.

## 2. Webhooks on a personal account (`probe2.py`, `probe2.out`)

A `me/events` subscription (`created,updated,deleted`) was accepted (201) on the personal account. Graph sent the validation request, then notifications through a cloudflared quick tunnel: `created` about 2 s after the create, `updated` about 2 s after the patch, and for the delete an `updated` followed by a `deleted` within 0.5 s. `clientState` came back on every notification. A requested 2-hour expiry was granted as asked.

## 3. Delta link lifetime (`probe3.py`)

Six independent `calendarView` delta links were taken at once, each to be used exactly once so no earlier check refreshes another. The plan was ages of 1 h to 30 d. The project has 3 weeks in total, so the measurement was cut short on 2026-12-02 and the documentation was used instead.

| Link | Idle time when used | Status |
| --- | --- | --- |
| 1 | 1.45 h | 200, 0 changes |
| 2 to 6 | 23.36 h | 200, 0 changes each |
| a link with its `$deltatoken` replaced by junk | n/a | 400 `BadRequest` "Badly formed token." |

Measured: an idle link survives at least 23 hours. The junk-token row shows the error for a malformed token, not for an expired one.

Documented ([Use delta query to track changes](https://learn.microsoft.com/graph/delta-query-overview#limitations), "Token duration" and "Synchronization reset"): Outlook entities, events included, have no fixed token lifetime. Tokens live in an internal per-mailbox cache, and the oldest are evicted once it is full. An evicted token returns "a 40X-series error with error codes such as `syncStateNotFound`". Separately, any delta call can return `410 Gone` with a `Location` header holding a fresh initial query, which means a full resync is required.

Not measured: a real expired-token response. A cache eviction can't be forced from outside.

## 4. Microsoft To Do: due time and conditional writes (`probe4.py`, `probe4.out`)

Run on 2026-12-02 against the same personal account, signed in the same way with scopes `Tasks.ReadWrite User.Read offline_access` (`PROBE_SCOPE` env var for `auth.py` and `g.py`). The probe worked in a throwaway `probe-todo` list and deleted it at the end. Device-code note: on a browser also signed in to a work account, `microsoft.com/link` rejected the code; `https://login.live.com/oauth20_remoteconnect.srf` in a private window worked.

### Due time

| Written `dueDateTime` | Read back (no `Prefer`) | Read back with `Prefer: outlook.timezone="Egypt Standard Time"` |
| --- | --- | --- |
| `2026-12-20T15:30` UTC | `2026-12-20T00:00` UTC | `2026-12-20T02:00` Egypt |
| `2026-12-20T15:30` `Egypt Standard Time` | `2026-12-19T22:00` UTC | `2026-12-20T00:00` Egypt |
| `2026-12-20T15:30` `Africa/Cairo` (IANA, accepted) | `2026-12-19T22:00` UTC | `2026-12-20T00:00` Egypt |
| `2026-12-20T23:30` UTC | `2026-12-20T00:00` UTC | `2026-12-20T02:00` Egypt |
| PATCH to `2026-12-21T08:15` UTC | `2026-12-21T00:00` UTC | n/a |
| `15:30` due plus `reminderDateTime` `15:00` UTC | due `00:00`, reminder `15:00` kept | n/a |

To Do drops the time of `dueDateTime` on create and on PATCH. It keeps the calendar date in the zone it was written with, stored as midnight in that zone. Read back in a different zone, that midnight can fall on the previous day in UTC (Cairo midnight is 22:00 UTC the day before). `reminderDateTime` keeps its time.

### Conditional writes on `todoTask`

| Request | If-Match value | Status |
| --- | --- | --- |
| PATCH | current `@odata.etag` | 200, new etag |
| PATCH | stale `@odata.etag` | 412 `ErrorIrresolvableConflict`, task left at the earlier title |
| PATCH | malformed (`W/"AAAAgarbage=="`) | 500 `ErrorInternalServerError` |
| DELETE | stale `@odata.etag` | 204, task deleted anyway (two separate tasks) |

The same behaviour as calendar events: PATCH is a real conditional write, DELETE ignores `If-Match`, and a malformed etag returns 500.

# Microsoft Graph calendar probes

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

Six independent `calendarView` delta links were taken at once, one per planned age (1 h, 1 d, 3 d, 7 d, 14 d, 30 d). Each is used exactly once, at its age, so no earlier check refreshes it. Results are appended below as checks run.

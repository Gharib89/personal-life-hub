# Microsoft Graph two-way calendar sync: mechanics and design constraints

Research for issue #4 (parent map #1). Researched 2026-11-30 against Microsoft Learn (Microsoft Graph and Microsoft identity platform docs) and Google's official Calendar API and OAuth docs. Each claim names its source. Where a claim is my inference rather than a stated fact, it says so.

Business rule IDs (BR-xx) refer to the idea brief and are cited only as labels.

## Design constraints this imposes

1. **Token custody and sync run on our backend, not in the browser.** Refresh tokens issued to a redirect URI registered as a single-page app expire after 24 hours, and later refresh tokens inherit that expiry; other app types get 90 days ([refresh tokens](https://learn.microsoft.com/entra/identity-platform/refresh-tokens)). Background sync, webhooks and the Daily Briefing all need a refresh token that outlives a browser session, so the backend must be the OAuth client (a confidential web client using auth code with PKCE) and hold the token (inferred). Webhooks also require a public HTTPS endpoint, which only the backend can offer ([webhooks](https://learn.microsoft.com/graph/change-notifications-delivery-webhooks)).
2. **Delta query is the source of truth; webhooks are only a "go look now" hint.** Delta tokens for Outlook entities can be evicted at any time with `syncStateNotFound`, and any delta call can answer `410 Gone`, both meaning "full resync" ([delta overview](https://learn.microsoft.com/graph/delta-query-overview)). Notifications can be dropped unrecoverably, and lifecycle `missed` and `subscriptionRemoved` events tell you to resync with delta ([lifecycle](https://learn.microsoft.com/graph/change-notifications-lifecycle-events)). The sync engine must therefore make full resync a normal, idempotent path, and must tolerate replays.
3. **The sync window is bounded.** The v1.0 event delta works only on a `calendarView` with `startDateTime` and `endDateTime`; an unbounded calendar delta is beta only ([delta for events](https://learn.microsoft.com/graph/delta-query-events)). We must pick a rolling window (for example, a few weeks back and months ahead) and re-anchor it periodically (inferred: re-anchoring means a new full sync of the new window).
4. **We sync occurrences, not rules, for display; we keep the series master for edits.** `calendarView` returns expanded occurrences and exceptions, each with `seriesMasterId`, `type` and `originalStart` ([event resource](https://learn.microsoft.com/graph/api/resources/event)). Microsoft's recurrence model (`patternedRecurrence`) is not RFC 5545; Google's is RRULE text ([Outlook recurrence](https://learn.microsoft.com/graph/outlook-schedule-recurring-events), [Google recurring events](https://developers.google.com/workspace/calendar/api/guides/recurringevents)). The domain model needs its own recurrence representation with an adapter per provider (BR-08), and the stable per-instance key is `(seriesMasterId, originalStart)` on Microsoft and `(recurringEventId, originalStartTime)` on Google.
5. **Conflict detection on Microsoft is compare-then-write, not a conditional write.** Events carry `changeKey`, `@odata.etag` and `lastModifiedDateTime`, but the Update event API documents no `If-Match` header ([update event](https://learn.microsoft.com/graph/api/event-update)). Google does support `If-Match` with `412` ([Google ETags](https://developers.google.com/workspace/calendar/api/guides/version-resources)). The sync port should expose "write if version still equals X" and let the Microsoft adapter emulate it by re-reading `changeKey` immediately before the PATCH, accepting a small race window (BR-09, inferred design).
6. **Disconnect means: delete subscriptions, delete our stored tokens, and tell the user where to remove consent.** Microsoft's identity platform documents no token revocation endpoint an app can call for a user's refresh token (inferred: none appears in the [auth code flow](https://learn.microsoft.com/entra/identity-platform/v2-oauth2-auth-code-flow) or [refresh token](https://learn.microsoft.com/entra/identity-platform/refresh-tokens) docs). Google does offer one ([Google revoke](https://developers.google.com/identity/protocols/oauth2/web-server)). The sync port therefore needs a `disconnect()` whose guarantees differ per provider (BR-11, BR-25).
7. **One mailbox gets 4 concurrent requests.** The Outlook limit is per app per mailbox: 10,000 requests per 10 minutes and 4 concurrent ([throttling limits](https://learn.microsoft.com/graph/throttling-limits#outlook-service-limits)). The sync worker must serialize per user and honour `Retry-After` on `429`.

## Findings by topic

### 1. OAuth flow and least-privilege scopes (BR-06)

- **Flow.** Use the authorization code flow with PKCE. Microsoft recommends auth code with PKCE for SPAs, web apps, and desktop or mobile apps ([auth code flow](https://learn.microsoft.com/entra/identity-platform/v2-oauth2-auth-code-flow)). Authorization codes expire after about 1 minute (same source).
- **Tenant segment.** The `{tenant}` path value accepts `common`, `organizations`, `consumers` or a tenant ID (same source). To accept both personal and work accounts, use `common` and register the app with a sign-in audience that includes personal Microsoft accounts (inferred from the token lifetime doc, which names `AzureADandPersonalMicrosoftAccount` as a valid `signInAudience` ([configurable token lifetimes](https://learn.microsoft.com/entra/identity-platform/configurable-token-lifetimes#limitations-and-considerations))).
- **Refresh token.** The v2.0 endpoint returns a refresh token only when the app requests `offline_access` explicitly ([scopes and OIDC](https://learn.microsoft.com/entra/identity-platform/scopes-oidc#openid-connect-scopes)).
- **Least-privilege delegated scopes** (all user-consentable, no admin consent, all available to personal Microsoft accounts, per the [permissions reference](https://learn.microsoft.com/graph/permissions-reference)):

  | Need | Scope | Note |
  | --- | --- | --- |
  | Read and write the user's events (two-way sync) | `Calendars.ReadWrite` | Update event requires it ([update event](https://learn.microsoft.com/graph/api/event-update)). Read-only sync could use `Calendars.Read`, the least-privileged scope for event delta ([event delta](https://learn.microsoft.com/graph/api/event-delta)). |
  | To Do tasks | `Tasks.Read` (read) or `Tasks.ReadWrite` (sync back) | `Tasks.ReadWrite` covers the user's own tasks and lists. |
  | Contacts | `Contacts.Read` | `Contacts.ReadWrite` only if contacts are written back. |
  | Refresh token | `offline_access` | Required on v2.0. |
  | Sign-in | `openid profile email` | OIDC scopes. |

  Avoid the `.Shared` variants (they reach delegate and shared calendars) and every `.All` application permission (admin consent, all mailboxes).
- **Incremental consent** fits the phase plan: Microsoft supports dynamic consent through the `scope` parameter ([update requested permissions](https://learn.microsoft.com/entra/identity-platform/howto-update-permissions)), so tasks and contacts scopes can be requested when those features ship (inferred).

### 2. Refresh token storage and revocation on disconnect (BR-11, BR-25)

- **Lifetime.** 24 hours for SPAs and for the email one-time-passcode flow; 90 days for everything else. Refresh tokens replace themselves on every use, and the old one is not revoked, so the app must "securely delete the old refresh token after acquiring a new one" and store them "safely like access tokens or application credentials" ([refresh tokens](https://learn.microsoft.com/entra/identity-platform/refresh-tokens)).
- **Not configurable for personal accounts.** Token lifetime policies are not supported for apps whose audience includes personal Microsoft accounts, and refresh token lifetimes are no longer configurable at all ([configurable token lifetimes](https://learn.microsoft.com/entra/identity-platform/configurable-token-lifetimes#limitations-and-considerations)).
- **Server-side revocation events.** The sign-in service can revoke at any time (password change, admin action, the user revoking their tokens), and the app must handle it by sending the user to interactive sign-in ([refresh tokens](https://learn.microsoft.com/entra/identity-platform/refresh-tokens#token-expiration)). Design need: a "reconnect required" connection state.
- **Disconnect from our side.** No documented revocation endpoint for an app to invalidate a user's refresh token (inferred, see constraint 6). The Graph `revokeSignInSessions` route needs `User.RevokeSessions.All`, which requires admin consent ([permissions reference](https://learn.microsoft.com/graph/permissions-reference)), and would sign the user out everywhere, so it does not fit. What we can do on disconnect: delete our Graph subscriptions (`DELETE /subscriptions/{id}`, [webhooks](https://learn.microsoft.com/graph/change-notifications-delivery-webhooks#subscription-lifecycle)), destroy our stored refresh and access tokens, and point the user to remove consent. Work or school users can revoke consent in the My Apps portal ([update requested permissions](https://learn.microsoft.com/entra/identity-platform/howto-update-permissions)); for personal accounts, the Microsoft account consent page is the equivalent (guess: not verified in a primary source during this research).
- **Storage need (inferred).** Encrypt tokens at rest per user, keep them server-side only, and record token issue and rotation times so export and deletion (BR-24, BR-25) can prove destruction.

### 3. Delta query versus change notifications

**Delta query (pull).**

- v1.0: `GET /me/calendarView/delta?startDateTime=..&endDateTime=..`. The round returns `@odata.nextLink` pages and ends with an `@odata.deltaLink`; the state tokens encode the window and every query parameter, so later calls just replay the saved link. `$select` is not supported; `Prefer: odata.maxpagesize` is ([delta for events](https://learn.microsoft.com/graph/delta-query-events)).
- Results "might include single instances or occurrences and exceptions of a recurring series"; deletions appear as `"@removed": {"reason": "deleted"}` (same source).
- Each calendar is tracked separately (same source).
- Unbounded delta over a whole calendar (`/me/calendars/{id}/events/delta`) is beta only (same source).
- **Token expiry.** For Outlook entities (message, event, contact, todoTask, todoTaskList and others) the limit "isn't fixed; it's dependent on the size of the internal delta token cache"; an expired token returns a 40X error such as `syncStateNotFound`. `410 Gone` with a `Location` header means restart with a full sync. Apps must be prepared for replays and for processing delays ([delta overview](https://learn.microsoft.com/graph/delta-query-overview#limitations)).
- To Do (`todoTask`, `todoTaskList`) and contacts also support delta (same source).

**Change notifications (push).**

- Outlook `event` subscriptions are on `/me/events` (all events in the mailbox), with a cap of 1,000 active subscriptions per mailbox across all apps ([change notifications overview](https://learn.microsoft.com/graph/change-notifications-overview#supported-resources)).
- Maximum lifetime: Outlook event, message, contact 10,080 minutes (under 7 days), or 1,440 minutes with resource data; `todoTask` 4,230 minutes (under 3 days). Renewal is the app's job (same source).
- Latency: the doc lists event latency as "Unknown"; contact and message under 1 minute average, 3 minutes maximum; todoTask under 2 minutes average, 15 maximum (same source).
- Endpoint: public HTTPS. Creation validates the URL by POSTing a `validationToken` that must be echoed as `text/plain` within 10 seconds. Each notification must be acknowledged with a 2xx within 3 seconds, otherwise Graph retries for up to 4 hours; endpoints that are slow are delayed and can be dropped, and "dropped notifications can't be recovered". Validate `clientState` on every notification ([webhooks](https://learn.microsoft.com/graph/change-notifications-delivery-webhooks)).
- Lifecycle notifications (`lifecycleNotificationUrl`, set only at creation): `reauthorizationRequired` (all resources), `subscriptionRemoved` and `missed` (Outlook event, message, contact). On `subscriptionRemoved` recreate the subscription and resync with delta; on `missed` do a full resync with delta ([lifecycle](https://learn.microsoft.com/graph/change-notifications-lifecycle-events)).

**Recommended combination.** Microsoft's own guidance is to use notifications to learn that something changed and delta to fetch what changed ([delta overview](https://learn.microsoft.com/graph/delta-query-overview#combine-delta-query-and-change-notifications)). Add a periodic delta poll as a safety net, since notifications can be lost (inferred).

### 4. Recurring series, occurrences and exceptions (BR-08)

- **Types.** `event.type` is `singleInstance`, `occurrence`, `exception` or `seriesMaster` ([event resource](https://learn.microsoft.com/graph/api/resources/event)).
- **Linking fields.** `seriesMasterId` links an instance to its master; `originalStart` is the instance's start as first generated by the series (not returned for single instances); `iCalUId` "is different for each occurrence in a recurring series"; `id` changes when the item moves between folders or calendars unless the request sends `Prefer: IdType="ImmutableId"` (same source). Design need: always request immutable IDs and key mappings on them.
- **Master-only fields.** `cancelledOccurrences` (canceled instance IDs) and `exceptionOccurrences` (modified instances) are returned only by a GET on the series master with `$select`/`$expand`. `instances` excludes canceled occurrences (same source).
- **Listing.** `GET /me/events` returns single instances and series masters; `calendarView` and its delta return expanded occurrences and exceptions ([event resource](https://learn.microsoft.com/graph/api/resources/event), [delta for events](https://learn.microsoft.com/graph/delta-query-events)).
- **Rule format.** `recurrence` is a `patternedRecurrence`: a pattern (`daily`, `weekly`, `absoluteMonthly`, `relativeMonthly`, `absoluteYearly`, `relativeYearly`) plus a range (`numbered`, `endDate`, `noEnd`), and `range.startDate` must match the event start date ([Outlook recurrence](https://learn.microsoft.com/graph/outlook-schedule-recurring-events)).
- **Editing one instance.** PATCH the occurrence by its ID; it becomes an exception. An occurrence cannot be moved to or before the day of the previous occurrence, or to or after the day of the next one (`400 ErrorOccurrenceCrossingBoundary`). Updating a master that has separately updated instances sends one notification email per instance when there are attendees ([update event](https://learn.microsoft.com/graph/api/event-update)).
- **"This and following".** Graph has no single operation for it. A Microsoft Q&A moderator answer (secondary, lower trust) says delta reports such splits as an updated old master plus a new master, which the app must reconcile ([Q&A](https://learn.microsoft.com/answers/a/12526323)). Design need: model "split series" explicitly and test it.

### 5. Concurrency signals for conflict detection (BR-09)

- `changeKey`: "Identifies the version of the event object. Every time the event is changed, ChangeKey changes as well." ([event resource](https://learn.microsoft.com/graph/api/resources/event)).
- `@odata.etag` is returned on each event in delta results ([delta for events](https://learn.microsoft.com/graph/delta-query-events)). (Inferred from the sample values: the etag carries the same version value as `changeKey`.)
- `lastModifiedDateTime` and `createdDateTime` are UTC timestamps (event resource).
- The Update event request headers list only `Authorization`; no `If-Match` and no `412` behaviour is documented ([update event](https://learn.microsoft.com/graph/api/event-update)). Treat conditional writes as unsupported unless a probe against a real mailbox proves otherwise.
- `transactionId` makes event creation idempotent across client retries ([event resource](https://learn.microsoft.com/graph/api/resources/event)). This matters for the offline queue (BR-10, BR-12): set it on every create replayed from the queue (inferred).
- Suggested detection (inferred): store the last-synced `changeKey` per mapped event. Before pushing a local edit, read the remote event; if its `changeKey` differs, the remote changed since our last sync, so raise a conflict instead of writing.

### 6. Throttling

- Outlook service limits apply per app ID and mailbox: 10,000 API requests in 10 minutes, 4 concurrent requests, 150 MB upload in 5 minutes. Exceeding one mailbox's limit does not affect others ([throttling limits](https://learn.microsoft.com/graph/throttling-limits#outlook-service-limits)).
- JSON batches to Outlook run at most 4 requests in parallel, or sequentially with `dependsOn` (same source).
- On throttling Graph returns `429 Too Many Requests` with a suggested wait in the response header; writes can be throttled while reads still pass ([throttling guidance](https://learn.microsoft.com/graph/throttling)).
- Notification endpoints are throttled separately when slow (see section 3).

### 7. Demo account: test tenant or personal account

- **Personal Microsoft account (Outlook.com) works for the full MVP scope.** `Calendars.ReadWrite`, `Calendars.Read`, `Tasks.ReadWrite`, `Contacts.Read` are all marked available for consent in personal Microsoft accounts ([permissions reference](https://learn.microsoft.com/graph/permissions-reference)). Event subscriptions are not flagged as unsupported for personal accounts, unlike `user` subscriptions, which are ([change notifications overview](https://learn.microsoft.com/graph/change-notifications-overview#supported-resources)); so event webhooks should work on a personal account (inferred, worth a probe).
- **Microsoft 365 developer sandbox is not open to everyone.** Eligibility is limited to Visual Studio Professional or Enterprise subscribers, eligible partner program members, and Premier or Unified Support customers; the sandbox has 25 licenses and lasts up to 90 days ([Developer Program](https://learn.microsoft.com/office/developer-program/microsoft-365-developer-program), [sandbox setup](https://learn.microsoft.com/office/developer-program/microsoft-365-developer-program-get-started)). The instant sandbox comes with sample calendar data ([FAQ](https://learn.microsoft.com/office/developer-program/microsoft-365-developer-program-faq)).
- **App registration.** One Entra app registration with a web redirect URI on the backend, audience including personal accounts, and the delegated scopes above. No admin consent is needed for those scopes (permissions reference).
- **Demo reliability need (inferred).** Because webhooks need a public HTTPS URL and delta tokens can expire, the demo should run against a deployed backend and have a "resync now" control.

## Where Google Calendar differs (so the sync port fits both)

| Concern | Microsoft Graph | Google Calendar |
| --- | --- | --- |
| Incremental sync | `deltaLink` per calendarView window; `syncStateNotFound` or `410` means full resync | `syncToken`; `410` means wipe the local store and full resync; deleted entries always included; most filters cannot be combined with `syncToken` ([Google sync](https://developers.google.com/workspace/calendar/api/guides/sync)) |
| Window | Bounded window required in v1.0 | No window required for `syncToken` sync (inferred from the same guide, which describes whole-collection sync) |
| Push | Webhook with validation handshake, lifecycle events, max under 7 days for events | `watch` channel to an HTTPS URL with a valid certificate; notifications have no body and no change details; a `sync` message starts the channel; no automatic renewal, so create an overlapping new channel; stop with `channels/stop` ([Google push](https://developers.google.com/workspace/calendar/api/guides/push)) |
| Recurrence | `patternedRecurrence` object; instance key `seriesMasterId` + `originalStart` | RRULE text in `recurrence`; instance key `recurringEventId` + `originalStartTime`; `singleEvents=true` expands; cancel one instance by setting `status` to `cancelled`; do not edit instances one by one to change the whole series or "this and following" ([Google recurring events](https://developers.google.com/workspace/calendar/api/guides/recurringevents)) |
| Conditional write | Not documented; compare `changeKey` before PATCH | `If-Match` with the etag, `412` on mismatch; `If-None-Match` gives `304` ([Google ETags](https://developers.google.com/workspace/calendar/api/guides/version-resources)) |
| Least-privilege calendar scope | `Calendars.ReadWrite` | `calendar.events` (view and edit events on all calendars) or narrower `calendar.events.owned` (only calendars the user owns) ([Google Calendar scopes](https://developers.google.com/workspace/calendar/api/auth)) |
| Revoke on disconnect | No app-callable revocation endpoint documented | `POST https://oauth2.googleapis.com/revoke`; revocation removes all scopes granted to the project and may take time to take effect ([Google web server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)) |
| Refresh token pitfalls | 24 h if issued to a SPA redirect; 90 days otherwise | A project in "Testing" status with an external user type gets refresh tokens that expire in 7 days; 100 refresh tokens per account per client, oldest silently invalidated; expires after 6 months unused ([Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)) |
| Throttling | Per mailbox: 10,000 per 10 min, 4 concurrent; `429` + wait header | Per minute: 10,000 per project, 600 per user per project; `403` or `429` `usageLimits`; truncated exponential backoff with jitter ([Google quota](https://developers.google.com/workspace/calendar/api/guides/quota)) |

**Port shape this suggests (inferred).** A provider-neutral sync port with: `startFullSync(window)`, `pullChanges(cursor) -> (changes, nextCursor) | ResyncRequired`, `subscribe() / renew() / unsubscribe()`, `pushChange(change, expectedVersion) -> Ok | Conflict`, and `disconnect()`. The cursor, version and recurrence values are opaque per adapter. "Resync required" and "conflict" are first-class results, not errors. The Microsoft adapter emulates `expectedVersion` with a read-then-write; the Google adapter uses `If-Match`.

**Demo note for the later Google phase.** Publish the Google OAuth app or use an internal user type before a demo, or the demo refresh token dies after 7 days.

## Open questions worth a probe

- Does Graph honour `If-Match` on `PATCH /me/events/{id}` in practice, even though it is undocumented? A real mailbox call settles it.
- Do event webhooks deliver for a personal Outlook.com account? Create one subscription and watch for the validation request.
- How long does an idle Outlook delta token survive? Only measurable over days.

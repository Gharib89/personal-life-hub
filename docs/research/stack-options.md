# Stack options against the binding constraints

Research for issue #2. Researched 2026-11-30 against official docs and source code. The decision belongs to the "Choose the stack" grilling ticket; this note recommends and compares.

Each claim is labelled by basis: **[doc]** (official documentation, linked), **[source]** (project source code, linked), or **[inferred]** (reasoning from the cited facts, not stated by a source).

## Recommendation

**Candidate A: one Expo app (React Native plus react-native-web, Expo Router) for web and mobile, a TypeScript Node backend with Postgres and a Redis-backed job queue, and an SQLite-based sync layer (PowerSync or a hand-built queue on `expo-sqlite`).**

Why: it is the only candidate that gives one UI codebase for both targets in the language a frontend lead already knows, and every hard constraint (offline SQLite on mobile, RTL, hijri, push, OS builds plus a web URL) has a first-party or primary-source answer. Its two real costs are known up front: web push needs its own path, and switching between Arabic and English on native needs an app reload.

Candidate B (Next.js web plus Expo mobile in one monorepo) is the fallback if the web app must be a server-rendered site. Candidate C (Flutter plus a .NET backend) is technically sound but costs the most ramp-up for a frontend-led team and leans on a third-party hijri package.

## The constraints

1. One web app and one mobile app with the same capabilities.
2. Core modules fully usable offline on mobile: a local store and an ordered sync queue.
3. Arabic and English with RTL layout.
4. Hijri and gregorian date display.
5. A backend holding OAuth tokens server-side, encrypted, never sent to the client.
6. Scheduled background work: sync, morning briefing, rate and weather refresh.
7. Push notifications.
8. A deployed URL plus an installable build at every phase end.

## The candidates

| | A. Expo universal app | B. Next.js + Expo monorepo | C. Flutter + .NET |
|---|---|---|---|
| UI code shared web/mobile | One app, one UI | Shared packages (domain, i18n, sync, API client); two UIs | One app, one UI |
| Language | TypeScript end to end | TypeScript end to end | Dart client, C# backend |
| Mobile offline store | `expo-sqlite` | `expo-sqlite` | drift (SQLite) |
| Sync engine option | PowerSync React Native SDK | PowerSync RN + Web SDKs | PowerSync Dart SDK |
| RTL | `I18nManager`; native switch needs reload | Same on mobile; `dir` attribute on web | `Directionality` from locale |
| Hijri | `Intl` `islamic-umalqura` (Hermes + browsers) | Same | Third-party `hijri` package |
| Push | `expo-notifications` (mobile) + separate Web Push | Same | `firebase_messaging` (mobile and web) |
| Ramp-up for a frontend lead | Lowest | Low, two app shells | Highest (Dart, Flutter widgets, C#) |

### Code sharing between web and mobile

- Expo builds Android, iOS and web apps from one JavaScript/TypeScript codebase. [doc] (https://docs.expo.dev/)
- Expo documents monorepos with npm, Yarn or Bun workspaces (`apps/*`, `packages/*`), which is how candidate B shares domain, i18n and sync code between a Next.js app and an Expo app. [doc] (https://docs.expo.dev/guides/monorepos/)
- Candidate B duplicates every screen: shared logic, two component trees. With "same capabilities" as a constraint, that doubles UI work per feature. [inferred]
- Flutter lists Chrome, Firefox, Safari and Edge as supported web deployment platforms, so one Flutter app covers web and mobile. [doc] (https://github.com/flutter/website/blob/main/sites/docs/src/content/reference/supported-platforms.md)

### Offline storage and the ordered sync queue

- `expo-sqlite` runs on web too, but needs Metro configured for `.wasm` assets and the `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin` headers to enable `SharedArrayBuffer`. Expo Router can set those headers. [doc] (https://docs.expo.dev/versions/latest/sdk/sqlite/, https://docs.expo.dev/router/web/server-headers/) The host must also send those headers in production. [inferred]
- PowerSync has client SDKs for JavaScript Web, React Native and Expo, Dart/Flutter, .NET and more, so it fits all three candidates. [doc] (https://github.com/powersync-ja/powersync-docs/blob/main/intro/powersync-overview.mdx)
- PowerSync's upload queue meets the ordered-queue rule directly: the app's `uploadData()` takes `getNextCrudTransaction()`, posts it to the app's own write endpoint, and the entries leave the queue only after `transaction.complete()`; failures are retried. Pending writes are queryable from the `ps_crud` table, which gives a "N changes waiting" badge. Business rules and authorization live at the write endpoint. [doc] (https://github.com/powersync-ja/powersync-docs/blob/main/resources/architecture-guides/offline-first-architecture.mdx, https://github.com/powersync-ja/powersync-docs/blob/main/resources/architecture-guides/offline-first-pos.mdx)
- PowerSync syncs SQLite on the client with Postgres, MongoDB, MySQL or SQL Server on the server. [doc] (https://github.com/powersync-ja/powersync.dart) It adds a hosted or self-hosted service to the deployment. [inferred]
- drift on web picks the best available storage: OPFS (needs COOP/COEP headers for the locks variant), then IndexedDB in a shared worker, then an unsafe single-tab IndexedDB, then memory. It works without the headers, slightly slower. [doc] (https://drift.simonbinder.eu/platforms/web/)
- The offline requirement is mobile-only, so web persistence quirks matter less than the mobile store. [inferred]

### RTL and i18n

- React Native: RTL is forced or disabled with the `expo-localization` config plugin, or overridden at runtime with `I18nManager.allowRTL` / `forceRTL` followed by `Updates.reloadAsync()`. Expo Go resets RTL preferences, so testing needs a development build. [doc] (https://docs.expo.dev/guides/localization/)
- So an in-app Arabic/English toggle on native costs an app reload; on web the code path skips `I18nManager`. [doc, same page; consequence inferred]
- Flutter: `flutter_localizations` with `GlobalWidgetsLocalizations.delegate` sets the text direction (LTR or RTL) from the locale, and `intl` supplies date and number formatting. [doc] (https://github.com/flutter/website/blob/main/sites/docs/src/content/ui/internationalization/index.md) A locale change re-renders without a restart. [inferred]

### Hijri support

- Hermes (React Native's engine) passes the `Intl.DateTimeFormat` `calendar` option to the platform: on iOS it goes into the locale's `ca` keyword for `NSDateFormatter`; on Android `islamic-umalqura` is an accepted `ca` value, validated against Android ICU on API 24+. [source] (https://github.com/facebook/hermes/blob/static_h/lib/Platform/Intl/PlatformIntlApple.mm, https://github.com/facebook/hermes/blob/static_h/lib/Platform/Intl/java/com/facebook/hermes/intl/UnicodeExtensionKeys.java)
- So candidates A and B can format both calendars with one standard API, `new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', ...)`, on web and mobile. Output should be checked on a real Android device and iPhone in phase 1, since formatting is delegated to each OS. [inferred]
- Flutter: the `hijri` package (3.0.1, unverified uploader, all platforms including web) converts between gregorian and Umm al-Qura dates with Arabic and English locales. [doc] (https://pub.dev/packages/hijri) Dart's `intl` formats gregorian dates; no hijri calendar was found in the Flutter i18n docs. [inferred]

### Push notifications

- `expo-notifications` supports Android and iOS only, and Expo states its notifications do not support web. [doc] (https://docs.expo.dev/versions/latest/sdk/notifications/, https://docs.expo.dev/guides/using-push-notifications-services/)
- Candidates A and B therefore need a second path for web: standard Web Push (Push API, Notifications API, service worker). [inferred from the above]
- Web Push on iPhone works from iOS 16.4 only for Home Screen web apps (manifest `display` `standalone` or `fullscreen`), with the permission prompt after a direct user tap. [doc] (https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- The Expo Push Service relays to FCM and APNs through one HTTP endpoint; the backend can also send to FCM/APNs directly with native tokens from `expo-notifications`. [doc] (https://docs.expo.dev/push-notifications/sending-notifications/, https://docs.expo.dev/guides/using-push-notifications-services/)
- Flutter: `firebase_messaging` covers Android, iOS and web; web needs a VAPID key pair, iOS needs an APNs key and background modes. [doc] (https://firebase.google.com/docs/cloud-messaging/flutter/client) One provider for all targets is Flutter's clearest advantage here. [inferred]

### Scheduled background work

- On-device background tasks cannot carry the briefing or refreshes: `expo-background-task` has a 15-minute minimum interval, iOS often ignores short intervals, neither OS guarantees a task runs at all, and tasks stop when the user kills the app. [doc] (https://docs.expo.dev/versions/latest/sdk/background-task/)
- So sync with providers, the morning briefing, and rate and weather refresh belong on the backend, delivered by push. This holds for every candidate. [inferred]
- Node: BullMQ job schedulers run cron-pattern jobs (`upsertJobScheduler`) on Redis. [doc] (https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/guide/job-schedulers/repeat-strategies.md) A .NET backend would use a hosted scheduler instead. [inferred]

### OAuth tokens held server-side and encrypted

- Every candidate keeps provider tokens on the backend and gives the client only its own session. The OAuth flow is a backend redirect flow, not a client one. [inferred]
- .NET: ASP.NET Core Data Protection handles algorithm choice and key lifetime and can be used for long-term protection of confidential data; the key ring needs persistent storage and explicit at-rest key protection in production (Key Vault, certificate), or data becomes undecryptable after a restart or slot swap. [doc] (https://learn.microsoft.com/aspnet/core/security/data-protection/introduction, https://learn.microsoft.com/aspnet/core/security/data-protection/implementation/key-storage-providers, https://learn.microsoft.com/aspnet/core/host-and-deploy/azure-apps/#data-protection-key-ring-and-deployment-slots)
- Node: no built-in equivalent; the team would use authenticated encryption from `node:crypto` (AES-256-GCM) with a key held outside the database (a KMS or a platform secret). [inferred, not checked against docs in this pass]
- The backend language is independent of the client choice: a TypeScript backend shares types and validation schemas with A or B; .NET gives Data Protection out of the box. [inferred]

### Hosting fit: a URL plus an installable build at each phase end

- Expo's EAS builds Android and iOS binaries in the cloud, and the web target exports to static or server output deployable on any host that can set the COOP/COEP headers. [inferred from Expo docs above; EAS specifics not fetched in this pass]
- Flutter builds web output and Android/iOS binaries from the Flutter CLI; drift's web storage also prefers the COOP/COEP headers. [doc, drift page above; build pipeline inferred]
- An iPhone install at each phase end means TestFlight or ad hoc distribution with an Apple developer account for every candidate; Android can ship an APK directly. [inferred]

## Open risks to settle in the grilling ticket

1. Native language toggle needs an app reload under React Native (A, B). Acceptable for a settings change? [inferred]
2. Web push is a second notification path in A and B, and on iPhone it works only for Home Screen web apps. [doc + inferred]
3. PowerSync versus a hand-built queue on SQLite: PowerSync gives ordered, transactional upload out of the box but adds a service to host. [doc + inferred]
4. Hijri output via `Intl` depends on each OS's ICU data; check on real devices in phase 1. [inferred]
5. Whether the team has Dart or C# experience would change C's ramp-up cost; the ticket assumes a frontend lead. [inferred]

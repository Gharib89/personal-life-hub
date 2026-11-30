# External data sources: weather, prayer times, exchange rates, metal prices

Research for issue #5 (parent map #1). Checked on 2026-11-30 against each provider's own docs, pricing and terms pages, plus live calls where noted. "Measured" means a real request or run on that date; "inferred" means read from the docs without a probe.

## Picks at a glance

| Module | Pick | Runner-up | Proposed stale threshold |
| --- | --- | --- | --- |
| Weather | Open-Meteo Forecast API (no key) | OpenWeather One Call 3.0 | Refresh every 30 min; mark stale when the last good fetch is older than 3 h |
| Prayer Times | `adhan` (adhan-js) run on the device | AlAdhan API (for cross-checks and hijri dates) | Not time-based: stale when the cache does not cover today, or the location or settings changed since it was computed |
| Exchange Rates (later phase) | ExchangeRate-API open access (`open.er-api.com`) | Frankfurter (ECB), but it lacks Gulf currencies | Refresh every 6 h; stale when older than 26 h |
| Metal Prices (later phase) | GoldAPI.io free plan | metals.dev free plan | Refresh at most every 6 h; stale when older than 24 h |

## Weather

### Open-Meteo (pick)

- **Access**: no API key. Free tier limits are 600 calls/min, 5,000/hour, 10,000/day and 300,000/month, counted per IP and per application. Source: <https://open-meteo.com/en/terms>.
- **Licence and display**: data is CC BY 4.0 on both free and paid plans. Attribution is a link next to the data, for example "Weather data by Open-Meteo.com" linking to <https://open-meteo.com/>. Source: <https://open-meteo.com/en/licence>.
- **Commercial-use catch**: the free API is for non-commercial use only. Subscriptions, ads and commercial products count as commercial; personal and non-profit projects do not. A hackathon demo fits the free tier; a paid product would need the API Standard plan (up to 1M calls/month). Source: <https://open-meteo.com/en/terms>.
- **Coverage (Middle East)**: global. Every forecast is built on DWD ICON, NOAA GFS and ECMWF IFS, with regional models layered on where they exist; the docs list no regional model for the Middle East, so the region gets global models only (inferred from <https://open-meteo.com/en/docs>). Measured: a call for Dubai (25.2, 55.27) with `timezone=auto` returned `Asia/Dubai`, `utc_offset_seconds: 14400` and a current temperature.
- **Update frequency**: depends on the model, from hourly (GFS) to every 6 hours (ECMWF). Current conditions use 15-minute data (interpolated outside Central Europe and North America). Forecasts run up to 16 days. Source: <https://open-meteo.com/en/docs>.
- **Arabic**: the API returns numeric WMO weather codes only, with no language parameter. The app maps codes to labels itself, so Arabic and English labels live in the app's own translation files. This suits the plan to build Arabic and RTL in from phase 1, since no provider text needs translating.
- **Gotcha**: `timezone=auto` keeps one UTC offset for the whole requested range and ignores DST changes inside it; the docs recommend `timeformat=unixtime` for DST-aware times. Gulf countries have no DST, but other supported locations may.

### OpenWeather One Call 3.0 (runner-up)

- **Access**: a separate "One Call API" pay-per-call subscription with the first 1,000 calls/day free, then 0.0015 USD per call. Needs an account and API key. Source: <https://openweathermap.org/price>, <https://openweathermap.org/api/one-call-3>.
- **Update frequency**: the proprietary OpenWeather model updates every 10 minutes. Returns current conditions, a 1-minute forecast for 1 hour, hourly for 48 hours, daily for 8 days, and government alerts. Source: <https://openweathermap.org/api/one-call-3>.
- **Licence**: the pricing table lists the licence type as ODbL. Source: <https://openweathermap.org/price>.
- **Arabic**: a `lang` parameter translates `weather.description`. Whether `ar` is in the supported list was not confirmed: the language list sits behind a "Learn more" link that did not load (openweathermap.org refused direct fetches from this machine; pages were read through a fetch proxy).
- **Note**: OpenWeather now recommends One Call 4.0 for new integrations. Check the 4.0 free allowance before picking it.
- **Why runner-up**: it needs a key and an account with billing set up, and Arabic text is the only thing it adds over Open-Meteo's code-to-label mapping.

## Prayer Times

### Local library vs API

| | `adhan` (adhan-js), local | AlAdhan API |
| --- | --- | --- |
| Offline for current and next month | Yes: pure computation, no runtime dependencies (package.json of 4.4.6). Measured: 62 days for Dubai computed in 4.9 ms with Bun. | Only if the client pre-fetches and caches the month calendars (`/v1/calendar/{year}/{month}`, measured: 31 days returned) |
| Cost and limits | None | Free, no key. Measured response headers: `RateLimit-Limit: 12` per second, `Cache-Control: public,max-age=3600` |
| Licence | MIT (<https://github.com/batoulapps/adhan-js>) | Public API; terms not reviewed (aladhan.com refused direct fetches) |
| Hijri date and Arabic names | Not included: hijri display needs `Intl.DateTimeFormat` with the `islamic-umalqura` calendar or a separate library | Included: `date.hijri` carries `month.ar` and `weekday.ar` (measured) |
| Agreement | Measured: Dubai 2026-12-01 Fajr 05:25 with `CalculationMethod.Dubai()` | Measured: same date, method 16 (Dubai), Fajr 05:25 |

**Pick: run `adhan` on the device** for every computed time, so the current and next month work offline by construction (US-3.2), and keep the calculation inside one port so the server and the mobile app share it. Use AlAdhan only as a test oracle and, optionally, for hijri holiday data. The two agree: measured Stockholm 2026-06-30 with Muslim World League, Hanafi, seventh-of-the-night gave Fajr 02:49 and Isha 22:54 from `adhan` against 02:49 and 22:53 from AlAdhan.

### What `adhan` supports (BR-15)

Source: <https://github.com/batoulapps/adhan-js/blob/master/METHODS.md>.

- **Calculation methods** (Fajr / Isha): Muslim World League (18° / 17°), Egyptian (19.5° / 17.5°), Karachi (18° / 18°), Umm al-Qura (18.5° / 90 min after Maghrib), Dubai (18.2° / 18.2°, plus 3-minute offsets on sunrise, Dhuhr, Asr, Maghrib), Qatar (18° / 90 min), Kuwait (18° / 17.5°), Moonsighting Committee (18° / 18° with seasonal adjustment and a shafaq setting: general, ahmer, abyad), Singapore (20° / 18°), Turkey (Diyanet approximation), Tehran (17.7° / 14°, Maghrib at 4.5°), North America (15° / 15°), and Other (custom angles).
- **Juristic school (Asr)**: Shafi (default, earlier Asr) and Hanafi (later Asr).
- **High-latitude rules**: middle of the night, seventh of the night, twilight angle, and `HighLatitudeRule.recommended(coordinates)` to pick one by location.
- **Polar circle (beyond about ±66.5°)**: `AqrabBalad` (nearest latitude with valid times, default), `AqrabYaum` (nearest day with valid times), or `Unresolved` (times invalid; check `isValid`). Source: README.
- **Other knobs**: per-prayer minute adjustments, rounding (nearest minute by default, up, or none), elevation adjustment for sunrise and sunset, Sunnah times (middle and last third of the night), Qibla direction. TypeScript types ship with the package.

### What AlAdhan supports

Measured from <https://api.aladhan.com/v1/methods> and live calls:

- **Methods** (24 plus custom): Jafari (0), Karachi (1), ISNA (2), MWL (3), Umm al-Qura (4), Egypt (5), Tehran (7), Gulf Region (8), Kuwait (9), Qatar (10), Singapore (11), France (12), Turkey (13), Russia (14), Moonsighting Committee (15), Dubai (16), JAKIM (17), Tunisia (18), Algeria (19), Kemenag Indonesia (20), Morocco (21), Portugal (22), Jordan (23), and custom (99) through `methodSettings`.
- **School**: `school=0` standard (Shafi), `school=1` Hanafi.
- **High latitude**: `latitudeAdjustmentMethod` 1 middle of the night, 2 one seventh, 3 angle based (measured: the response `meta` echoes each name).
- **Tuning**: a `tune` parameter adds minutes per prayer. Source: <https://aladhan.com/calculation-methods>.
- **Gotcha**: calendar timings come as strings with an offset suffix, for example `05:25 (+04)` (measured).

### Method coverage gap to decide

AlAdhan has Gulf Region, Jordan, Morocco, Algeria, Tunisia and Jafari; `adhan` does not ship those as named presets, but its custom angles and minute adjustments can reproduce them (inferred: Gulf Region is Fajr 19.5° with Isha 90 min, Jordan is 18° / 18° with Maghrib +5 min). The spec should list which named methods the app offers and define the missing ones as custom parameter sets.

## Exchange Rates (later phase, light depth)

- **Pick: ExchangeRate-API open access**, `https://open.er-api.com/v6/latest/{BASE}`. No key. Updates once a day; each response says when the next update is due. Rate-limited IPs get HTTP 429 for 20 minutes; the docs suggest one request per hour is safe. Attribution is required: a link to exchangerate-api.com reading "Rates By Exchange Rate API". Caching and personal or commercial conversion are allowed; redistributing the data is not. Source: <https://www.exchangerate-api.com/docs/free>. Measured: 166 currencies including AED, SAR, EGP, KWD, QAR, BHD, OMR and JOD.
- **Runner-up: Frankfurter** (ECB reference rates, no key). Measured: `/v1/currencies` returns 30 currencies and none of AED, SAR, EGP, KWD, QAR, so it cannot serve a Middle East audience on its own.
- **Display note**: these are reference mid-market rates, not bank buy/sell quotes. The brief's no-financial-advice boundary suggests labelling them as indicative.

## Metal Prices (later phase, light depth)

- **Pick: GoldAPI.io free plan**: 150 requests/month, no card, XAU, XAG, XPT, XPD, 72 currencies including AED, KWD and QAR, and karat grades 24k down to 10k (21k and 18k matter for Gulf gold buyers). Updates every 2 seconds. Source: <https://www.goldapi.io/>. Terms and attribution were not shown on the page and need a check before use.
- **Runner-up: metals.dev free plan**: 100 requests/month, data at most 60 seconds old, gold, silver, platinum, palladium plus industrial metals and LBMA fixes, any supported currency (AED and SAR appear in the docs' example), unit `g` or `toz`. API key required. Sources: <https://metals.dev/pricing>, <https://metals.dev/docs>.
- **Budget**: 150 requests a month is 5 a day, so the server must fetch once and share the result across all users; a per-user fetch would exhaust the quota on the first day.

## Freshness thresholds (BR-13, BR-14)

Each threshold is the source's own update cadence plus headroom, so a value is marked stale only when a refresh has actually failed, not merely because the source has not moved.

| Module | Refresh cadence | Stale when | Basis |
| --- | --- | --- | --- |
| Weather, current | every 30 min | last good fetch older than 3 h | Model runs update hourly to every 6 h (Open-Meteo docs); 3 h covers several missed refreshes but still catches a dead feed within a morning |
| Weather, daily forecast | with the current fetch | older than 12 h | A day's forecast stays useful for half a day |
| Prayer Times | computed locally, kept for current and next month | the cache does not cover today, the location moved enough to change the times (proposal: more than 10 km or a different time zone), or method, school or high-latitude settings changed | Times are deterministic, so age alone never makes them wrong |
| Exchange rates | every 6 h | older than 26 h | Source updates once a day; 26 h is one cycle plus 2 h of slack |
| Metal prices | at most every 6 h, server-side, shared | older than 24 h (weekends: show the Friday close with its timestamp, not a stale mark) | Free quota allows about 5 calls a day; markets close at weekends (inferred) |

The 10 km figure for prayer times is a guess to settle in the spec: a minute of prayer-time shift corresponds to roughly 25 km of east-west movement at Gulf latitudes (inferred: 360° per 24 h of solar time is 0.25° of longitude per minute, and 0.25° is about 25 km at 25°N), so 10 km keeps the drift under a minute.

## Open questions for the spec

1. Which named prayer methods does the app offer, and what is the default per country (for example Umm al-Qura in Saudi Arabia, Dubai or Gulf Region in the UAE)?
2. Hijri dates: `Intl` with `islamic-umalqura` locally, or AlAdhan's hijri data (which also carries holidays)? Local keeps offline intact.
3. Open-Meteo's free tier is non-commercial. Fine for the hackathon; a commercial launch needs a paid plan or a switch to OpenWeather.
4. Attribution placement: Open-Meteo and ExchangeRate-API both require a visible link where their data is shown.

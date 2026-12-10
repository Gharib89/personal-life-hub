# Prayer times use Umm al-Qura for every User, with no Juristic School

Prayer Times computes every User's times with the Umm al-Qura parameters, still on the device with `adhan` so every month works offline: Fajr at 18.5°, Isha 90 minutes after Maghrib (120 in Ramadan, which the app applies itself since `adhan` does not), and the standard Asr, when an object's shadow equals its length plus its noon shadow. There is no Calculation Method to choose and no Juristic School: the label shows the Default Location and "Umm al-Qura" (BR-15 now names the method alone), and the method no longer changes when the Default Location's country does, so the one-time switch prompt is gone. This departs from the spec (#33), which defaults the method and school by country and lets the User change both. We chose it to match Saudi Arabia's official Umm al-Qura times, which the team takes as the hub's one reference, and because one fixed convention removes a settings screen, a prompt and the country tables.

## Considered Options

- **The spec's country defaults, method and school changeable**: matches each country's local announcement, at the cost of two settings, a prompt and the default tables; this was the Approved page of 2026-12-10.
- **Umm al-Qura as the default, the method and school still changeable**: keeps a settings screen for the few who would change it.

## Consequences

- Users outside Saudi Arabia see Umm al-Qura times, not their local authority's: in Cairo on 10 December 2026, Fajr is 05:12 instead of the Egyptian 05:08, and Isha 18:25 instead of 18:18.
- Users who follow the Hanafi Asr (most of Pakistan, India, Bangladesh, Afghanistan and Turkey) see Asr earlier than theirs, about 40 minutes in Cairo in December, and cannot change it.
- At high latitude the automatic rule can move Fajr only, since Isha is a fixed interval after Maghrib.
- #55's criteria on country defaults, the school and the switch prompt fall away; its tests compare against AlAdhan's Umm al-Qura times.

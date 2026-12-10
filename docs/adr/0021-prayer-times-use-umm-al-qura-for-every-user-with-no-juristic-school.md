# Prayer Times use Umm al-Qura for every User, with no Juristic School

Prayer Times compute every User's times with one Calculation Method, Umm al-Qura, using `adhan`'s Umm al-Qura parameters on device, web and server: Fajr at 18.5°, Isha 90 minutes after Maghrib, and 120 minutes in Ramadan, which the hub applies itself since `adhan` does not. Asr is the standard time, when a shadow equals its object's length. There is no Calculation Method or Juristic School to choose, no country default, and no prompt when the Default Location's country changes. The basis line reads Default Location · Umm al-Qura, and the high-latitude rule joins it only on a day it changed a time. The owner approved this on the Prayer Times · Umm al-Qura design page on 2026-12-10, in place of the page that showed a per-country method and school.

We chose it because one method removes a settings panel, a per-country table with five custom parameter sets, and the country-change prompt, while the hub's hijri dates already follow Umm al-Qura.

## Considered Options

- **Method and school default from the Default Location's country and can be changed** (the spec's first reading, and the Prayer Times page approved earlier on 2026-12-10): rejected for the settings, the country table and the prompt it needs.

## Consequences

- Outside Saudi Arabia, times can differ from the local authority's by a few minutes, most at Fajr and Isha: in Riyadh on 10 December 2026, Umm al-Qura puts Fajr 4 minutes and Isha 11 minutes later than the Egyptian General Authority of Survey.
- Hanafi Users see the standard Asr, earlier than their own.
- The spec's BR-15 now asks for the location and the method on the label, not the school.
- Changing this later adds the settings back as Module settings; computed times are never stored, so nothing needs migrating.

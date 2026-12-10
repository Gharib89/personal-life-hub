# The prayer Calculation Method follows the Default Location's country, with no setting and no Juristic School

Prayer Times compute each day's times with `adhan` on device, web and server, using the Calculation Method of the Default Location's country from the spec's table: Saudi Arabia Umm al-Qura; UAE Dubai; Kuwait; Qatar; Egypt Egyptian General Authority of Survey; Jordan; other Gulf states Gulf Region; Morocco, Algeria and Tunisia each their own method; Pakistan Karachi; Turkey Diyanet; North America ISNA; elsewhere Muslim World League. Gulf Region, Jordan, Morocco, Algeria and Tunisia are custom parameter sets, since `adhan` has no preset for them. On Umm al-Qura, Isha in Ramadan is 120 minutes after Maghrib instead of 90, which the hub applies itself since `adhan` does not. Asr is the standard time, when a shadow equals its object's length.

There is no setting for the method or the school, and no prompt: when the Default Location moves to another country, the method follows. Times are shown on the Default Location's clock, in the Saved Location's time zone, never the device's. The basis line reads Default Location · Calculation Method, and the high-latitude rule joins it only on a day it changed a time.

The owner approved this on 2026-12-10 on the Prayer Times · method by country design page. We chose it because the country's method matches the times local mosques announce, while dropping the settings panel, the Juristic School and the country-change prompt keeps the screen and its state small.

## Considered Options

- **Method and school default from the country and can be changed, with a prompt on a country change** (the spec's first reading, and the first Prayer Times page): rejected for the settings panel, the stored choice and the prompt it needs.
- **Umm al-Qura for every User** (the first version of this ADR, the same day): rejected because outside Saudi Arabia its times drift from the local authority's. In Riyadh on 10 December 2026, Fajr is 4 minutes and Isha 11 minutes later under Umm al-Qura than under the Egyptian General Authority of Survey, and a User in Cairo would see Isha at a fixed 90 minutes after Maghrib.

## Consequences

- A User whose community follows another method than their country's has no way to choose it.
- Hanafi Users see the standard Asr, earlier than their own.
- The spec's BR-15 asks for the location and the method on the label, not the school.
- A Default Location whose time zone differs from the device's shows times on the location's clock, so tests cover that case and a day that crosses a daylight-saving change.
- Adding a choice later adds Module settings; computed times are never stored, so nothing needs migrating.

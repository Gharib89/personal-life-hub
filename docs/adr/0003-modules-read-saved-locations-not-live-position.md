# Weather and Prayer Times read Saved Locations, never the live position

Prayer Times computes for the **Default Location**, and Weather shows every **Saved Location**. Neither follows the device's live position, even when location permission is granted; the live position only fills in a new Saved Location when the User asks it to. A User who travels sees prayer times for home until they change their Default Location.

We chose this because the brief lists travel mode, which shifts the prayer location and weather while the User is away, as a stretch goal, so following the live position is that stretch goal and not MVP work. It also makes BR-23 hold by construction: withdrawing location permission changes nothing the User sees, and every Module that needs a place already runs on a manually entered one.

## Considered Options

- **Follow the live position, falling back to the Default Location**: rejected as travel mode under another name, and it makes prayer times and their notifications move whenever the device does.
- **Weather adds a live-position card, Prayer Times stays on the Default Location**: rejected for the MVP; it can return with travel mode.

## Consequences

- Prayer times need recomputing only when the Default Location or a Prayer Times setting changes, never on movement.
- The calculation-method default comes from the Default Location's country.
- Travel mode, when built, revisits this ADR.

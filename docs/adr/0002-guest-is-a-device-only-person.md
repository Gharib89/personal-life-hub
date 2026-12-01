# A Guest uses the hub on one device without signing up

The brief's only mention of a Guest User (§1, Target Users) defines one as "using the application without any external account connected", which also reads as a signed-in User who never connected Microsoft or Google. We chose the stronger meaning: a **Guest** has no hub account at all, so their data lives only on that device and they cannot connect an account, because Connected Account tokens are held server-side for a signed-in User (BR-25).

This makes the hub usable at first launch, before any sign-up, at the cost of a device-only mode the brief does not ask for: cross-device Layouts (BR-02), export and deletion of a server account (BR-24), and anything held on the server are unavailable until the Guest signs up. A reader of the brief would expect sign-up first; this is deliberate.

## Considered Options

- **A signed-in User with no Connected Account**: the narrower reading of the brief. Rejected: the owner chose the device-only meaning in the domain-model grilling.
- **No Guest term at all**: rejected for the same reason; the brief names the persona.

## Consequences

- Guest mode exists in the mobile app only; the web app always starts with sign-up or sign-in, because browser storage can be cleared without warning.
- AI features are off for a Guest and come on at sign-up; BR-22 already requires every Module to work with AI off.
- Signing up carries all of the Guest's device data into the new account. Signing in to an existing account asks whether to merge the device data into it as new Items in its Local containers, or to discard it.

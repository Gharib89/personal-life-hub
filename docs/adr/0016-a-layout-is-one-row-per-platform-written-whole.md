# A Layout is one row per platform, written whole, and an enabled Module it does not list shows last

Each User has one `modules` row per Module, holding whether it is enabled and its settings, and one `layouts` row per platform, web and mobile. A Layout row holds its whole arrangement as one ordered list of entries, each a Module with its span, its height and whether it is hidden (ADR 0015). Every arranging action rewrites that list, so it is one change carrying one base version (ADR 0010). An enabled Module the list does not name shows last at its default size, so a new account's empty list is the default Layout and a reset writes the empty list again. Disabling a Module writes only its `modules` row: the dashboard leaves out a disabled Module's entry on both Layouts, and the entry stays, so enabling the Module again puts it back where it was.

We chose a whole list because a reorder moves several Modules at once: with one row per Module on a Layout, a single drag would upload several changes, each with its own base, and two devices arranging at once could interleave them into an order neither made. One list makes a concurrent arrangement a Sync Conflict instead. Deriving the effect of disabling keeps that change to one row: rewriting both Layouts in the same change would need a change that spans rows, which the write API does not have.

## Considered Options

- **One row per Module per Layout, with a position**: finer-grained changes, rejected because a reorder becomes several changes that can interleave.
- **Store the default Layout on the account at sign-up**: rejected, since every Module a later phase adds would then need a migration to append it to every stored Layout as well.
- **Remove a disabled Module's entries from both Layouts**: rejected, since it needs one change to write three rows, and it would forget the Module's place.

## Consequences

- Hide and Remove both keep a Module off a Layout. Hide keeps its entry's place and size for when it is added back; Remove sends it last at its default size.
- A Module a later phase adds needs its `modules` row on every account, but no stored Layout changes: once enabled, it appears last on each.
- Two devices of one platform arranging at once meet as a Sync Conflict on the Layout row, never as a mixed order.

# Approved screens

The register of design pages Approved for building: a screen PR builds from the page the screen's row links. How the `needs-design` label waits on a row here: [the design gate](../agents/triage-labels.md#design-gate).

A page is Approved only when both hold: its canvas page carries an Approved sticky, and it has a row below. A page gets in when a team member (anyone the canvas is shared with for editing) puts the Approved sticky on it and a PR adds its row, with the date of approval and who approved it. A sticky with no row, or a row with no sticky, is not an approval.

The pages show what a screen looks like; they hold no design values. `DESIGN.md` and the typed tokens in `apps/app/src/core/ui/tokens.ts` stay canonical, and a page that disagrees with them is corrected from the repo, not the other way round ([ADR 0018](../adr/0018-the-repo-holds-the-design-values-and-the-design-pages-mirror-it.md)).

| Screen            | Canvas page                                                          | Approved   | Approver      |
| ----------------- | -------------------------------------------------------------------- | ---------- | ------------- |
| Shell and sign-in | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-shell>       | 2026-12-09 | Gharib89      |
| Dashboard         | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-dashboard>   | 2026-12-09 | Gharib89      |
| Tasks             | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-tasks>       | 2026-12-09 | Gharib89      |
| Preferences       | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-preferences> | 2026-12-09 | Gharib89      |
| Prayer Times      | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-prayer-uaq>  | 2026-12-10 | Gharib89      |
| Calendar          | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-calendar>    | 2026-12-10 | esraa-ghareeb |
| Rates             | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-rates>       | 2026-12-10 | Samaa-Mostafa |
| Bin               | <https://claude.ai/artifact/2k8ahPbJqqGNuhDr3hjMfX#page-bin>         | 2026-12-10 | esraa-ghareeb |

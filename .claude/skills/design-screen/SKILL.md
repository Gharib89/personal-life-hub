---
name: design-screen
description: Draw a needs-design issue's page on the Morrow · Screens canvas, refine it with the team, and register it in docs/design/screens.md once a team member approves it.
argument-hint: <issue number>
disable-model-invocation: true
---

# Design a screen

One `needs-design` issue in, one Approved **page** and one register PR out. The page lives on the Morrow · Screens canvas, the Design artifact every row of [`docs/design/screens.md`](../../../docs/design/screens.md) links; take its URL from there. The **team** is everyone the canvas is shared with for editing, and any of them can approve a page. `docs/agents/triage-labels.md#design-gate` says why the label waits on that register.

Before the first canvas call, `read` the canvas (Artifact tool, `action: "read"`): the reply carries the Design type's instructions, and they govern every file you read, write and publish on it. This skill adds only this repo's conventions on top.

## 1. Read the brief

`gh issue view <n>`. The issue carries `needs-design`; without it, stop and say so. From its body, its parent spec and the ADRs it cites, list:

- each screen it adds or changes, and the page id for it (lower-case kebab of the screen's name, as `notes`, `saved-locations`);
- every state its acceptance criteria name (empty, loading, error, offline, a Guest, a high latitude), plus desktop, phone, dark theme and Arabic, which every page shows;
- every open decision the body leaves to the page ("decide whether…").

Use GLOSSARY.md's terms on the page and in stickies. Read `DESIGN.md`, and open the Approved pages of the screens this one sits beside (the shell, the dashboard), so the new page matches them. When the screen is already built, run `/run-personal-life-hub` and screenshot today's screen first: the page then also says what changes from today.

If the canvas already has a page for this screen, read its status sticky: Draft goes to step 3, green Approved goes to step 4.

Done when the list covers every screen, state and open decision the issue names.

## 2. Draw the page

Add the page to the canvas index's `pages` and draw its artboards there, each file `<page-id>-<Name>.dc.html` with `page` set, built from the installed `morrow` design system (`project/ds/morrow/`). The usual frames, by sibling pages: desktop 1440, tablet 834, phone 390, phone dark, phone Arabic right-to-left, and one states frame. Add a frame for any state from step 1 they do not show.

Every value comes from `DESIGN.md` and `apps/app/src/core/ui/tokens.ts` ([ADR 0018](../../../docs/adr/0018-the-repo-holds-the-design-values-and-the-design-pages-mirror-it.md)). A value the screen needs that they lack is a question for the team in your reply, drawn meanwhile with the nearest token.

Three stickies, keyed by the page id like the sibling pages':

- `<page-id>-status`, fill blue: `Status: Draft, waiting for a team member's approval.`
- `<page-id>-sample`, fill gray: who the sample User is, where, and when, and that names and data are invented.
- `<page-id>-behaviour`, fill orange: what changes from today, and one line per open decision from step 1 with the answer the page draws.

Run the Design type's check of a new canvas, then hand back the `#page-<page-id>` link and the decisions the page made.

Done when every screen and state from step 1 has a frame and every open decision has its line in the behaviour sticky.

## 3. Refine in rounds

The team refines on the page (hand edits, stickies, comments) or in chat. Watch the canvas's comments with `ArtifactComments` and answer each in its own thread. Each round: re-read every artboard you will change, since a hand edit since your last read is a team member's and stays; change only what was asked; publish; reply with the link and one line on what changed.

The page stays Draft until a team member approves it: in chat, in a canvas comment, or by turning its status sticky green. Record who approved by their GitHub login, and ask for it when only a display name is known. On approval in chat or a comment, set the status sticky to fill green and `Status: Approved <YYYY-MM-DD> by <approver's GitHub login>. Build from this page; DESIGN.md and the app's tokens stay canonical (ADR 0018).` A page this one replaces gets its status sticky gray: `Status: Superseded <date> by the <name> page. Build nothing from this page.`

Done when the status sticky is green.

## 4. Register the page

Work in a worktree off `origin/main`, branch `docs/design-<page-id>-<n>`. Add one row per screen to the register: the screen's name, `<canvas url>#page-<page-id>`, the approval date and the approver's login. When the page settled a decision that contradicts the issue, its spec or an ADR, the same PR records it as an ADR (the `domain-modeling` skill), and the issue's body is amended with its original text kept in a `<details>` block.

Run `scripts/check.sh edit docs/design/screens.md` (and any other file changed), commit `docs(design): register the Approved <Screen> page`, and open the PR with the seven-section body `docs/contributing/coding-standards.md` requires. It says `Refs #<n>`, since the issue stays open until the screen ships, and `Shape: none, mechanical (one register row).` when the row is all it adds. #179 is the model. Give the PR a review round with the reviewers `docs/agents/ship.md` names, then merge when CI is green and the person running this skill says merge.

Done when the PR is merged. Hand back the PR link and say to run `/triage <n>`, which swaps `needs-design` for `ready-for-agent` now that the row exists.

# The repo holds the design values, and the design pages mirror it

Screens are designed on a shared Claude Design canvas against a Morrow design system page, and both can be edited by the whole team. The canonical design values still live in the repo: `DESIGN.md` for the rules and `apps/app/src/core/ui/tokens.ts` for the values. An approved design change reaches them through a PR, and the design system page is refreshed from the repo after that PR merges. We chose this because only the repo is checked: the contrast and tokens-only tests read `tokens.ts`, and reviewers compare UI code against `DESIGN.md` (#138). A design page as the source would drift unchecked, as it did when the team re-themed the canvas to Ocean and sunshine while the design system page still described Dawn.

## Considered Options

- **The design system page as the source, copied into the repo by a PR**: the team edits where they design, but nothing checks the page, and each copy is a manual step that can be skipped.
- **Both edited and kept in step by hand**: no single answer to "which value is right" when they disagree.

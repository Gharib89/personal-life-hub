# Coding standards

The standards every change in this repo is reviewed against. The `code-review` skill's Standards axis and every automated reviewer read this file; the ship profile names it under `## Coding standards`.

## Enforced by tooling

- prettier on every Markdown, JS/TS and GitHub Actions workflow file outside `.claude/skills/`, per `.pre-commit-config.yaml` and `.prettierrc.json` (single quotes, otherwise prettier defaults).
- markdownlint-cli2 on every Markdown file outside `.claude/skills/` except `.github/pull_request_template.md`, per `.pre-commit-config.yaml` and the rules in `.markdownlint.jsonc` and `.markdownlint-cli2.jsonc`.
- actionlint and zizmor (offline) on `.github/workflows/`, and ShellCheck on every shell script.
- gitleaks on the staged changes of every commit, per `.pre-commit-config.yaml` and `.gitleaks.toml`.
- `tsc --noEmit` in each workspace member, and the backend's Vitest suite, which needs Postgres on 127.0.0.1:54322 (`pnpm db:start` locally).
- In `apps/app`: its Vitest suite; dependency-cruiser for ADR 0013's import rules (`.dependency-cruiser.cjs`); and ESLint keeping `fetch` inside `core/api` (`eslint.config.mjs`). All three are pinned dev dependencies of the app.
- In `apps/app`'s Vitest suite, two design-system checks (ADR 0014): `core/ui/tests/tokens-only.test.ts` fails on a colour literal outside `core/ui/tokens.ts`, a spacing, radius, border-width or type-size number outside `core/ui`, or a left/right style key anywhere; `core/ui/tests/contrast.test.ts` holds every text/background token pair to WCAG AA in both themes.
- prettier and markdownlint-cli2 are pinned pnpm dev dependencies in the root `package.json`; the other tool versions are pinned in `.claude/hooks/cloud-setup.sh`.
- All of it runs through `scripts/check.sh` (the harness): `edit` after every Edit or Write, `turn` at every stop, `full` in the local gate.

## Written standards

- `GLOSSARY.md`: the ubiquitous language. A term a change introduces or renames lands here; prose elsewhere uses the glossary's spelling.
- `docs/agents/domain.md`: how the glossary and the ADRs in `docs/adr/` are kept, single-context.
- `DESIGN.md`: the app's visual direction. `core/ui`'s tokens and kit follow it; a screen builds from that kit and reads any other style value through `useTheme`.

## App layers

The Expo app (`apps/app/src/`) is sliced by feature over a small core, per ADR 0013, which holds the rules and the tool that enforces each. A module here is a feature or a `core/` area, not the glossary's **Module**. Where new code goes:

| Code                                                                                                                                           | Goes in                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| A route                                                                                                                                        | `app/`, one line that renders a feature's screen (sign-in and sign-up render `core/auth`'s)                                |
| Providers and the auth gate around the navigator                                                                                               | exported by `core/`, composed in `app/_layout.tsx`                                                                         |
| A screen                                                                                                                                       | a root file of `features/<name>/`, its entry point                                                                         |
| A component used by one feature                                                                                                                | `features/<name>/components/`                                                                                              |
| A hook holding data state                                                                                                                      | `features/<name>/hooks/`                                                                                                   |
| A repository and its query SQL                                                                                                                 | `features/<name>/data/`, taking the database as a parameter                                                                |
| A synced table and its row type                                                                                                                | `core/sync`'s schema, while one schema lists every table                                                                   |
| A feature's types and pure helpers                                                                                                             | `features/<name>/model.ts`                                                                                                 |
| What other features may use                                                                                                                    | `features/<name>/index.ts` or another root file                                                                            |
| The HTTP client; sync, `useDatabase`, the reactive query hook and `localWrite`; sign-in; UI; the language, translations and formatters; config | `core/api`, `core/sync`, `core/auth`, `core/ui`, `core/i18n`, `core/config`                                                |
| A string a screen shows                                                                                                                        | a key in `core/i18n`'s English and Arabic translation files, read through `useI18n`'s `t`                                  |
| A date, time or number a screen shows                                                                                                          | `useI18n`'s `format`, which applies the User's language, time zone and hijri display                                       |
| Code a second feature needs                                                                                                                    | the `core/` area it belongs to                                                                                             |
| A test                                                                                                                                         | the module's `tests/`, importing only its entry points (a hook under test is exported from `index.ts`) and `test-support/` |
| A helper several modules' tests share, or a Node stand-in for a native package                                                                 | `apps/app/test-support/`, which only a `tests/` folder imports                                                             |

## Conventions a reviewer should know

- **PR body: seven sections, in order.** `## Why the change`, `## Change outline`, `## Special things to note`, `## Needs attention`, `## Verification`, `## Review`, `## Attribution`. Every body carries all seven, template or not, because ship writes the headings it does not find; a missing one is a finding, and `## Attribution` last is what keeps a section rewrite from swallowing the footer.
- **PR body: `## Change outline` carries a Shape.** A `diff` fence over a call tree, control flow, pseudocode or component tree, under `## Change outline`. Text forms only; mermaid and HTML are out. One behavioural fence per PR, about 15 lines or fewer, with a carrier file tree after it only where the same edit lands in more than two files. Every node is a real symbol, each tree's root node carries its file path, and no line carries a line number. `Shape: none, mechanical (<kind>).` replaces the fence only where the reviewer's question is "did the text change correctly", never where it is "what does X now do"; silent absence is a finding either way.
- **A vocabulary the change extends is swept across the whole tree, sibling spellings included.** Grep the new term and the ones it sits beside, across every file rather than the ones the diff already opened; a stale spelling left in the copy nobody grepped reads as the current rule to the agent that finds it first.
- **History keeps the old word through a rename.** The sweep above stops at history: a changelog entry and an ADR keep the word as it was, since each records what was true when it was written.
- **A rule-shaped prose change reaches every item it governs, one outcome each.** Enumerate the items the rule names and check the change lands on each exactly once; an item the rewrite skipped, or one left carrying two answers, is where a reviewer finds five rounds of work.
- **Self-review edits reach every item.** The one-outcome-per-item rule above binds a fix a finding proposes as it binds any rule-shaped change: the finding names one item, and the next round finds its siblings still carrying the old answer.
- **A new test is run once with the fix reverted, and confirmed red.** A test written to prove a fix proves nothing until it has failed for the reason it exists: revert the hunk, watch the case fail, restore it, watch it pass. A vacuous assertion reads from a diff exactly like a sound one, so no reviewer catches this and the proof is the author's, before the push.
- **A negated fixture accompanies a test that asserts on prose.** Assert on a word the change introduced, and run the assertion once against the sentence with its meaning negated: it must fail. An assertion on a word the old text already held stays green whatever the change did.
- **New pattern-matching code is tested against adversarial inputs.** Delimiters inside the field, option groups, field-versus-line anchoring, and the path where the tooling itself fails; ten lines of regex read as correct and answer wrong on the input nobody wrote a case for.
- **A fix landed after review has its hunk re-read before the push.** Read the changed lines back out of the file, not out of the reply you are about to post; a fix applied to the wrong copy or applied by half costs a whole round to discover.
- **A diff that lowers the bar says so.** Five moves lower it: a test skipped or deleted; assertions removed from a test that stays; a new suppression (a `shellcheck disable`, an `eslint-disable`, a `noqa`, a `nosemgrep` or a `gitleaks:allow`); a stub or an empty catch standing in for behaviour; and a gate threshold or config loosened. Each is a finding unless the PR names it and says why, because the diff shows the change and not the coverage it gave up.
- **A contract the change alters has its callers found first.** Every caller, test, fixture, config entry, export and string or dynamic reference that a changed signature, return value or behaviour breaks is updated in the same diff, its test, validation and error handling kept, and a fix lands once in the shared code, not per caller. Grep the changed symbol across the tree before the first edit, because a caller left unchecked breaks where the diff does not show it.
- **A dependency the change adds says why the standard library and the repo's installed dependencies do not serve.** Prefer what the language ships or the repo already installs; a new dependency names, under the PR body's `## Special things to note`, the concrete requirement neither meets, because every one is a supply-chain and upgrade cost the repo carries for good.
- None recorded yet for this repo's own conventions.

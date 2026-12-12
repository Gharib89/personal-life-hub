# Morrow design: Calm

The app's visual direction is **Calm**: pale blue-white surfaces, one ocean-blue accent, a sunshine-yellow highlight for what is happening now, IBM Plex type and generous space. Karim chose Calm on 2026-12-06 from three prototype directions (#103), and on 2026-12-07 swapped its slate-and-blue palette for **Dawn** (cream, navy, teal and orange). On 2026-12-09 the team's approved design on the Morrow · Screens canvas replaced Dawn with this palette, **Ocean and sunshine**, and the sun mark with the Module-grid mark (#137). The prototype is on the throwaway branch `prototype/103-design-directions`, as `apps/app/src/features/design-prototype/`; it still shows the slate palette.

This file is the source for the token module and kit in `apps/app/src/core/ui/`. How the tokens reach components is in ADR 0014, and how Modules sit on the grid is in ADR 0015. This file is the authority: when it and the code disagree, fix one of them in the same change, as the coding standards' review rule says.

## Principles

- **Reading first.** The dashboard reads like a calm morning page. The greeting and the Modules carry the screen, and actions stay quiet: one primary button per view, with ghost buttons for the rest.
- **One accent, one highlight.** Blue marks the primary action, the selected state and each Module's icon. Sunshine yellow marks what is happening now and the one chosen among its kind: the next prayer, today, the current time, the Default Location, the add button. Buttons, selection and icons stay blue, so yellow stays rare enough to find. Every other surface is blue-white or white, and one navy card per page carries the day's briefing.
- **Air over density.** Spacing steps are large, and a card never fills edge to edge.
- **Direction-neutral.** Every component lays out with start/end, never left/right, and works unchanged in Arabic.

## Colour

Light/dark follows the device setting. Every token has a value in both themes.

| Token             | Light     | Dark      | Use                                                            |
| ----------------- | --------- | --------- | -------------------------------------------------------------- |
| `bg`              | `#f6f9fc` | `#0a1326` | Screen background                                              |
| `surface`         | `#ffffff` | `#121f38` | Cards, the top bar, inputs, sheets                             |
| `surfaceAlt`      | `#eef3f9` | `#192a47` | Secondary buttons, segmented track, badges                     |
| `border`          | `#d8e3f0` | `#2a3b5a` | Card and input borders, dividers                               |
| `text`            | `#14213d` | `#eaf1fb` | Body and headings                                              |
| `textMuted`       | `#55617a` | `#a5b2c8` | Captions, labels, placeholders, dates                          |
| `accent`          | `#1b63bd` | `#66a3ee` | Primary button, selection, Module icons                        |
| `onAccent`        | `#ffffff` | `#0a1326` | Text and icons on `accent`                                     |
| `accentSoft`      | `#e6f0fc` | `#16305a` | Selected rows, info banner, accent badge                       |
| `onAccentSoft`    | `#14478a` | `#cfe2fb` | Text and icons on `accentSoft`                                 |
| `signal`          | `#8f5b00` | `#f5b731` | "Due today" and other calls for attention                      |
| `danger`          | `#b42318` | `#f87171` | Destructive buttons, errors, falling values                    |
| `success`         | `#3f6212` | `#a3e635` | Done, rising values                                            |
| `warn`            | `#854d0e` | `#facc15` | Warnings                                                       |
| `highlight`       | `#f5b731` | `#f5b731` | The add button; "now" values on `inverse`; the highlight badge |
| `onHighlight`     | `#14213d` | `#0a1326` | Text and icons on `highlight`                                  |
| `inverse`         | `#14213d` | `#1b315a` | The page's navy feature card; the Toast                        |
| `onInverse`       | `#f6f9fc` | `#eaf1fb` | Text and icons on `inverse`                                    |
| `onInverseDanger` | `#ff8a80` | `#f87171` | A Toast's failure icon on `inverse`                            |

`highlight` is a fill and a colour on `inverse` only: on the light surfaces it falls below 4.5:1 (1.7:1 on `bg`), so amber text there is `signal`. The add button's plus is `onHighlight` (navy), since white on sunshine yellow is 1.8:1.

**Contrast.** A unit test asserts WCAG AA (4.5:1) in both themes for:

- each of `text`, `textMuted`, `accent`, `signal`, `danger`, `success` and `warn` on each of `bg`, `surface` and `surfaceAlt`;
- `onAccent` on `accent`, `onAccentSoft` on `accentSoft`, `onHighlight` on `highlight` and `onInverse` on `inverse`;
- `surface` on `danger`, the danger button's label;
- `highlight` on `inverse`;
- `onInverseDanger` on `inverse`, a Toast's icon.

All of these pairs pass today.

## Type

- **Font:** IBM Plex Sans for Latin text and IBM Plex Sans Arabic for Arabic, in weights 400, 500 and 600. On the web the family stack is IBM Plex Sans, then IBM Plex Sans Arabic, so the browser picks the face per glyph. Android and iOS take one family per text, so a text in Arabic script takes the Arabic face. Each weight is its own font file, chosen by family name and never by `fontWeight`.
- **Italic:** no italic font file is loaded. Only a Note's `*italic*` text is slanted, by `Text`'s `italic`, which the platform draws by slanting the upright face.
- **Arabic numerals:** Arabic text shows Arabic-Indic digits (٠١٢٣) and English text Latin digits, in numbers, dates and times alike. `core/i18n`'s formatters pin them, so the web and Android agree.

| Style     | Size | Line height | Weight | Use                                    |
| --------- | ---- | ----------- | ------ | -------------------------------------- |
| `display` | 34   | 41          | 400    | The greeting; large values like `24°`  |
| `title`   | 22   | 32          | 600    | Screen and section titles              |
| `heading` | 17   | 25          | 600    | Card titles, sheet titles              |
| `body`    | 15   | 22          | 400    | Everything else; 500 for button labels |
| `caption` | 13   | 19          | 400    | Labels, dates, badges, helper text     |

Text aligns to `auto`, so it follows the language direction.

## Space, radius, elevation

| Token             | Value                                                 |
| ----------------- | ----------------------------------------------------- |
| `space.xs`        | 6                                                     |
| `space.sm`        | 10                                                    |
| `space.md`        | 16                                                    |
| `space.lg`        | 24                                                    |
| `space.xl`        | 40                                                    |
| `radius.sm`       | 8                                                     |
| `radius.md`       | 12                                                    |
| `radius.lg`       | 16                                                    |
| `radius.pill`     | 999                                                   |
| `elevation.card`  | `0 1px 2px rgba(19,35,58,.06)`                        |
| `elevation.tab`   | `0 1px 2px rgba(0,0,0,.12)`                           |
| `elevation.toast` | `0 6px 20px rgba(0,0,0,.22)`                          |
| `motion.toast`    | short 4000 ms, long 8000 ms, enter 250 ms, rise 12 px |

Cards rely on their 1 px `border`, and the shadow only softens them, so the dark theme needs no separate elevation. A Toast floats over the screen, so it takes the deeper `elevation.toast`.

## Grid

These are ADR 0015's numbers as tokens:

- **Columns:** 4 at ≥ 1024 px, 2 at 768–1023 px and 1 below.
- **Row height:** 80 px.
- **Gutter (`grid.gap`):** 20 px.
- **Card size:** a Module's width is its span × the column width plus the gaps between, and its height is rows × 80 plus the gaps between.

The dashboard content is a centred column at most 1200 px wide. The side padding is `space.xl` on wide screens and `space.md` on one-column screens.

## Icons

- **Family:** Feather, from `@expo/vector-icons`.
- **Size:** body size + 3 (18 px).
- **Colour:** an icon takes the colour of its text. Module icons use `accent`.
- **Direction:** directional icons (chevrons and arrows) mirror in Arabic.
- **Semantic names:** the kit maps a semantic name to a glyph (`calendar`, `tasks` → `check-square`, `note` → `file-text`, `money` → `dollar-sign`, `cloud`, `sun`, `sunrise`, `sunset`, `chevron`, `chevronDown` → `chevron-down`, `arrow`, `back` → `chevron-left`, `close` → `x`, `home`, `grid`, `plus`, `search`, `bell`, `settings`, `alert` → `alert-triangle`, `inbox`, `check`, `move`, `resize` → `maximize-2`, `pin` → `map-pin`, `pinned` → `bookmark`, `locate` → `navigation`, `more` → `more-horizontal`, `repeat`, `clock`). Screens use the semantic names, never the glyphs.

## Components

All components read the tokens through `useTheme`.

- **Controls:**
  - Every control (a button, a text input, a select, a switch or checkbox row) is 44 px tall, from one token (`control.height`).
  - Everything tappable has a touch target of at least 44 × 44 px: a list row, a segmented tab, a top bar link, a tab bar tab and a select option included.
  - A control focused from the keyboard shows a 2 px `accent` outline 2 px off its edge (`control.focusWidth` and `control.focusOffset`). On an inverse card the outline is the card's text colour, `onInverse`. On the web a pointer press shows no outline, except on a text input, which the browser treats as keyboard focus however it was focused. Android and iOS cannot tell a keyboard's focus from a tap's, so there any focused control shows it after a tap too.
- **Row:** controls side by side with a `space.sm` gap, centred across the row, wrapping onto a new line on a narrow screen. A labelled field and the button that acts on it sit in a row aligned to their bottom edge instead, so the button lines up with the input and not its label.

- **Screen:** the `bg` background and the centred content column, with the grid's side padding. A form screen narrows the column to 480 px.
- **Top bar:**
  - On `surface` with a bottom hairline `border`.
  - It holds the wordmark: the mark plus "Morrow", and in Arabic "مورو" with "Morrow" under it in `caption` `textMuted`.
  - From 768 px the four Destinations follow as links (icon and label), the active one in `accent` text on `accentSoft`.
  - From 1024 px search is a field ("Search Events, Tasks and Notes", flexible, capped width); below it, a tablet included, search is an icon button. Below 768 px there are no links.
  - The settings icon button sits at the end, and there is no bell. Search does nothing yet; settings opens Preferences.
  - Its content lines up with the content column, at most `grid.maxContentWidth` wide and centred.
- **Navigation:**
  - Below 768 px a bottom tab bar holds Home, Calendar, Tasks and Notes on every platform: each an icon over a `caption` label, active in `accent` and bold, on `surface` with a top hairline `border`, padded for the bottom safe area.
  - From 768 px the same Destinations are the top bar's links.
  - A disabled Module's Destination hides.
  - One list of Destinations feeds the tab bar, the links and the Add chooser.
- **Add:**
  - The sunshine-yellow `highlight` button.
  - On Home it opens a "Create" chooser: a Sheet below 768 px and an anchored Menu from 768 px. A row whose feature is not built is disabled, with a "Coming soon" badge.
  - On a feature tab Add creates that tab's own thing, and a tab shows no Add until its feature exists.
  - Below 768 px Add floats at the bottom end above the tab bar; Arrange keeps its label.
  - In Arrange mode Add hides, in the header and as the floating button.
- **Menu:** a popover anchored under its trigger and aligned to the trigger's end edge, on `surface` with a 1 px `border`, `radius.md` and card elevation. A transparent scrim behind it closes it. Its rows are at least 44 px tall: an optional `accent` icon and a `body` label, in `danger` for a destructive choice, dimmed when disabled, pressed and hovered like a Button, with a hairline `border` between groups.
- **Sign-in and sign-up:** a form-width card (as a Card) centred on `bg`: the wordmark, the title ("Sign in" or "Create account") over a `textMuted` lead line, Email and Password, a full-width primary button reading the title, then a ghost link to the other form at the start.
  - An empty field shows its field error and sends nothing; a rejected request shows a Toast.
  - While it sends, the button is busy and reads "Signing in…" or "Creating account…", and the fields and the link are locked.
  - There is no guest path until the **Guest** path is designed.
- **Placeholder Destination:** a Destination whose feature is not built yet (today the Calendar) shows its title with a "Coming soon" badge on the title's centre line, today's date in `caption` `textMuted`, and an empty state naming what will show there.
- **Preferences header:** a back arrow (a ghost icon button that mirrors in Arabic) and the title. There is no top bar: Preferences opens over the whole shell, and Back returns to the tab it came from.
- **Greeting header:**
  - The date in `textMuted`, gregorian · hijri.
  - The greeting in `display` 400.
  - A row with the segmented range (Today / Week / Month) at the start, and the ghost "Arrange" button and `highlight` "Add" button at the end.
  - In Arrange mode that row becomes an `accent` "Arrange mode" badge, the hint naming this platform's Layout, the ghost "Modules" and "Reset to default" buttons and a primary "Done". Below 768 px the badge and Done share the row, the hint sits under it, and Modules and Reset move below the Layout.
  - The greeting is "Good morning" before 12:00, "Good afternoon" before 17:00 and "Good evening" after, by the User's time zone, followed by the display name when there is one.
- **Tasks screen:**
  - From 1024 px a 260 px list (`control.tasks.navWidth`) sits beside the Tasks, which grow to 720 px (`control.tasks.listMaxWidth`), `space.xl` apart. The list holds "Views" (Today, Overdue, Completed, with `sun`, `alert` and `check`) and "Task Lists" (each with `tasks`), each group under a `caption` 600 `textMuted` label (`space.md` above it, except the first, and `space.xs` below), then a ghost "New Task List". Each item is drawn as a SettingsLayout section, the chosen one's label in `body` 500, with the count of its open Tasks at its end in `caption` `textMuted` (Completed shows none) and a neutral "Default" badge on the Default Task List.
  - Below 1024 px the header's title is a switcher: the selected view's or Task List's name in `title` and a `chevronDown`, opening the same list in a Sheet; choosing one closes it.
  - Under the title, 2 px below it (`control.tasks.lineGap`), a `caption` `textMuted` line: today's date and the open count in Today ("Thursday, December 3, 2026 · 4 open"), "N open" in Overdue, "N completed" in Completed and "Task List · N open" in a Task List. A Task List's header ends in a `more` icon button whose Menu renames it (in a Dialog) or moves it earlier or later; New Task List asks for the name in the same Dialog.
  - Quick add ("Add a Task", or "Add a Task to Work" in a Task List named Work), then the Tasks. Its Add is disabled until the screen knows the Default Task List. Open Tasks run by due date, then due time, untimed after timed, then by title.
  - A Task row: the Checkbox, then the title in `body` over a meta line in `caption` `textMuted`, its items `space.sm` apart and 2 px between wrapped lines, each glyph 14 px (`control.tasks.metaIcon`). The meta line holds the due time alone when it is due today, else its short date (with the time after it), in `danger` with an `alert` glyph once overdue; a Recurring Task's `repeat` and frequency; the priority as a badge only when it is High (signal) or Low (neutral), so a Normal Task shows none; `check` and the Subtasks done; and, outside a Task List, `tasks` and its Task List's name. Rows have a hairline `border` between them; a completed Task's title is struck through in `textMuted`; the Task open in the editor sits on `accentSoft` with `radius.md` corners, widened by `space.sm` on each side so its content stays in line, and drops its divider.
  - A Task List's completed Tasks stay folded under a ghost "Show N completed" with a `chevronDown`, which opens them under the open ones and then reads "Hide completed".
  - Before the first sync the loading state shows in place of the Tasks; with none, the empty state ("No Tasks here", "Add one above."); a failed write shows an error Banner above them.
- **Card (the Module frame):**
  - `surface`, a 1 px `border`, `radius.lg`, `space.md` padding and `space.sm` gaps.
  - A title row with the icon in `accent` and the title in `heading`, ending in the Module's head (such as the Tasks count and its All Tasks link) where it has one.
  - A Module not built yet ends its title row in a "Coming soon" badge and shows one `textMuted` line about itself as its body.
  - It fills its grid cell.
  - In Arrange mode the body dims, the title row ends in a `more` icon button opening the Module's actions Menu (move, resize, hide, remove) and a `move` drag handle, a `resize` handle sits at the card's end corner, and a resize drag previews the new size with a 2 px `accent` outline.
  - The inverse tone, for the one feature card per page: on `inverse`, with its icon in `highlight` and its title in `onInverse`. Its children write in `onInverse`, with "now" values in `highlight`.
- **Button:**
  - `radius.md`, `space.md` side padding, label in `body` 500, with an optional leading icon.
  - It takes the alignment its parent gives it, or its own: start, center or end. A block Button fills its parent's width.
  - Kinds:
    - primary: `accent` with `onAccent`;
    - secondary: `surfaceAlt` with `text` and a 1 px border;
    - ghost: transparent with `accent`; a ghost with a label has no side padding, so its label lines up with the text above it, and an icon-only ghost keeps `space.md`;
    - danger: `danger` with `surface`;
    - highlight: `highlight` with `onHighlight`, for Add.
  - Pressed is 0.8 opacity, and hover on web is 0.92.
  - Busy: while the promise its action returns runs, or while the caller marks it busy, the platform spinner in the label's colour takes the icon's place, a screen reader hears it as busy, and further presses do nothing.
- **Text input:** `surface`, a 1 px `border`, `radius.md`, an optional leading icon in `textMuted`, and the label above it in `caption` 500 `textMuted`. With `hideLabel` the caption is dropped where the context says what the field is, and the label stays its accessible name. A `suffix` is a muted `body` unit after the input, such as "days" after a number: the input then sizes to its content, 32 px at least, so the unit follows the number.
- **Caption label:** the `caption` 500 `textMuted` label a Text input, Select or picker carries, `space.xs` above its control (`Labelled`). A control with no label of its own, such as Segmented tabs in a form, sits under one.
- **Text box:** a multi-line text input for longer text, such as a Task's notes: the Text input with `multiline`, in its look with the label above it, with sentence capitals and autocorrect on. It starts 88 px tall (`control.textAreaMinHeight`), about three lines, grows with its text up to 220 px (`control.textAreaMaxHeight`) and scrolls past that, and shrinks again as text is deleted. On the web the browser sizes it to its text (CSS `field-sizing`); a browser without that keeps it 88 px and scrolls. A Field error shows under it as under a Text input.
- **Quick add:** a one-line field that adds an item when Enter is pressed, such as "Add a Task" above a list. One `surface` box with a 1 px `border`, `radius.md` and the control height, holding the input (its placeholder, such as "Add a Task", is also its accessible name) and a primary "Add" Button with a `plus` icon flush on its end edge, square on its start side and over the box's border. Enter or Add adds the trimmed text, then the field clears and keeps focus for the next item; blank text adds nothing. Disabled, while the screen does not yet know where an item goes, Add is dimmed as a disabled Button, neither it nor Enter adds, and the typed text stays.
- **Field error:** under the input, an alert icon and the error in `caption` `danger`, and the input's border turns `danger`. The error is announced as it appears, the input is marked invalid, and the error is the input's description to a screen reader (its hint on Android and iOS).
- **Select:**
  - Looks like an input, with a trailing chevron-down.
  - The open state gets an `accent` border and an option list below it, padded by the focus outline's width and gap so a focused option's outline shows.
  - The selected option is on `accentSoft` with a check and `radius.sm` corners.
  - An optional leading icon in `textMuted`, as a Text input's.
  - A long list scrolls inside `control.selectListMaxHeight`.
  - On mobile the list may open as a sheet instead.
- **Date picker:** picks a calendar day, drawn by the kit on every platform rather than the platform's own picker (ADR 0019).
  - Closed, it looks like a Select with a leading `calendar` icon, showing the day short ("Wed 9 Dec") or "No date".
  - It opens a Sheet titled with the field's label. A header row has the month and year in `heading` between ghost icon buttons for the previous and next month (each named for that month, the arrows mirroring in Arabic).
  - Below it a seven-column grid: the weekday heads in `caption` 500 `textMuted` (two letters in English, one in Arabic), starting on the User's first day of week Preference, then whole weeks, the days of the months before and after in `textMuted`. Each day is 44 px tall with its number in a 40 px circle (`control.dayCircle`): today has a 2 px `accent` ring (`control.todayRing`) and `accent` text, the chosen day an `accent` fill with `onAccent` text, both 600.
  - Under the grid, Chips for Today, Tomorrow and No date; then Cancel (secondary) and Done (primary) in place of the Sheet's close button. The choice is a draft until Done.
  - Arabic lays it out right to left with Arabic-Indic digits.
  - Keyboard: one day is in the tab order (the chosen day, else today, else the 1st). The arrows move a day (left and right swapped in Arabic) or a week, Home and End to the week's start and end, Page Up and Page Down a month, a move past the shown month shows that month, and Enter or Space chooses the focused day.
  - Screen reader: the grid is named by its month, which is announced as it changes; each day is named by its full date, the chosen day is selected and today is the current date.
- **Time picker:** a Select with a leading `clock` icon listing "No time" and every half hour of the day in 24-hour time ("07:00", in Arabic-Indic digits in Arabic). A stored time between the half hours, set elsewhere, gets its own row in order.
- **Switch:** 44 × 26, with an `accent` track when on and `border` when off. The thumb mirrors in Arabic.
- **Checkbox:** 20 px, `radius.sm`, `accent` fill with an `onAccent` check when on, and a `textMuted` outline when off.
- **Segmented tabs:**
  - A `surfaceAlt` track with `radius.md` and 3 px padding.
  - Each tab is 44 px tall; the active tab is `surface` with a hairline shadow and `caption` 600.
  - Inactive tabs are `caption` 500 `textMuted`.
  - It sizes to its tabs; with `fill` it stretches to its container's width and each tab takes an equal share, as under a form's caption label. An optional `label` names the group for a screen reader.
- **Badge:** pill-shaped, `caption` 500.
  - Tones: neutral (`surfaceAlt` / `textMuted`), accent (`accentSoft` / `onAccentSoft`), signal and success (`surfaceAlt` with their colour), highlight (`highlight` / `onHighlight`) for the current or chosen one: the next prayer, today in the Prayer month, the Default Location.
- **Banner:** `radius.md`, `space.md` padding, a 4 px start border, and a leading icon.
  - Info is on `accentSoft` with an `accent` border, its icon and text in `onAccentSoft`.
  - Error is on `surfaceAlt` with a `danger` border and icon, and its text in `text`.
- **List row:** an optional leading element, a title with an optional caption subtitle, an optional trailing element and a chevron, and a 1 px `border` divider except on the last row.
- **Empty, loading and error states:**
  - Centred, with an icon (inbox, the platform spinner in `accent`, alert in `danger`), a `heading` and a muted line.
  - The error state has a secondary "Try again" button.
  - A screen waiting for its first sync shows an `info` Banner above its content instead ("Waiting for the first sync..."), and each Module still waiting shows its own loading state. The Tasks screen is the exception: its header and quick add stay, and the loading state takes the Tasks' place, as its Approved page draws it.
- **Sheet:**
  - A 45 % black scrim, and a `surface` panel at most 560 px wide.
  - Top corners at `radius.lg + space.xs`, with a grab handle in `border`.
  - It rises from the bottom on every platform.
  - It ends in a secondary close button, unless its content ends in its own actions (as the Date picker's Cancel and Done), which close it instead.
- **Editor panel:** a form that edits one item, such as the Task editor: its title and an icon-only Close in a head row, the fields scrolling under it, and an ActionBar with Cancel and the primary Save at its foot.
  - As a full-height sheet: the Sheet's scrim, width and top corners, rising from `space.lg` below the top of the screen (and its safe area) to the bottom, its foot padded on `surface` for the bottom safe area, with no grab handle. Only Close, Cancel, Save, Escape on the web or the system back closes it; the scrim does not, so a stray tap never drops a draft.
  - As a side panel: from 1024 px on a screen with a list beside it, the panel sits in the screen at the Sheet's width and full height, with a 1 px `border` hairline on its start edge and no scrim, so the list stays usable.
- **Dialog:** a decision the User has to answer, such as a confirmation.
  - A 45 % black scrim and, centred on it with `space.md` clear of the screen's edges, a `surface` panel at most 560 px wide, with a 1 px `border`, `radius.lg` and card elevation.
  - The title in `title`, then the body, with `space.lg` padding and `space.md` gaps, then its ActionBar.
  - Only an action, Escape on the web or the system back closes it; the scrim does not, so a stray tap never answers the question.
  - On the web focus moves to its first control as it opens, stays inside it, and returns to the control that opened it when it closes.
- **ActionBar:** a row of actions along the foot of a Dialog or a form, on `surface` under a 1 px `border` hairline, with `space.md` by `space.lg` padding and `space.sm` gaps. The other actions come first and the primary last, at the end edge in reading direction: on the right in English and on the left in Arabic. A form on a phone uses the `fill` look: the primary takes the row's free width and the side padding narrows to `space.md`.
- **SettingsLayout:** settings split into sections.
  - From 1024 px a 280 px list of the sections sits beside the chosen section's page, which is at most 640 px wide, `space.lg` apart. Each section in the list is an icon in `textMuted` and its label in `text`, 44 px tall with `radius.md` corners, 2 px apart; the chosen one is `onAccentSoft` on `accentSoft`. Pressed is 0.8 opacity, and hover on web is 0.92, as on a Button. With none chosen the first one's page shows.
  - Below 1024 px the list shows alone, as list rows in a card with each section's summary under its label and a chevron. Choosing one shows its page alone, and the screen's back returns to the list.
- **FormSection:** a group of settings: its title in `heading`, then its SettingsRows in a card, `space.sm` below. The card is `surface` with a 1 px `border`, `radius.lg`, `space.md` side padding and card elevation, with a hairline `border` between rows.
- **SettingsRow:** one setting: its label in `body` with an optional caption in `caption` `textMuted` under it, then its control at the end, `space.md` apart, with `space.sm` above and below a control that is 44 px tall, so every row is at least 64 px, one without a control included. A control that shows a value to change (a select) takes up to 280 px; a switch or a plain value keeps its own width. The control writes no label of its own: the row's label is its accessible name.
- **Chip:** a selectable choice, for a filter or an option. A toggle button 44 px tall with `space.md` side padding, `radius.md` and a 1 px edge, its label in `body`. Unselected is `surfaceAlt` with `text` and a `border` edge; selected is `accent` with `onAccent` and an `accent` edge. Pressed is 0.8 opacity, and hover on web is 0.92, as on a Button. A screen reader hears it as pressed or not on the web, and as selected or not on Android and iOS, which have no pressed state.
- **Toast:**
  - A message that something failed (a save, a sign-in, a sync), announced as an alert. One shows at a time; a new one replaces it.
  - An `inverse` bar with `onInverse` text, floating `space.lg` below the top of the screen (below the safe area), centred, `space.md` clear of the sides on a phone and at most 560 px wide. At least 44 px tall, `radius.md`, `space.sm` padding (`space.md` at the start) and `elevation.toast`. It does not move the layout.
  - A leading alert icon in `onInverseDanger`, and an optional action on its end in `body` 500 `highlight`, which also closes it. Its focus outline is `onInverse`.
  - Short lasts 4 s and long 8 s; without a length it is long with an action and short without one. The countdown pauses while the pointer is over it or its action has keyboard focus, and resumes with the time it had left.
  - It slides 12 px down and fades in over 250 ms; with reduced motion it appears in place.
  - The app mounts its provider once, in the root layout, and a screen shows one through `useToast`. A Modal covers it, so a Modal that shows Toasts wraps its content in a `ToastLayer`, where the Toast then draws, still one at a time. A Toast showing when that Modal closes closes with it.
- **Save status:** beside a setting that saves as it changes, in `caption` 500 with a leading icon.
  - Saved: a check and "Saved" in `success`.
  - Not saved: an alert icon and "Not saved" in `danger`, then a ghost "Try again" button, busy while the retry runs.
  - Both are announced as a status, so a retry's change from Not saved to Saved is heard.
  - The save error pattern: a failed save shows a Toast whose action is Try again, and leaves Not saved beside the value until a retry succeeds.

## Logo and name

The app is called **Morrow**. The Arabic transliteration **مورو** appears only in the wordmark. The launcher label and web title are "Morrow" in both languages.

- **The mark:** the Module grid, a dashboard of three tiles and a sun in a soft square.
  - A 48-unit square with a 12-unit radius in `#1857a8`.
  - Three 12-unit tiles with a 3.5-unit radius in `#e6f0fc`, at 11 and 25 units across and down: the top-start tile full, the other two at 62 % opacity.
  - A sun in the fourth cell, a circle of radius 6.5 centred at 31, 31 in `#f5b731`.
  - The mark keeps these colours in both themes; they live in `tokens.ts` as `mark`, beside the palettes.
  - Sources: [light](docs/design/morrow-mark-light.svg) and [dark](docs/design/morrow-mark-dark.svg), the same mark.
  - The app icon, the Android adaptive icon's foreground, the light and dark splash images and the favicon are PNGs rendered from these sources into `apps/app/assets/images/`, which `apps/app/app.json` points at. Re-render them when the mark changes:
    - The 1024 px app icon is the light mark without its corner radius, because the OS masks the corners itself.
    - The adaptive foreground is the mark's tiles and sun without its square, at 1.5 × on the 108-unit canvas. The 26.5-unit-wide glyph then spans about 40 units, well inside the 66-unit safe zone the launcher's mask never crops.
    - The splash images are the wordmark, with "Morrow" in each scheme's `text` colour, centred on a transparent 1024 px square that it spans 92 % of; `node apps/app/scripts/render-splash.mjs` draws them from the light mark's SVG and the bundled IBM Plex Sans, so re-run it rather than scaling a smaller PNG, which is what made them look pixelated. `app.json` shows them 200 px wide: Android 12 and later show the splash image only inside a 192 dp circle on a 288 dp canvas, and the wordmark's corners, about 191 dp apart, stay inside it.
    - Both the SVG sources and `app.json` copy token colours, so change them with the tokens and re-render: the SVGs use the `mark` colours; the adaptive background (`mark.square`) and the splash backgrounds (`bg` in each scheme) in `app.json` copy them, and `apps/app/src/core/ui/tests/app-config.test.ts` fails when they drift.
    - The favicon is the light mark at 64 px.
- **The wordmark:** the mark, then "Morrow" in IBM Plex Sans 600 at 0.62 × the mark's size, with 0.2 letter spacing. It heads the top bar and the sign-in and sign-up forms.
  - In Arabic the name reads "مورو" in IBM Plex Sans Arabic 600 at the `heading` size, with no letter spacing, which would pull its joined letters apart. In the top bar "Morrow" is a `caption` line under it; the sign-in and sign-up forms, whose text is all Arabic, show the Arabic name alone.

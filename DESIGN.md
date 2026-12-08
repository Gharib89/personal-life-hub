# Morrow design: Calm

The app's visual direction is **Calm**: warm cream surfaces, one teal accent, an orange highlight for what is happening now, IBM Plex type and generous space. Karim chose Calm on 2026-12-06 from three prototype directions (#103), and on 2026-12-07 swapped its slate-and-blue palette for this one, **Dawn**: cream, navy, teal and orange. The prototype is on the throwaway branch `prototype/103-design-directions`, as `apps/app/src/features/design-prototype/`; it still shows the slate palette.

This file is the source for the token module and kit in `apps/app/src/core/ui/`. How the tokens reach components is in ADR 0014, and how Modules sit on the grid is in ADR 0015. When this file and the code disagree, fix one of them in the same change.

## Principles

- **Reading first.** The dashboard reads like a calm morning page. The greeting and the Modules carry the screen, and actions stay quiet: one primary button per view, with ghost buttons for the rest.
- **One accent, one highlight.** Teal marks the primary action, the selected state and each Module's icon. Orange marks what is happening now: the next prayer, the current time, the add button. Every other surface is cream or white, and one navy card per page carries the day's briefing.
- **Air over density.** Spacing steps are large, and a card never fills edge to edge.
- **Direction-neutral.** Every component lays out with start/end, never left/right, and works unchanged in Arabic.

## Colour

Light/dark follows the device setting. Every token has a value in both themes.

| Token          | Light     | Dark      | Use                                         |
| -------------- | --------- | --------- | ------------------------------------------- |
| `bg`           | `#f4eee4` | `#0e1621` | Screen background                           |
| `surface`      | `#ffffff` | `#16212e` | Cards, the top bar, inputs, sheets          |
| `surfaceAlt`   | `#faf6ef` | `#1d2a39` | Secondary buttons, segmented track, badges  |
| `border`       | `#e6dccb` | `#2c3a4b` | Card and input borders, dividers            |
| `text`         | `#14202e` | `#efe8dc` | Body and headings                           |
| `textMuted`    | `#5c6470` | `#a3acb8` | Captions, labels, placeholders, dates       |
| `accent`       | `#0f6b5c` | `#4cc2a9` | Primary button, selection, Module icons     |
| `onAccent`     | `#ffffff` | `#0e1621` | Text and icons on `accent`                  |
| `accentSoft`   | `#fbe9d3` | `#3b2a16` | Selected rows, info banner, accent badge    |
| `onAccentSoft` | `#7c3d0c` | `#f8d9b0` | Text and icons on `accentSoft`              |
| `signal`       | `#a14a06` | `#f0a24b` | "Due today" and other calls for attention   |
| `danger`       | `#b42318` | `#f87171` | Destructive buttons, errors, falling values |
| `success`      | `#3f6212` | `#a3e635` | Done, rising values                         |
| `warn`         | `#854d0e` | `#facc15` | Warnings                                    |
| `highlight`    | `#ec9a3f` | `#f0a24b` | The add button; "now" values on `inverse`   |
| `onHighlight`  | `#13233a` | `#0e1621` | Text and icons on `highlight`               |
| `inverse`      | `#13233a` | `#22344b` | The page's navy feature card                |
| `onInverse`    | `#f4eee4` | `#efe8dc` | Text and icons on `inverse`                 |

`highlight` is a fill and a colour on `inverse` only: on cream it falls below 4.5:1, so orange text on the light surfaces is `signal`. The add button's plus is `onHighlight` (navy), since white on orange is 2.3:1.

**Contrast.** A unit test asserts WCAG AA (4.5:1) in both themes for:

- each of `text`, `textMuted`, `accent`, `signal`, `danger`, `success` and `warn` on each of `bg`, `surface` and `surfaceAlt`;
- `onAccent` on `accent`, `onAccentSoft` on `accentSoft`, `onHighlight` on `highlight` and `onInverse` on `inverse`;
- `surface` on `danger`, the danger button's label;
- `highlight` on `inverse`.

All of these pairs pass today.

## Type

- **Font:** IBM Plex Sans for Latin text and IBM Plex Sans Arabic for Arabic, in weights 400, 500 and 600. On the web the family stack is IBM Plex Sans, then IBM Plex Sans Arabic, so the browser picks the face per glyph. Android and iOS take one family per text, so a text in Arabic script takes the Arabic face. Each weight is its own font file, chosen by family name and never by `fontWeight`.
- **Arabic numerals:** Arabic text shows Arabic-Indic digits (٠١٢٣) and English text Latin digits, in numbers, dates and times alike. `core/i18n`'s formatters pin them, so the web and Android agree.

| Style     | Size | Line height | Weight | Use                                     |
| --------- | ---- | ----------- | ------ | --------------------------------------- |
| `display` | 34   | 41          | 400    | The greeting; large values like `24°`   |
| `title`   | 22   | 32          | 600    | Screen and section titles, the wordmark |
| `heading` | 17   | 25          | 600    | Card titles, sheet titles               |
| `body`    | 15   | 22          | 400    | Everything else; 500 for button labels  |
| `caption` | 13   | 19          | 400    | Labels, dates, badges, helper text      |

Text aligns to `auto`, so it follows the language direction.

## Space, radius, elevation

| Token            | Value                          |
| ---------------- | ------------------------------ |
| `space.xs`       | 6                              |
| `space.sm`       | 10                             |
| `space.md`       | 16                             |
| `space.lg`       | 24                             |
| `space.xl`       | 40                             |
| `radius.sm`      | 8                              |
| `radius.md`      | 12                             |
| `radius.lg`      | 16                             |
| `radius.pill`    | 999                            |
| `elevation.card` | `0 1px 2px rgba(19,35,58,.06)` |

Cards rely on their 1 px `border`, and the shadow only softens them, so the dark theme needs no separate elevation.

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
- **Semantic names:** the kit maps a semantic name to a glyph (`calendar`, `tasks` → `check-square`, `note` → `file-text`, `money` → `dollar-sign`, `cloud`, `sun`, `sunrise`, `sunset`, `chevron`, `chevronDown` → `chevron-down`, `arrow`, `back` → `chevron-left`, `close` → `x`, `home`, `grid`, `plus`, `search`, `bell`, `settings`, `alert` → `alert-triangle`, `inbox`, `check`, `move`, `resize` → `maximize-2`). Screens use the semantic names, never the glyphs.

## Components

All components read the tokens through `useTheme`.

- **Screen:** the `bg` background and the centred content column, with the grid's side padding. A form screen narrows the column to 480 px.
- **Top bar:**
  - On `surface` with a bottom hairline `border`.
  - It holds the wordmark: the mark plus "Morrow", and in Arabic "مورو" with "Morrow" under it in `caption` `textMuted`.
  - From 768 px the four destinations follow as links (icon and label), the active one in `accent` text on `accentSoft`, then the search field ("Search Events, Tasks and Notes", flexible, capped width).
  - Below 768 px there are no links and the search field is an icon button.
  - The bell and settings icon buttons sit at the end. Search and the bell do nothing yet; settings opens Preferences.
- **Navigation:**
  - Below 768 px a bottom tab bar holds Home, Calendar, Tasks and Notes on every platform: each an icon over a `caption` label, active in `accent` and bold, on `surface` with a top hairline `border`, padded for the bottom safe area.
  - From 768 px the same destinations are the top bar's links.
  - A disabled Module's destination hides.
  - One list of destinations feeds the tab bar, the links and the Add chooser.
- **Add:**
  - The orange `highlight` button.
  - On Home it opens a "Create" chooser: a Sheet below 768 px and an anchored Menu from 768 px. A row whose feature is not built is disabled, with a "Coming soon" badge.
  - On a feature tab Add creates that tab's own thing, and a tab shows no Add until its feature exists.
  - Below 768 px Add floats at the bottom end above the tab bar, and Arrange shrinks to an icon.
- **Menu:** a popover anchored under its trigger and aligned to the trigger's end edge, on `surface` with a 1 px `border`, `radius.md` and card elevation. A transparent scrim behind it closes it.
- **Preferences header:** a back arrow (a ghost icon button that mirrors in Arabic) and the title. There is no top bar: Preferences opens over the whole shell, and Back returns to the tab it came from.
- **Greeting header:**
  - The date in `textMuted`, gregorian · hijri.
  - The greeting in `display` 400.
  - A row with the segmented range (Today / Week / Month) at the start, and the ghost "Arrange" button and `highlight` "Add" button at the end.
  - The greeting is "Good morning" before 12:00, "Good afternoon" before 17:00 and "Good evening" after, by the User's time zone, followed by the display name when there is one.
- **Card (the Module frame):**
  - `surface`, a 1 px `border`, `radius.lg`, `space.md` padding and `space.sm` gaps.
  - A title row with the icon in `accent` and the title in `heading`.
  - It fills its grid cell.
  - In Arrange mode the title row ends in a `move` drag handle, a `resize` handle sits at the card's end corner, and a resize drag previews the new size with a 2 px `accent` outline.
  - The inverse tone, for the one feature card per page: on `inverse`, with its icon in `highlight` and its title in `onInverse`. Its children write in `onInverse`, with "now" values in `highlight`.
- **Button:**
  - `radius.md`, `space.sm` × `space.md` padding, label in `body` 500, with an optional leading icon.
  - Kinds:
    - primary: `accent` with `onAccent`;
    - secondary: `surfaceAlt` with `text` and a 1 px border;
    - ghost: transparent with `accent`;
    - danger: `danger` with `surface`;
    - highlight: `highlight` with `onHighlight`, for Add.
  - Pressed is 0.8 opacity, and hover on web is 0.92.
- **Text input:** `surface`, a 1 px `border`, `radius.md`, an optional leading icon in `textMuted`, and the label above it in `caption` 500 `textMuted`.
- **Select:**
  - Looks like an input, with a trailing chevron-down.
  - The open state gets an `accent` border and an option list below it.
  - The selected option is on `accentSoft` with a check.
  - On mobile the list may open as a sheet instead.
- **Switch:** 44 × 26, with an `accent` track when on and `border` when off. The thumb mirrors in Arabic.
- **Checkbox:** 20 px, `radius.sm`, `accent` fill with an `onAccent` check when on, and a `textMuted` outline when off.
- **Segmented tabs:**
  - A `surfaceAlt` track with `radius.md` and 3 px padding.
  - The active tab is `surface` with a hairline shadow and `caption` 600.
  - Inactive tabs are `caption` 500 `textMuted`.
- **Badge:** pill-shaped, `caption` 500.
  - Tones: neutral (`surfaceAlt` / `textMuted`), accent (`accentSoft` / `onAccentSoft`), signal and success (`surfaceAlt` with their colour).
- **Banner:** `radius.md`, `space.md` padding, a 4 px start border, and a leading icon.
  - Info is on `accentSoft` with an `accent` border, its icon and text in `onAccentSoft`.
  - Error is on `surfaceAlt` with a `danger` border and icon, and its text in `text`.
- **List row:** an optional leading element, a title with an optional caption subtitle, an optional trailing element and a chevron, and a 1 px `border` divider except on the last row.
- **Empty, loading and error states:**
  - Centred, with an icon (inbox, the platform spinner in `accent`, alert in `danger`), a `heading` and a muted line.
  - The error state has a secondary "Try again" button.
- **Sheet:**
  - A 45 % black scrim, and a `surface` panel at most 560 px wide.
  - Top corners at `radius.lg + space.xs`, with a grab handle in `border`.
  - It rises from the bottom on every platform.

## Logo and name

The app is called **Morrow**. The Arabic transliteration **مورو** appears only in the wordmark. The launcher label and web title are "Morrow" in both languages.

- **The mark:** a sun half-risen over the horizon, in a soft square.
  - A 48-unit square with a 12-unit radius in `inverse`.
  - A half-disc sun in `highlight`, and a horizon bar in `onInverse`.
  - A shorter second bar below at 60 % opacity.
  - Sources: [light](docs/design/morrow-mark-light.svg) and [dark](docs/design/morrow-mark-dark.svg).
  - The app icon, the Android adaptive icon's foreground, the light and dark splash images and the favicon are PNGs rendered from these sources into `apps/app/assets/images/`, which `apps/app/app.json` points at. Re-render them when the mark changes:
    - The 1024 px app icon is the light mark without its corner radius, because the OS masks the corners itself.
    - The adaptive foreground is the light mark's sun and bars without its square, at 1.5 × on the 108-unit canvas. The 32-unit-wide glyph then spans 48 units, well inside the 66-unit safe zone the launcher's mask never crops.
    - The splash images are the light and dark marks, shown 120 px wide.
    - Both the SVG sources and `app.json` copy token colours, so change them with the tokens and re-render: the SVGs use `inverse`, `highlight` and `onInverse`; the adaptive background is light `inverse`; and the splash backgrounds are `bg` in each scheme.
    - The favicon is the light mark at 64 px.
- **The wordmark:** the mark, then "Morrow" in IBM Plex Sans 600 at 0.62 × the mark's size, with 0.2 letter spacing.
  - In Arabic the name reads "مورو" in IBM Plex Sans Arabic, with "Morrow" as a `caption` line under it.

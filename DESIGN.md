# Morrow design: Calm

The app's visual direction is **Calm**: slate surfaces, one blue accent, IBM Plex type and generous space. Karim chose it on 2026-12-06 from three prototype directions (#103). The prototype is on the throwaway branch `prototype/103-design-directions`, as `apps/app/src/features/design-prototype/`.

This file is the source for the token module and kit in `apps/app/src/core/ui/`. How the tokens reach components is in ADR 0014, and how Modules sit on the grid is in ADR 0015. When this file and the code disagree, fix one of them in the same change.

## Principles

- **Reading first.** The dashboard reads like a calm morning page. The greeting and the Modules carry the screen, and actions stay quiet: one primary button per view, with ghost buttons for the rest.
- **One accent.** Blue marks the primary action, the selected state and each Module's icon. Every other surface is slate.
- **Air over density.** Spacing steps are large, and a card never fills edge to edge.
- **Direction-neutral.** Every component lays out with start/end, never left/right, and works unchanged in Arabic.

## Colour

Light/dark follows the device setting. Every token has a value in both themes.

| Token          | Light     | Dark      | Use                                         |
| -------------- | --------- | --------- | ------------------------------------------- |
| `bg`           | `#f8fafc` | `#0b1120` | Screen background                           |
| `surface`      | `#ffffff` | `#111827` | Cards, the top bar, inputs, sheets          |
| `surfaceAlt`   | `#f1f5f9` | `#1e293b` | Secondary buttons, segmented track, badges  |
| `border`       | `#e2e8f0` | `#334155` | Card and input borders, dividers            |
| `text`         | `#0f172a` | `#e2e8f0` | Body and headings                           |
| `textMuted`    | `#475569` | `#94a3b8` | Captions, labels, placeholders, dates       |
| `accent`       | `#2563eb` | `#60a5fa` | Primary button, selection, Module icons     |
| `onAccent`     | `#ffffff` | `#0b1120` | Text and icons on `accent`                  |
| `accentSoft`   | `#dbeafe` | `#1e3a5f` | Selected rows, info banner, accent badge    |
| `onAccentSoft` | `#1e3a8a` | `#dbeafe` | Text and icons on `accentSoft`              |
| `signal`       | `#2563eb` | `#60a5fa` | "Due today" and other calls for attention   |
| `danger`       | `#b91c1c` | `#f87171` | Destructive buttons, errors, falling values |
| `success`      | `#15803d` | `#4ade80` | Done, rising values                         |
| `warn`         | `#92400e` | `#facc15` | Warnings                                    |

**Contrast.** A unit test asserts WCAG AA (4.5:1) in both themes for:

- each of `text`, `textMuted`, `accent`, `signal`, `danger`, `success` and `warn` on each of `bg`, `surface` and `surfaceAlt`;
- `onAccent` on `accent`;
- `onAccentSoft` on `accentSoft`.

All of these pairs pass today.

## Type

- **Font:** IBM Plex Sans for Latin text and IBM Plex Sans Arabic for Arabic, in weights 400, 500 and 600. On the web the family stack is IBM Plex Sans, then IBM Plex Sans Arabic, so the browser picks the face per glyph. Android and iOS take one family per text, so a text in Arabic script takes the Arabic face. Each weight is its own font file, chosen by family name and never by `fontWeight`.
- **Arabic numerals:** they follow the language formatting that #38 sets up.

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
| `elevation.card` | `0 1px 2px rgba(15,23,42,.06)` |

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
- **Semantic names:** the kit maps a semantic name to a glyph (`calendar`, `tasks` → `check-square`, `note` → `file-text`, `money` → `dollar-sign`, `cloud`, `sun`, `sunrise`, `sunset`, `chevron`, `arrow`, `plus`, `search`, `bell`, `settings`, `alert` → `alert-triangle`, `inbox`, `check`). Screens use the semantic names, never the glyphs.

## Components

All components read the tokens through `useTheme`.

- **Screen:** the `bg` background and the centred content column, with the grid's side padding. A form screen narrows the column to 480 px.
- **Top bar (the dashboard's, #39):** on `surface` with a bottom border. It holds the wordmark, the search field (hidden on one-column screens), then the bell and settings icons at the end.
- **Greeting header:**
  - The date in `textMuted`, gregorian · hijri.
  - The greeting in `display` 400.
  - A row with the segmented range (Today / Week / Month) at the start, and the ghost "Arrange" button and primary "Add" button at the end.
- **Card (the Module frame):**
  - `surface`, a 1 px `border`, `radius.lg`, `space.md` padding and `space.sm` gaps.
  - A title row with the icon in `accent` and the title in `heading`.
  - It fills its grid cell.
- **Button:**
  - `radius.md`, `space.sm` × `space.md` padding, label in `body` 500, with an optional leading icon.
  - Kinds:
    - primary: `accent` with `onAccent`;
    - secondary: `surfaceAlt` with `text` and a 1 px border;
    - ghost: transparent with `accent`;
    - danger: `danger` with `surface`.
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
  - A 48-unit square with a 12-unit radius in `accent`.
  - A half-disc sun and a horizon bar in `onAccent`.
  - A shorter second bar below at 60 % opacity.
  - Sources: [light](docs/design/morrow-mark-light.svg) and [dark](docs/design/morrow-mark-dark.svg).
  - #104 turns the mark into the app icon, the adaptive icon, the splash screen and the favicon.
- **The wordmark:** the mark, then "Morrow" in IBM Plex Sans 600 at 0.62 × the mark's size, with 0.2 letter spacing.
  - In Arabic the name reads "مورو" in IBM Plex Sans Arabic, with "Morrow" as a `caption` line under it.

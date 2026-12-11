// The design tokens: the one source of colours, spacing, type, radius, elevation and grid values in app code.
// DESIGN.md records the Calm direction they come from; change the two together. Components read them through
// `useTheme`, never by importing a colour directly, so light and dark stay a device setting.

export type Scheme = 'light' | 'dark';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  onAccentSoft: string;
  signal: string;
  danger: string;
  success: string;
  warn: string;
  highlight: string;
  onHighlight: string;
  inverse: string;
  onInverse: string;
  /** A failure's icon on the inverse surface: a Toast's. */
  onInverseDanger: string;
};

/** Every text colour passes WCAG AA on every background in its scheme (tests/contrast.test.ts). */
export const palettes: Record<Scheme, Palette> = {
  light: {
    bg: '#f6f9fc',
    surface: '#ffffff',
    surfaceAlt: '#eef3f9',
    border: '#d8e3f0',
    text: '#14213d',
    textMuted: '#55617a',
    accent: '#1b63bd',
    onAccent: '#ffffff',
    accentSoft: '#e6f0fc',
    onAccentSoft: '#14478a',
    signal: '#8f5b00',
    danger: '#b42318',
    success: '#3f6212',
    warn: '#854d0e',
    highlight: '#f5b731',
    onHighlight: '#14213d',
    inverse: '#14213d',
    onInverse: '#f6f9fc',
    onInverseDanger: '#ff8a80',
  },
  dark: {
    bg: '#0a1326',
    surface: '#121f38',
    surfaceAlt: '#192a47',
    border: '#2a3b5a',
    text: '#eaf1fb',
    textMuted: '#a5b2c8',
    accent: '#66a3ee',
    onAccent: '#0a1326',
    accentSoft: '#16305a',
    onAccentSoft: '#cfe2fb',
    signal: '#f5b731',
    danger: '#f87171',
    success: '#a3e635',
    warn: '#facc15',
    highlight: '#f5b731',
    onHighlight: '#0a1326',
    inverse: '#1b315a',
    onInverse: '#eaf1fb',
    onInverseDanger: '#f87171',
  },
};

/**
 * The Module-grid mark's colours (docs/design/morrow-mark-light.svg). The mark is the brand, not a themed surface,
 * so it is the same in both schemes.
 */
export const mark = {
  square: '#1857a8',
  tile: '#e6f0fc',
  sun: '#f5b731',
  /** The opacity of the two tiles beside the full one. */
  fadedTile: 0.62,
};

/** The sheet's scrim, the same in both schemes. */
export const scrim = 'rgba(0, 0, 0, 0.45)';

export type Weight = 'regular' | 'medium' | 'bold';

/**
 * Each weight is its own font file, loaded by `FontsProvider` under these names. A weight is chosen by family,
 * never by `fontWeight`, which would make a browser synthesize bold over the semibold file.
 */
export const fonts: Record<'latin' | 'arabic', Record<Weight, string>> = {
  latin: {
    regular: 'IBMPlexSans_400Regular',
    medium: 'IBMPlexSans_500Medium',
    bold: 'IBMPlexSans_600SemiBold',
  },
  arabic: {
    regular: 'IBMPlexSansArabic_400Regular',
    medium: 'IBMPlexSansArabic_500Medium',
    bold: 'IBMPlexSansArabic_600SemiBold',
  },
};

export type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'caption';

export const typeScale: Record<
  TextVariant,
  { fontSize: number; lineHeight: number; weight: Weight }
> = {
  display: { fontSize: 34, lineHeight: 41, weight: 'regular' },
  title: { fontSize: 22, lineHeight: 32, weight: 'bold' },
  heading: { fontSize: 17, lineHeight: 25, weight: 'bold' },
  body: { fontSize: 15, lineHeight: 22, weight: 'regular' },
  caption: { fontSize: 13, lineHeight: 19, weight: 'regular' },
};

export const space = { xs: 6, sm: 10, md: 16, lg: 24, xl: 40 };

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

/** Cards rely on their 1 px border; the shadow only softens them, so dark needs no separate value. */
export const elevation = {
  card: '0px 1px 2px rgba(19, 35, 58, 0.06)',
  tab: '0px 1px 2px rgba(0, 0, 0, 0.12)',
  /** A Toast floats over the screen, so it takes a deeper shadow than a card's. */
  toast: '0px 6px 20px rgba(0, 0, 0, 0.22)',
};

/** ADR 0015's grid. */
export const grid = {
  /** The narrowest window with 4 columns, and with 2; below it, 1. */
  breakpoints: { four: 1024, two: 768 },
  rowHeight: 80,
  gap: 20,
  maxRows: 8,
  /** The dashboard's centred column. */
  maxContentWidth: 1200,
};

export const iconSize = 18;

/** Fixed control sizes, so a component never invents its own. */
export const control = {
  /** Every control's height, and the least width and height of anything tappable (DESIGN.md, Components). */
  height: 44,
  /** The keyboard focus outline's width, and its gap from the control's edge. */
  focusWidth: 2,
  focusOffset: 2,
  switch: { width: 44, height: 26, inset: 3 },
  checkbox: { size: 20, border: 1.5, glyph: 16 },
  segmentedInset: 3,
  hairline: 1,
  bannerEdge: 4,
  /** The outline a resize drag in Arrange mode previews the new size with. */
  arrangeOutline: 2,
  sheetMaxWidth: 560,
  sheetHandle: { width: 40, height: 4 },
  formMaxWidth: 480,
  /**
   * The Morrow mark's drawn size, and the 48-unit artboard its geometry is scaled from (docs/design); the name
   * beside it is `nameScale` times the mark's size, with `tracking` letter spacing (DESIGN.md, Logo and name).
   */
  wordmark: { size: 32, artboard: 48, nameScale: 0.62, tracking: 0.2 },
  searchMaxWidth: 360,
  menuMinWidth: 220,
  /** How tall a searchable Select's list grows in its sheet before it scrolls. */
  selectListMaxHeight: 280,
  /** A multi-line text box's least and greatest height: about three lines, and about eight before it scrolls. */
  textAreaMinHeight: 88,
  textAreaMaxHeight: 220,
  /** The least width of a Field's input that has a suffix, so the unit follows even an empty number. */
  suffixInputMinWidth: 32,
  /** A DatePicker day's circle inside its 44 px target, and the ring that marks today. */
  dayCircle: 40,
  todayRing: 2,
  /** The floating Add button's diameter. */
  fab: 56,
  toastMaxWidth: 560,
  /**
   * SettingsLayout's list of sections beside the page on desktop, the gap between its items, and how wide the page
   * beside it grows; `controlWidth` is the most a SettingsRow's control takes from its label.
   */
  settings: {
    listWidth: 280,
    listGap: 2,
    pageMaxWidth: 640,
    controlWidth: 280,
  },
  /**
   * The Tasks screen: its views and Task Lists beside the list from the four-column width, how wide the list grows,
   * the glyph before a row's meta item, and the gap between stacked lines (a title and its caption, wrapped meta).
   */
  tasks: {
    navWidth: 260,
    listMaxWidth: 720,
    metaIcon: 14,
    lineGap: 2,
  },
};

/** Timings, in milliseconds. */
export const motion = {
  /** How long a Toast shows (DESIGN.md, Components), how long it takes to slide in, and how far (px) it slides. */
  toast: { short: 4000, long: 8000, enter: 250, rise: 12 },
};

/** Interaction feedback, as opacity. */
export const opacity = { pressed: 0.8, hovered: 0.92, disabled: 0.5 };

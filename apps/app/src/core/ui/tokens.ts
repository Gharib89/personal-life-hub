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
};

/** Every text colour passes WCAG AA on every background in its scheme (tests/contrast.test.ts). */
export const palettes: Record<Scheme, Palette> = {
  light: {
    bg: '#f4eee4',
    surface: '#ffffff',
    surfaceAlt: '#faf6ef',
    border: '#e6dccb',
    text: '#14202e',
    textMuted: '#5c6470',
    accent: '#0f6b5c',
    onAccent: '#ffffff',
    accentSoft: '#fbe9d3',
    onAccentSoft: '#7c3d0c',
    signal: '#a14a06',
    danger: '#b42318',
    success: '#3f6212',
    warn: '#854d0e',
    highlight: '#ec9a3f',
    onHighlight: '#13233a',
    inverse: '#13233a',
    onInverse: '#f4eee4',
  },
  dark: {
    bg: '#0e1621',
    surface: '#16212e',
    surfaceAlt: '#1d2a39',
    border: '#2c3a4b',
    text: '#efe8dc',
    textMuted: '#a3acb8',
    accent: '#4cc2a9',
    onAccent: '#0e1621',
    accentSoft: '#3b2a16',
    onAccentSoft: '#f8d9b0',
    signal: '#f0a24b',
    danger: '#f87171',
    success: '#a3e635',
    warn: '#facc15',
    highlight: '#f0a24b',
    onHighlight: '#0e1621',
    inverse: '#22344b',
    onInverse: '#efe8dc',
  },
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
  /** The Morrow mark's drawn size, and the 48-unit artboard its geometry is scaled from (docs/design). */
  wordmark: { size: 32, artboard: 48 },
  searchMaxWidth: 360,
  menuMinWidth: 220,
  /** The floating Add button's diameter. */
  fab: 56,
};

/** Interaction feedback, as opacity. */
export const opacity = { pressed: 0.8, hovered: 0.92, disabled: 0.5 };

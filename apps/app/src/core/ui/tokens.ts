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
};

/** Every text colour passes WCAG AA on every background in its scheme (tests/contrast.test.ts). */
export const palettes: Record<Scheme, Palette> = {
  light: {
    bg: '#f8fafc',
    surface: '#ffffff',
    surfaceAlt: '#f1f5f9',
    border: '#e2e8f0',
    text: '#0f172a',
    textMuted: '#475569',
    accent: '#2563eb',
    onAccent: '#ffffff',
    accentSoft: '#dbeafe',
    onAccentSoft: '#1e3a8a',
    signal: '#2563eb',
    danger: '#b91c1c',
    success: '#15803d',
    warn: '#92400e',
  },
  dark: {
    bg: '#0b1120',
    surface: '#111827',
    surfaceAlt: '#1e293b',
    border: '#334155',
    text: '#e2e8f0',
    textMuted: '#94a3b8',
    accent: '#60a5fa',
    onAccent: '#0b1120',
    accentSoft: '#1e3a5f',
    onAccentSoft: '#dbeafe',
    signal: '#60a5fa',
    danger: '#f87171',
    success: '#4ade80',
    warn: '#facc15',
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
  card: '0px 1px 2px rgba(15, 23, 42, 0.06)',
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
  sheetMaxWidth: 560,
  sheetHandle: { width: 40, height: 4 },
  formMaxWidth: 480,
};

/** Interaction feedback, as opacity. */
export const opacity = { pressed: 0.8, hovered: 0.92, disabled: 0.5 };

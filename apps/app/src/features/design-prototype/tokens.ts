// PROTOTYPE (#103), throwaway: the three candidate directions' tokens. Not the real token module.

export type Scheme = 'light' | 'dark';
export type DirectionKey = 'calm' | 'warm' | 'crisp';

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

export type IconFamily = 'Feather' | 'Ionicons' | 'MaterialCommunityIcons';

export type Direction = {
  key: DirectionKey;
  name: string;
  summary: string;
  font: string;
  fontLinks: string;
  iconFamily: IconFamily;
  radius: { sm: number; md: number; lg: number; pill: number };
  space: { xs: number; sm: number; md: number; lg: number; xl: number };
  type: {
    display: number;
    title: number;
    heading: number;
    body: number;
    caption: number;
  };
  weight: { regular: '400'; medium: '500'; bold: '600' | '700' };
  elevation: { card: string };
  grid: { gap: number; rowHeight: 80 };
  palettes: Record<Scheme, Palette>;
};

const gf = (families: string[]) =>
  `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`;

export const DIRECTIONS: Record<DirectionKey, Direction> = {
  calm: {
    key: 'calm',
    name: 'Calm',
    summary: 'Slate with a blue accent, airy, IBM Plex',
    font: "'IBM Plex Sans', 'IBM Plex Sans Arabic', system-ui, sans-serif",
    fontLinks: gf([
      'IBM+Plex+Sans:wght@400;500;600',
      'IBM+Plex+Sans+Arabic:wght@400;500;600',
    ]),
    iconFamily: 'Feather',
    radius: { sm: 8, md: 12, lg: 16, pill: 999 },
    space: { xs: 6, sm: 10, md: 16, lg: 24, xl: 40 },
    type: { display: 34, title: 22, heading: 17, body: 15, caption: 13 },
    weight: { regular: '400', medium: '500', bold: '600' },
    elevation: { card: '0 1px 2px rgba(15,23,42,0.06)' },
    grid: { gap: 20, rowHeight: 80 },
    palettes: {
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
    },
  },
  warm: {
    key: 'warm',
    name: 'Warm regional',
    summary: 'Sand and deep teal, rounded, Readex Pro',
    font: "'Readex Pro', system-ui, sans-serif",
    fontLinks: gf(['Readex+Pro:wght@400;500;600']),
    iconFamily: 'Ionicons',
    radius: { sm: 12, md: 20, lg: 28, pill: 999 },
    space: { xs: 6, sm: 10, md: 16, lg: 22, xl: 32 },
    type: { display: 30, title: 21, heading: 16, body: 15, caption: 13 },
    weight: { regular: '400', medium: '500', bold: '600' },
    elevation: { card: '0 6px 18px rgba(60,40,10,0.08)' },
    grid: { gap: 16, rowHeight: 80 },
    palettes: {
      light: {
        bg: '#f7f1e6',
        surface: '#fffaf1',
        surfaceAlt: '#efe4d0',
        border: '#e0d2b8',
        text: '#2a211a',
        textMuted: '#6b5a48',
        accent: '#0f5e5c',
        onAccent: '#fffaf1',
        accentSoft: '#d6ebe6',
        onAccentSoft: '#0b4544',
        signal: '#9a4320',
        danger: '#a8321e',
        success: '#2f6b2f',
        warn: '#8a5a00',
      },
      dark: {
        bg: '#14110d',
        surface: '#1f1a14',
        surfaceAlt: '#2b241b',
        border: '#3d3326',
        text: '#f3e9d8',
        textMuted: '#bfae95',
        accent: '#5ec2b7',
        onAccent: '#10201f',
        accentSoft: '#1d3a37',
        onAccentSoft: '#c9efe9',
        signal: '#f0a27a',
        danger: '#f2a08f',
        success: '#9fd49a',
        warn: '#e9c46a',
      },
    },
  },
  crisp: {
    key: 'crisp',
    name: 'Crisp dense',
    summary: 'Ink on white, tight spacing, Inter + Noto Sans Arabic',
    font: "'Inter', 'Noto Sans Arabic', system-ui, sans-serif",
    fontLinks: gf([
      'Inter:wght@400;500;600;700',
      'Noto+Sans+Arabic:wght@400;500;600;700',
    ]),
    iconFamily: 'MaterialCommunityIcons',
    radius: { sm: 3, md: 4, lg: 6, pill: 999 },
    space: { xs: 4, sm: 6, md: 10, lg: 14, xl: 20 },
    type: { display: 24, title: 17, heading: 14, body: 13, caption: 12 },
    weight: { regular: '400', medium: '500', bold: '700' },
    elevation: { card: 'none' },
    grid: { gap: 8, rowHeight: 80 },
    palettes: {
      light: {
        bg: '#fafafa',
        surface: '#ffffff',
        surfaceAlt: '#f4f4f5',
        border: '#d4d4d8',
        text: '#09090b',
        textMuted: '#52525b',
        accent: '#09090b',
        onAccent: '#ffffff',
        accentSoft: '#e4e4e7',
        onAccentSoft: '#09090b',
        signal: '#c2410c',
        danger: '#b91c1c',
        success: '#15803d',
        warn: '#92400e',
      },
      dark: {
        bg: '#09090b',
        surface: '#0f0f12',
        surfaceAlt: '#18181b',
        border: '#3f3f46',
        text: '#fafafa',
        textMuted: '#a1a1aa',
        accent: '#fafafa',
        onAccent: '#09090b',
        accentSoft: '#27272a',
        onAccentSoft: '#fafafa',
        signal: '#fb923c',
        danger: '#f87171',
        success: '#4ade80',
        warn: '#facc15',
      },
    },
  },
};

export const DIRECTION_KEYS: DirectionKey[] = ['calm', 'warm', 'crisp'];

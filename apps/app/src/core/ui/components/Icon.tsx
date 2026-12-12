import Feather from '@expo/vector-icons/Feather';
import { useIsRTL } from '../lib/direction';
import { useTheme } from '../lib/theme';
import type { Palette } from '../tokens';

// Screens name an icon by meaning; the kit maps it to a Feather glyph (DESIGN.md, Icons).
const GLYPHS = {
  alert: 'alert-triangle',
  arrow: 'arrow-right',
  back: 'chevron-left',
  bell: 'bell',
  calendar: 'calendar',
  check: 'check',
  chevron: 'chevron-right',
  chevronDown: 'chevron-down',
  clock: 'clock',
  close: 'x',
  cloud: 'cloud',
  grid: 'grid',
  home: 'home',
  inbox: 'inbox',
  info: 'info',
  locate: 'navigation',
  money: 'dollar-sign',
  more: 'more-horizontal',
  move: 'move',
  note: 'file-text',
  pin: 'map-pin',
  pinned: 'bookmark',
  plus: 'plus',
  repeat: 'repeat',
  resize: 'maximize-2',
  search: 'search',
  settings: 'settings',
  sun: 'sun',
  sunrise: 'sunrise',
  sunset: 'sunset',
  tasks: 'check-square',
  profile: 'user',
  region: 'globe',
  account: 'lock',
  info: 'info',
} as const;

export type IconName = keyof typeof GLYPHS;

/** Icons that point along the reading direction, so they flip in right-to-left layout. */
const DIRECTIONAL: ReadonlySet<IconName> = new Set([
  'arrow',
  'back',
  'chevron',
]);

export function Icon({
  name,
  size,
  tone = 'text',
}: {
  name: IconName;
  size?: number;
  tone?: keyof Palette;
}) {
  const { colors, iconSize } = useTheme();
  const rtl = useIsRTL();
  return (
    <Feather
      name={GLYPHS[name]}
      size={size ?? iconSize}
      color={colors[tone]}
      style={
        rtl && DIRECTIONAL.has(name)
          ? { transform: [{ scaleX: -1 }] }
          : undefined
      }
    />
  );
}

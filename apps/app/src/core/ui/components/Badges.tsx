import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { Role } from 'react-native';
import { useTheme } from '../lib/theme';
import type { Palette } from '../tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

export type BadgeTone =
  'neutral' | 'accent' | 'signal' | 'success' | 'highlight';

// Each tone's fill and ink (its text colour), as palette keys.
const BADGES: Record<BadgeTone, { fill: keyof Palette; ink: keyof Palette }> = {
  neutral: { fill: 'surfaceAlt', ink: 'textMuted' },
  accent: { fill: 'accentSoft', ink: 'onAccentSoft' },
  signal: { fill: 'surfaceAlt', ink: 'signal' },
  success: { fill: 'surfaceAlt', ink: 'success' },
  // The current or chosen one among its kind: `highlight` is a fill on light surfaces, never text (DESIGN.md).
  highlight: { fill: 'highlight', ink: 'onHighlight' },
};

export function Badge({
  label,
  tone = 'neutral',
  testID,
}: {
  label: string;
  tone?: BadgeTone;
  testID?: string;
}) {
  const { colors, space, radius } = useTheme();
  const { fill, ink } = BADGES[tone];
  return (
    <View
      testID={testID}
      style={{
        alignSelf: 'flex-start',
        backgroundColor: colors[fill],
        borderRadius: radius.pill,
        paddingHorizontal: space.sm,
      }}
    >
      <Text variant="caption" weight="medium" tone={ink}>
        {label}
      </Text>
    </View>
  );
}

export type BannerTone = 'info' | 'error';

// An error's icon takes the danger colour so it reads as an error before the text does (DESIGN.md, Banner).
const BANNERS: Record<
  BannerTone,
  {
    role: Role;
    fill: keyof Palette;
    edge: keyof Palette;
    icon: IconName;
    iconInk: keyof Palette;
    ink: keyof Palette;
  }
> = {
  info: {
    role: 'status',
    fill: 'accentSoft',
    edge: 'accent',
    icon: 'cloud',
    iconInk: 'onAccentSoft',
    ink: 'onAccentSoft',
  },
  error: {
    role: 'alert',
    fill: 'surfaceAlt',
    edge: 'danger',
    icon: 'alert',
    iconInk: 'danger',
    ink: 'text',
  },
};

/** A message across the width of its container, with a coloured edge on the start side. */
export function Banner({
  tone,
  children,
  testID,
}: {
  tone: BannerTone;
  children: ReactNode;
  testID?: string;
}) {
  const { colors, space, radius, control } = useTheme();
  const banner = BANNERS[tone];
  return (
    <View
      testID={testID}
      role={banner.role}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: space.sm,
        padding: space.md,
        borderRadius: radius.md,
        backgroundColor: colors[banner.fill],
        borderStartWidth: control.bannerEdge,
        borderStartColor: colors[banner.edge],
      }}
    >
      <Icon name={banner.icon} tone={banner.iconInk} />
      <Text tone={banner.ink} style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

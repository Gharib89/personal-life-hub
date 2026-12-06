import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../lib/theme';
import type { Palette } from '../tokens';
import { Icon } from './Icon';
import { Text } from './Text';

export type BadgeTone = 'neutral' | 'accent' | 'signal' | 'success';

const BADGES: Record<BadgeTone, { fill: keyof Palette; label: keyof Palette }> =
  {
    neutral: { fill: 'surfaceAlt', label: 'textMuted' },
    accent: { fill: 'accentSoft', label: 'onAccentSoft' },
    signal: { fill: 'surfaceAlt', label: 'signal' },
    success: { fill: 'surfaceAlt', label: 'success' },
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
  const { fill, label: text } = BADGES[tone];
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
      <Text variant="caption" weight="medium" tone={text}>
        {label}
      </Text>
    </View>
  );
}

/** A message across the width of its container, with a coloured edge on the start side. */
export function Banner({
  tone,
  children,
  testID,
}: {
  tone: 'info' | 'error';
  children: ReactNode;
  testID?: string;
}) {
  const { colors, space, radius, control } = useTheme();
  const error = tone === 'error';
  return (
    <View
      testID={testID}
      role={error ? 'alert' : 'status'}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: space.sm,
        padding: space.md,
        borderRadius: radius.md,
        backgroundColor: error ? colors.surfaceAlt : colors.accentSoft,
        borderStartWidth: control.bannerEdge,
        borderStartColor: error ? colors.danger : colors.accent,
      }}
    >
      <Icon
        name={error ? 'alert' : 'cloud'}
        tone={error ? 'danger' : 'onAccentSoft'}
      />
      <Text tone={error ? 'text' : 'onAccentSoft'} style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

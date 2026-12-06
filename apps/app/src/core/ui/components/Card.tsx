import type { ReactNode } from 'react';
import { View } from 'react-native';
import { moduleFrameSize, useGridColumns } from '../grid';
import type { ModuleSize } from '../grid';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

/**
 * A card, and the static Module frame #39 places on a Layout. Given a `frame` (the Module's size and the grid's
 * width), it takes the size ADR 0015 gives that span and height at the window's column count; otherwise it sizes
 * to content.
 */
export function Card({
  title,
  icon,
  action,
  frame,
  children,
  testID,
}: {
  title?: string;
  icon?: IconName;
  action?: ReactNode;
  frame?: { size: ModuleSize; gridWidth: number };
  children?: ReactNode;
  testID?: string;
}) {
  const { colors, space, radius, elevation, control } = useTheme();
  const columns = useGridColumns();
  const frameSize = frame
    ? moduleFrameSize(frame.size, { columns, width: frame.gridWidth })
    : undefined;
  return (
    <View
      testID={testID}
      style={{
        ...frameSize,
        backgroundColor: colors.surface,
        borderWidth: control.hairline,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: space.md,
        gap: space.sm,
        overflow: 'hidden',
        boxShadow: elevation.card,
      }}
    >
      {title ? (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
        >
          {icon ? <Icon name={icon} tone="accent" /> : null}
          <Text variant="heading" style={{ flex: 1 }}>
            {title}
          </Text>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

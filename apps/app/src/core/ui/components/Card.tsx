import type { ReactNode } from 'react';
import { View } from 'react-native';
import { moduleFrameSize, useGridColumns } from '../grid';
import type { ModuleSize } from '../grid';
import { InverseSurface } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

/**
 * A card, and the static Module frame #39 places on a Layout. Given a `frame` (the Module's size and the grid's
 * width), it takes the size ADR 0015 gives that span and height at the window's column count; otherwise it sizes
 * to content. An `inverse` card is the page's one dark feature card (the daily briefing, the next prayer); its
 * children write in `onInverse` and `highlight`.
 */
export function Card({
  title,
  icon,
  action,
  frame,
  tone = 'surface',
  children,
  testID,
}: {
  title?: string;
  icon?: IconName;
  action?: ReactNode;
  frame?: { size: ModuleSize; gridWidth: number };
  tone?: 'surface' | 'inverse';
  children?: ReactNode;
  testID?: string;
}) {
  const inverse = tone === 'inverse';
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
        backgroundColor: inverse ? colors.inverse : colors.surface,
        borderWidth: control.hairline,
        borderColor: inverse ? colors.inverse : colors.border,
        borderRadius: radius.lg,
        padding: space.md,
        gap: space.sm,
        overflow: 'hidden',
        boxShadow: elevation.card,
      }}
    >
      {/* The action and the children draw their focus outline in the card's text colour on an inverse card. */}
      <InverseSurface.Provider value={inverse}>
        {title ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
            }}
          >
            {icon ? (
              <Icon name={icon} tone={inverse ? 'highlight' : 'accent'} />
            ) : null}
            <Text
              variant="heading"
              tone={inverse ? 'onInverse' : 'text'}
              style={{ flex: 1 }}
            >
              {title}
            </Text>
            {action}
          </View>
        ) : null}
        {children}
      </InverseSurface.Provider>
    </View>
  );
}

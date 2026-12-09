import { useEffect, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import type { HostInstance } from 'react-native';
import { useDirProps, useIsRTL } from '../lib/direction';
import { useTheme } from '../lib/theme';
import { Text } from './Text';

type Box = { x: number; y: number; width: number; height: number };

/**
 * A popover under its trigger, aligned to the trigger's end edge (DESIGN.md, Menu). Pressing the scrim, or the
 * system's back, calls `onClose`.
 */
export function Menu({
  visible,
  anchor,
  onClose,
  title,
  closeLabel = 'Close',
  children,
}: {
  visible: boolean;
  /** The trigger's view, measured each time the menu opens. */
  anchor: RefObject<HostInstance | null>;
  onClose: () => void;
  title: string;
  /** The scrim's accessible label: pressing it closes the menu. */
  closeLabel?: string;
  children?: ReactNode;
}) {
  const { colors, space, radius, control, elevation } = useTheme();
  const rtl = useIsRTL();
  const dirProps = useDirProps();
  const { width: windowWidth } = useWindowDimensions();
  // Null until the trigger is measured, so the panel never draws a frame at a stale or zeroed position.
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    if (!visible) return;
    anchor.current?.measureInWindow((x, y, width, height) =>
      setBox({ x, y, width, height }),
    );
    return () => setBox(null);
  }, [visible, anchor]);
  return (
    <Modal
      visible={visible}
      transparent
      aria-label={title}
      onRequestClose={onClose}
    >
      <View {...dirProps} style={{ flex: 1 }}>
        <Pressable
          testID="menu-scrim"
          role="button"
          aria-label={closeLabel}
          onPress={onClose}
          style={{ flex: 1 }}
        />
        {box ? (
          // A labelled group, not an ARIA menu: its rows are buttons, with no arrow-key menu navigation.
          <View
            testID="menu-panel"
            role="group"
            aria-label={title}
            style={{
              position: 'absolute',
              top: box.y + box.height + space.xs,
              end: rtl ? box.x : windowWidth - box.x - box.width,
              minWidth: control.menuMinWidth,
              backgroundColor: colors.surface,
              borderWidth: control.hairline,
              borderColor: colors.border,
              borderRadius: radius.md,
              boxShadow: elevation.card,
              padding: space.sm,
              gap: space.xs,
            }}
          >
            <Text variant="heading">{title}</Text>
            {children}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

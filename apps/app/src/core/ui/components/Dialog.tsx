import type { ReactNode } from 'react';
import { Modal, View } from 'react-native';
import { useDirProps } from '../lib/direction';
import { useTheme } from '../lib/theme';
import { Text } from './Text';

/**
 * A modal decision the User has to answer (DESIGN.md, Dialog): a titled panel over a scrim, its `actions` an
 * ActionBar along its foot. Only an action, Escape on the web or the system's back calls `onClose`; the scrim does
 * not, so a decision is never dismissed by a stray tap. On the web the Modal moves focus into the panel, keeps it
 * there, and returns it to the control that had it once the Dialog closes.
 */
export function Dialog({
  visible,
  title,
  onClose,
  actions,
  children,
  testID,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** An ActionBar. */
  actions: ReactNode;
  children?: ReactNode;
  testID?: string;
}) {
  const { colors, scrim, space, radius, control, elevation } = useTheme();
  const dirProps = useDirProps();
  return (
    <Modal
      visible={visible}
      transparent
      aria-label={title}
      onRequestClose={onClose}
    >
      <View
        {...dirProps}
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: space.md,
          backgroundColor: scrim,
        }}
      >
        <View
          testID={testID}
          style={{
            width: '100%',
            maxWidth: control.sheetMaxWidth,
            backgroundColor: colors.surface,
            borderWidth: control.hairline,
            borderColor: colors.border,
            borderRadius: radius.lg,
            boxShadow: elevation.card,
            overflow: 'hidden',
          }}
        >
          <View style={{ padding: space.lg, gap: space.md }}>
            <Text variant="title" role="heading">
              {title}
            </Text>
            {children}
          </View>
          {actions}
        </View>
      </View>
    </Modal>
  );
}

/**
 * A Dialog's or a form's actions in one row on `surface`, under a hairline (DESIGN.md, ActionBar). The others come
 * first and `primary` last, so the row sets the primary at the end edge in reading direction: the right in
 * English, the left in Arabic. With `fill`, the phone's look: the primary takes the row's free width and the bar's
 * side padding narrows to `space.md`.
 */
export function ActionBar({
  primary,
  children,
  testID,
  fill,
}: {
  primary: ReactNode;
  children?: ReactNode;
  testID?: string;
  fill?: boolean;
}) {
  const { colors, space, control } = useTheme();
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: space.sm,
        paddingVertical: space.md,
        paddingHorizontal: fill ? space.md : space.lg,
        backgroundColor: colors.surface,
        borderTopWidth: control.hairline,
        borderTopColor: colors.border,
      }}
    >
      {children}
      {fill ? <View style={{ flex: 1 }}>{primary}</View> : primary}
    </View>
  );
}

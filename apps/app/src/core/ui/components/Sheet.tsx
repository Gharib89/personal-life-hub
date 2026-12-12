import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, View } from 'react-native';
import { useDirProps } from '../lib/direction';
import { useTheme } from '../lib/theme';
import { Button } from './Button';
import { Text } from './Text';

/**
 * A panel that rises from the bottom over a scrim. Pressing the scrim or the close button, a secondary Button at
 * its own width on the end edge, calls `onClose`.
 * `footer` takes the close button's place, for a sheet whose own actions (such as Cancel and Done) close it.
 */
export function Sheet({
  visible,
  title,
  onClose,
  closeLabel = 'Close',
  footer,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  closeLabel?: string;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const { colors, scrim, space, radius, control } = useTheme();
  const corner = radius.lg + space.xs;
  const dirProps = useDirProps();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      aria-label={title}
      onRequestClose={onClose}
    >
      {/* The sheet rises above the keyboard, so a field in it stays in view while typing. */}
      <KeyboardAvoidingView
        {...dirProps}
        behavior="padding"
        style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}
      >
        <Pressable
          role="button"
          aria-label={closeLabel}
          onPress={onClose}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            start: 0,
            end: 0,
            backgroundColor: scrim,
          }}
        />
        <View
          role="dialog"
          aria-label={title}
          style={{
            width: '100%',
            maxWidth: control.sheetMaxWidth,
            backgroundColor: colors.surface,
            borderTopStartRadius: corner,
            borderTopEndRadius: corner,
            padding: space.lg,
            paddingBottom: space.xl,
            gap: space.md,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              ...control.sheetHandle,
              borderRadius: control.sheetHandle.height / 2,
              backgroundColor: colors.border,
            }}
          />
          <Text variant="title">{title}</Text>
          {children}
          {footer ?? (
            <Button
              testID="sheet-close"
              align="end"
              kind="secondary"
              title={closeLabel}
              onPress={onClose}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

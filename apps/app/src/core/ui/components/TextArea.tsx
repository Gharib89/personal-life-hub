import { useId } from 'react';
import { Platform, TextInput, View } from 'react-native';
import type { TextInputProps, TextStyle } from 'react-native';
import { useAnnounce } from '../lib/announce';
import { useFocusRing } from '../lib/focus';
import { fontFamily, useTheme } from '../lib/theme';
import { FieldError, Labelled } from './Field';

/**
 * A labelled multi-line text box, in Field's look. It starts about three lines tall, grows with its text up to
 * `control.textAreaMaxHeight`, and scrolls past that. Its look is the kit's, so it takes no `style`.
 */
export function TextArea({
  label,
  error,
  ...input
}: {
  label: string;
  /** Shown under the box, announced, and tied to it as its description. */
  error?: string;
} & Omit<TextInputProps, 'style' | 'multiline'>) {
  const { colors, space, radius, typeScale, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  const errorId = useId();
  useAnnounce(error);
  return (
    <Labelled label={label}>
      <View
        style={{
          backgroundColor: colors.surface,
          borderWidth: control.hairline,
          borderColor: error ? colors.danger : colors.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
          ...ring,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          {...input}
          {...(error
            ? {
                'aria-invalid': true,
                'aria-describedby': errorId,
                accessibilityHint: error,
              }
            : null)}
          multiline
          onFocus={(e) => {
            handlers.onFocus(e);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            handlers.onBlur();
            input.onBlur?.(e);
          }}
          style={{
            minHeight: control.textAreaMinHeight,
            maxHeight: control.textAreaMaxHeight,
            // A native multi-line input grows with its text by itself; the web's textarea grows, and shrinks
            // again, only by CSS. A browser without field-sizing keeps the least height and scrolls.
            ...(Platform.OS === 'web'
              ? ({ fieldSizing: 'content' } as TextStyle)
              : null),
            paddingVertical: space.sm,
            fontFamily: fontFamily('regular', input.value),
            fontSize: typeScale.body.fontSize,
            color: colors.text,
            textAlignVertical: 'top',
            // The box draws the focus outline, so the browser's own outline on the input would double it.
            outlineWidth: 0,
            textAlign: 'auto',
          }}
        />
      </View>
      <FieldError error={error} id={errorId} />
    </Labelled>
  );
}

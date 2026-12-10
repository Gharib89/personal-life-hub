import { useId } from 'react';
import type { ReactNode } from 'react';
import { Platform, TextInput, View } from 'react-native';
import type { TextInputProps, TextStyle } from 'react-native';
import { useAnnounce } from '../lib/announce';
import { useFocusRing } from '../lib/focus';
import { fontFamily, useTheme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

/** A caption label over a form control; Field and Select share it so their labels match. */
export function Labelled({
  label,
  hidden,
  children,
}: {
  label: string;
  /** Draws no label, for a row that shows its own; the control keeps it as its accessible name. */
  hidden?: boolean;
  children: ReactNode;
}) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      {hidden ? null : (
        <Text variant="caption" weight="medium" tone="textMuted">
          {label}
        </Text>
      )}
      {children}
    </View>
  );
}

/**
 * A labelled text input. Its look is the kit's, so it takes no `style`. With `multiline` it is the Text box
 * (DESIGN.md): about three lines tall, growing with its text to `control.textAreaMaxHeight` and scrolling past that,
 * with sentence capitals and autocorrect on. `hideLabel` drops the caption in a row that shows its own label (a
 * SettingsRow); the label stays the input's accessible name.
 */
export function Field({
  label,
  hideLabel,
  icon,
  error,
  ...input
}: {
  label: string;
  hideLabel?: boolean;
  icon?: IconName;
  /** Shown under the input, announced, and tied to the input as its description. */
  error?: string;
} & Omit<TextInputProps, 'style'>) {
  const { colors, space, radius, typeScale, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  const errorId = useId();
  useAnnounce(error);
  return (
    <Labelled label={label} hidden={hideLabel}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          backgroundColor: colors.surface,
          borderWidth: control.hairline,
          borderColor: error ? colors.danger : colors.border,
          borderRadius: radius.md,
          paddingHorizontal: space.md,
          minHeight: control.height,
          minWidth: control.height,
          ...ring,
        }}
      >
        {icon ? <Icon name={icon} tone="textMuted" /> : null}
        <TextInput
          autoCapitalize={input.multiline ? 'sentences' : 'none'}
          autoCorrect={!!input.multiline}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          {...input}
          // After the spread, so a caller's props cannot untie an error, and only when there is one, so without an
          // error the caller's own values stand. The web ties it to the input; a native screen reader reads it as
          // the input's hint.
          {...(error
            ? {
                'aria-invalid': true,
                'aria-describedby': errorId,
                accessibilityHint: error,
              }
            : null)}
          onFocus={(e) => {
            handlers.onFocus(e);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            handlers.onBlur();
            input.onBlur?.(e);
          }}
          style={{
            flex: 1,
            fontFamily: fontFamily('regular', input.value),
            fontSize: typeScale.body.fontSize,
            color: colors.text,
            // The input fills the box's height, so all of it takes a tap.
            alignSelf: 'stretch',
            ...(input.multiline
              ? {
                  minHeight: control.textAreaMinHeight,
                  maxHeight: control.textAreaMaxHeight,
                  paddingVertical: space.sm,
                  textAlignVertical: 'top' as const,
                  // A native multi-line input grows with its text by itself; the web's textarea grows, and shrinks
                  // again, only by CSS. A browser without field-sizing keeps the least height and scrolls.
                  ...(Platform.OS === 'web'
                    ? ({ fieldSizing: 'content' } as TextStyle)
                    : null),
                }
              : null),
            // The box draws the focus outline, so the browser's own outline on the input would double it.
            outlineWidth: 0,
            textAlign: 'auto',
          }}
        />
      </View>
      {error ? (
        <View
          nativeID={errorId}
          role="alert"
          aria-live="assertive"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
        >
          <Icon name="alert" tone="danger" />
          <Text variant="caption" tone="danger">
            {error}
          </Text>
        </View>
      ) : null}
    </Labelled>
  );
}

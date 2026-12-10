import { useId } from 'react';
import type { ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { useAnnounce } from '../lib/announce';
import { useFocusRing } from '../lib/focus';
import { fontFamily, useTheme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

/** A caption label over a form control; Field and Select share it so their labels match. */
export function Labelled({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="caption" weight="medium" tone="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

/** A labelled text input. Its look is the kit's, so it takes no `style`. */
export function Field({
  label,
  icon,
  error,
  ...input
}: {
  label: string;
  icon?: IconName;
  /** Shown under the input, announced, and tied to the input as its description. */
  error?: string;
} & Omit<TextInputProps, 'style'>) {
  const { colors, space, radius, typeScale, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  const errorId = useId();
  useAnnounce(error);
  return (
    <Labelled label={label}>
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
          autoCapitalize="none"
          autoCorrect={false}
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
            // The box sets the height; the input fills it, so all of it takes a tap.
            alignSelf: 'stretch',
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

/** The error under a text control: an alert the screen reader hears, tied to the control by `id`. Nothing without one. */
export function FieldError({ error, id }: { error?: string; id: string }) {
  const { space } = useTheme();
  return error ? (
    <View
      nativeID={id}
      role="alert"
      aria-live="assertive"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
    >
      <Icon name="alert" tone="danger" />
      <Text variant="caption" tone="danger">
        {error}
      </Text>
    </View>
  ) : null;
}

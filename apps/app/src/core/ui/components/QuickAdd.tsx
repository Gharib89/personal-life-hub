import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { useI18n } from '../../i18n';
import { useFocusRing } from '../lib/focus';
import { fontFamily, useTheme } from '../lib/theme';
import { Button } from './Button';

/**
 * A one-line field that adds an item as the User types it (DESIGN.md, Quick add): the text field and a primary
 * Add button share one bordered box. Enter or the button calls `onAdd` with the trimmed text, then the field
 * clears and keeps focus, so the next item types straight in. Blank text does nothing. While `disabled`, as when
 * the screen does not yet know where an item goes, Add is dimmed and neither it nor Enter adds, and the typed text
 * stays for when it opens.
 */
export function QuickAdd({
  label,
  onAdd,
  disabled,
  testID,
}: {
  /** The field's placeholder and accessible name, such as "Add a Task". */
  label: string;
  onAdd: (text: string) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors, radius, typeScale, space, control } = useTheme();
  const { t } = useI18n();
  const { handlers, ring } = useFocusRing();
  const [text, setText] = useState('');
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onAdd(trimmed);
    setText('');
    input.current?.focus();
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'stretch',
        backgroundColor: colors.surface,
        borderWidth: control.hairline,
        borderColor: colors.border,
        borderRadius: radius.md,
        minHeight: control.height,
        ...ring,
      }}
    >
      <TextInput
        ref={input}
        testID={testID}
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="sentences"
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        // The two props one platform each reads: react-native-web only blurOnSubmit, native only submitBehavior.
        submitBehavior="submit"
        blurOnSubmit={false}
        returnKeyType="done"
        onFocus={handlers.onFocus}
        onBlur={handlers.onBlur}
        style={{
          flex: 1,
          paddingHorizontal: space.md,
          fontFamily: fontFamily('regular', text),
          fontSize: typeScale.body.fontSize,
          color: colors.text,
          // The box draws the focus outline, so the browser's own outline on the input would double it.
          outlineWidth: 0,
          textAlign: 'auto',
        }}
      />
      <Button
        testID={testID ? `${testID}-add` : undefined}
        title={t('quickAdd.add')}
        icon="plus"
        flushEnd
        disabled={disabled}
        onPress={submit}
      />
    </View>
  );
}

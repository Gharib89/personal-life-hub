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
 * clears and keeps focus, so the next item types straight in. Blank text does nothing.
 */
export function QuickAdd({
  label,
  addLabel,
  onAdd,
  testID,
}: {
  /** The field's placeholder and accessible name, such as "Add a Task". */
  label: string;
  /** The button's label; the language's "Add" without it. */
  addLabel?: string;
  onAdd: (text: string) => void;
  testID?: string;
}) {
  const { colors, radius, typeScale, space, control } = useTheme();
  const { t } = useI18n();
  const { handlers, ring } = useFocusRing();
  const [text, setText] = useState('');
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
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
        title={addLabel ?? t('quickAdd.add')}
        icon="plus"
        flushEnd
        onPress={submit}
      />
    </View>
  );
}

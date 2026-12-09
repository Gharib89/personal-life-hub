import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import type { Role } from 'react-native';
import { fontFamily, useTheme } from '../lib/theme';
import { Labelled } from './Field';
import { Icon } from './Icon';
import { Text } from './Text';

export type Option = { value: string; label: string };

/**
 * Picks one of `options`. The list opens below the field; the selected option carries a check. With
 * `searchLabel` the open list starts with a search field that narrows it to the options whose label contains
 * the text, and the list scrolls past a fixed height, for long lists such as currencies. `labelHidden` drops
 * the caption where the context already says what the field is; the label stays its accessible name.
 */
export function Select({
  label,
  labelHidden,
  searchLabel,
  value,
  options,
  onChange,
  testID,
}: {
  label: string;
  labelHidden?: boolean;
  searchLabel?: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  testID?: string;
}) {
  const { colors, space, radius, typeScale, control } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.value === value);
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter((o) => o.label.toLowerCase().includes(needle))
    : options;
  const frame = {
    backgroundColor: colors.surface,
    borderWidth: control.hairline,
    borderRadius: radius.md,
  };
  const toggle = () => {
    setQuery('');
    setOpen(!open);
  };
  const field = (
    <Pressable
      testID={testID}
      role="combobox"
      aria-expanded={open}
      aria-label={label}
      onPress={toggle}
      style={{
        ...frame,
        borderColor: open ? colors.accent : colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.sm,
        paddingHorizontal: space.md,
        paddingVertical: space.sm,
      }}
    >
      <Text>{current?.label ?? value}</Text>
      <Icon name="chevronDown" tone="textMuted" />
    </Pressable>
  );
  const list = open ? (
    <View
      // ARIA allows an option only inside a listbox. React Native's Role type omits listbox; react-native-web
      // passes it through to the DOM.
      role={'listbox' as Role}
      style={{ ...frame, borderColor: colors.border, overflow: 'hidden' }}
    >
      {searchLabel ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.sm,
            paddingHorizontal: space.md,
            borderBottomWidth: control.hairline,
            borderBottomColor: colors.border,
          }}
        >
          <Icon name="search" tone="textMuted" />
          <TextInput
            testID={testID ? `${testID}-search` : undefined}
            accessibilityLabel={searchLabel}
            placeholder={searchLabel}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            value={query}
            onChangeText={setQuery}
            style={{
              flex: 1,
              fontFamily: fontFamily('regular', query),
              fontSize: typeScale.body.fontSize,
              color: colors.text,
              paddingVertical: space.sm,
              textAlign: 'auto',
            }}
          />
        </View>
      ) : null}
      <ScrollView
        style={searchLabel ? { maxHeight: control.selectListMaxHeight } : null}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        {shown.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              testID={testID ? `${testID}-option-${o.value}` : undefined}
              role="option"
              aria-selected={selected}
              onPress={() => {
                setOpen(false);
                onChange(o.value);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                paddingHorizontal: space.md,
                paddingVertical: space.sm,
                backgroundColor: selected ? colors.accentSoft : 'transparent',
              }}
            >
              <Text
                tone={selected ? 'onAccentSoft' : 'text'}
                style={{ flex: 1 }}
              >
                {o.label}
              </Text>
              {selected ? <Icon name="check" tone="onAccentSoft" /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  ) : null;
  return labelHidden ? (
    <View style={{ gap: space.xs }}>
      {field}
      {list}
    </View>
  ) : (
    <Labelled label={label}>
      {field}
      {list}
    </Labelled>
  );
}

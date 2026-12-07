import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Role } from 'react-native';
import { useTheme } from '../lib/theme';
import { Labelled } from './Field';
import { Icon } from './Icon';
import { Text } from './Text';

export type Option = { value: string; label: string };

/** Picks one of `options`. The list opens below the field; the selected option carries a check. */
export function Select({
  label,
  value,
  options,
  onChange,
  testID,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  testID?: string;
}) {
  const { colors, space, radius, control } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  const frame = {
    backgroundColor: colors.surface,
    borderWidth: control.hairline,
    borderRadius: radius.md,
  };
  return (
    <Labelled label={label}>
      <Pressable
        testID={testID}
        role="combobox"
        aria-expanded={open}
        aria-label={label}
        onPress={() => setOpen(!open)}
        style={{
          ...frame,
          borderColor: open ? colors.accent : colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: space.md,
          paddingVertical: space.sm,
        }}
      >
        <Text>{current?.label ?? value}</Text>
        <Icon name="chevronDown" tone="textMuted" />
      </Pressable>
      {open ? (
        <View
          // ARIA allows an option only inside a listbox. React Native's Role type omits listbox; react-native-web
          // passes it through to the DOM.
          role={'listbox' as Role}
          style={{ ...frame, borderColor: colors.border, overflow: 'hidden' }}
        >
          {options.map((o) => {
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
        </View>
      ) : null}
    </Labelled>
  );
}

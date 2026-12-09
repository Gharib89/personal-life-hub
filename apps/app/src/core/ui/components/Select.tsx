import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Role } from 'react-native';
import { useFocusRing } from '../lib/focus';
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
  const { handlers, ring } = useFocusRing();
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
        {...handlers}
        style={{
          ...frame,
          borderColor: open ? colors.accent : colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: space.md,
          minHeight: control.height,
          minWidth: control.height,
          ...ring,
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
          // The padding leaves room for a focused option's outline, which the clipped corners would cut off.
          style={{
            ...frame,
            borderColor: colors.border,
            overflow: 'hidden',
            padding: control.focusWidth + control.focusOffset,
          }}
        >
          {options.map((o) => (
            <SelectOption
              key={o.value}
              option={o}
              selected={o.value === value}
              testID={testID ? `${testID}-option-${o.value}` : undefined}
              onPress={() => {
                setOpen(false);
                onChange(o.value);
              }}
            />
          ))}
        </View>
      ) : null}
    </Labelled>
  );
}

function SelectOption({
  option,
  selected,
  onPress,
  testID,
}: {
  option: Option;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors, space, radius, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="option"
      aria-selected={selected}
      onPress={onPress}
      {...handlers}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        // Less the list's padding, so an option's label lines up with the field's.
        paddingHorizontal: space.md - control.focusWidth - control.focusOffset,
        minHeight: control.height,
        borderRadius: radius.sm,
        backgroundColor: selected ? colors.accentSoft : 'transparent',
        ...ring,
      }}
    >
      <Text tone={selected ? 'onAccentSoft' : 'text'} style={{ flex: 1 }}>
        {option.label}
      </Text>
      {selected ? <Icon name="check" tone="onAccentSoft" /> : null}
    </Pressable>
  );
}

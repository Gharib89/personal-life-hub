import { useId, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import type { PressableProps, Role } from 'react-native';
import { useFocusRing } from '../lib/focus';
import { fontFamily, useTheme } from '../lib/theme';
import { Labelled } from './Field';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Sheet } from './Sheet';
import { Text } from './Text';

/** `short`, when given, is what the closed field shows, where the full label would not fit. */
export type Option = { value: string; label: string; short?: string };

/**
 * The closed field a Select and the Date picker share: an input-like box with an optional muted icon, `text` and
 * a chevron-down, its border `accent` while open. The caller gives its role and accessible name.
 */
export function PickerField({
  open,
  icon,
  text,
  ...pressable
}: {
  open: boolean;
  icon?: IconName;
  text: string;
  // The focus ring owns onFocus and onBlur.
} & Omit<PressableProps, 'style' | 'children' | 'onFocus' | 'onBlur'>) {
  const { colors, space, radius, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      {...pressable}
      {...handlers}
      style={{
        backgroundColor: colors.surface,
        borderWidth: control.hairline,
        borderRadius: radius.md,
        borderColor: open ? colors.accent : colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.md,
        minHeight: control.height,
        minWidth: control.height,
        ...ring,
      }}
    >
      {icon ? <Icon name={icon} tone="textMuted" /> : null}
      {/* marginEnd, not flexGrow, sets the chevron at the end: a grown box would align Latin text such as "EUR"
          to the left in Arabic. */}
      <Text numberOfLines={1} style={{ flexShrink: 1, marginEnd: 'auto' }}>
        {text}
      </Text>
      <Icon name="chevronDown" tone="textMuted" />
    </Pressable>
  );
}

/**
 * Picks one of `options`. The list opens below the field; the selected option carries a check. With `search`,
 * for long lists such as currencies, the options open instead in a sheet that starts with a search field and
 * narrows to the options whose label contains its text; the sheet rises above the keyboard, where a list
 * inside a Module's frame would be cut off or covered. `hideLabel` drops the caption where the context
 * already says what the field is; the label stays its accessible name and the sheet's title.
 */
export function Select({
  label,
  hideLabel,
  icon,
  search,
  value,
  options,
  onChange,
  testID,
}: {
  label: string;
  hideLabel?: boolean;
  /** A muted icon before the value in the closed field, such as a clock for a time. */
  icon?: IconName;
  search?: { label: string; close: string };
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  testID?: string;
}) {
  const { colors, space, radius, typeScale, control } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listId = useId();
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
  // The padding leaves room for a focused option's outline, which the clipped corners would cut off.
  const listPadding = control.focusWidth + control.focusOffset;
  const toggle = () => {
    setQuery('');
    setOpen(!open);
  };
  const field = (
    <PickerField
      testID={testID}
      role="combobox"
      aria-expanded={open}
      // An open combobox names the list it controls.
      aria-controls={open ? listId : undefined}
      aria-label={label}
      onPress={toggle}
      open={open}
      icon={icon}
      text={current?.short ?? current?.label ?? value}
    />
  );
  const rows = shown.map((o) => (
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
  ));
  // ARIA allows an option only inside a listbox. React Native's Role type omits listbox; react-native-web
  // passes it through to the DOM.
  const listbox = 'listbox' as Role;

  const list = search ? (
    <Sheet
      visible={open}
      title={label}
      closeLabel={search.close}
      onClose={() => setOpen(false)}
    >
      <View
        style={{
          ...frame,
          borderColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingHorizontal: space.md,
        }}
      >
        <Icon name="search" tone="textMuted" />
        <TextInput
          testID={testID ? `${testID}-search` : undefined}
          accessibilityLabel={search.label}
          placeholder={search.label}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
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
      <ScrollView
        role={listbox}
        nativeID={listId}
        aria-label={label}
        style={{ maxHeight: control.selectListMaxHeight }}
        contentContainerStyle={{ padding: listPadding }}
        keyboardShouldPersistTaps="handled"
      >
        {rows}
      </ScrollView>
    </Sheet>
  ) : open ? (
    <ScrollView
      role={listbox}
      nativeID={listId}
      aria-label={label}
      style={{
        ...frame,
        borderColor: colors.border,
        maxHeight: control.selectListMaxHeight,
      }}
      contentContainerStyle={{ padding: listPadding }}
      keyboardShouldPersistTaps="handled"
      // Android hands a drag to the outermost ScrollView, so inside a scrolling form the list never moves.
      nestedScrollEnabled
    >
      {rows}
    </ScrollView>
  ) : null;

  return hideLabel ? (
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

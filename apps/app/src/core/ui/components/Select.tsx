import { useEffect, useId, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';
import type { HostInstance, PressableProps, Role } from 'react-native';
import { useFocusRing } from '../lib/focus';
import { useDirProps, useIsRTL } from '../lib/direction';
import { useTheme } from '../lib/theme';
import { Field, Labelled } from './Field';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Sheet } from './Sheet';
import { Text } from './Text';

/** `short`, when given, is what the closed field shows, where the full label would not fit. */
export type Option = { value: string; label: string; short?: string };

type Box = { x: number; y: number; width: number; height: number };

/**
 * The closed field a Select and the Date picker share: an input-like box with an optional muted icon, `text` and
 * a chevron-down, its border `accent` while open. The caller gives its role and accessible name.
 */
export function PickerField({
  open,
  icon,
  text,
  muted,
  ...pressable
}: {
  open: boolean;
  icon?: IconName;
  text: string;
  /** Shows `text` in `textMuted`, for a placeholder while nothing is chosen. */
  muted?: boolean;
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
      <Text
        numberOfLines={1}
        tone={muted ? 'textMuted' : 'text'}
        style={{ flexShrink: 1, marginEnd: 'auto' }}
      >
        {text}
      </Text>
      <Icon name="chevronDown" tone="textMuted" />
    </Pressable>
  );
}

/**
 * Picks one of `options`. The list opens below the field; the selected option carries a check. With `search`,
 * for long lists such as currencies, the list starts with a search field, the kit's Text input with a search
 * icon, and narrows to the options whose label contains its text. From 768 px that list opens under the
 * field over the screen, so a Module's frame never cuts it off; below 768 px it opens in a sheet, which
 * rises above the keyboard. `hideLabel` drops the caption where the context already says what the field is;
 * the label stays its accessible name and the sheet's title.
 */
export function Select({
  label,
  hideLabel,
  icon,
  search,
  placeholder,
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
  /** What the closed field shows, muted, while `value` is none of `options`. */
  placeholder?: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  testID?: string;
}) {
  const { colors, space, radius, control, elevation, grid } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listId = useId();
  const { width: windowWidth } = useWindowDimensions();
  const wide = windowWidth >= grid.breakpoints.two;
  const rtl = useIsRTL();
  const fieldRef = useRef<HostInstance>(null);
  const dirProps = useDirProps();
  // Null until the field is measured, so the anchored list never draws at a stale or zeroed position.
  const [box, setBox] = useState<Box | null>(null);
  const anchoredList = open && !!search && wide;
  useEffect(() => {
    if (!anchoredList) return;
    // A measure that lands after the list closed would leave the next open at this position.
    let live = true;
    fieldRef.current?.measureInWindow((x, y, width, height) => {
      if (live) setBox({ x, y, width, height });
    });
    return () => {
      live = false;
      setBox(null);
    };
  }, [anchoredList]);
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
      text={current?.short ?? current?.label ?? placeholder ?? value}
      muted={!current && placeholder !== undefined}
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

  // The search field is the kit's Text input; its placeholder is its accessible name.
  const searchField = search ? (
    <Field
      testID={testID ? `${testID}-search` : undefined}
      label={search.label}
      hideLabel
      icon="search"
      placeholder={search.label}
      autoCorrect={false}
      // Under the field the list opens with no keyboard to raise, so the search takes focus at once.
      autoFocus={wide}
      value={query}
      onChangeText={setQuery}
    />
  ) : null;
  const searchList = (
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
  );

  const list = !search ? null : wide ? (
    <Modal
      visible={open}
      transparent
      aria-label={label}
      onRequestClose={() => setOpen(false)}
    >
      <View {...dirProps} style={{ flex: 1 }}>
        <Pressable
          role="button"
          aria-label={search.close}
          onPress={() => setOpen(false)}
          style={{ flex: 1 }}
        />
        {box ? (
          // Under the field at its width, padded like the plain list so a focused option's outline shows.
          <View
            style={{
              position: 'absolute',
              top: box.y + box.height + space.xs,
              start: rtl ? windowWidth - box.x - box.width : box.x,
              width: box.width,
              ...frame,
              borderColor: colors.border,
              boxShadow: elevation.card,
              padding: listPadding,
              gap: listPadding,
            }}
          >
            {searchField}
            {searchList}
          </View>
        ) : null}
      </View>
    </Modal>
  ) : (
    <Sheet
      visible={open}
      title={label}
      closeLabel={search.close}
      onClose={() => setOpen(false)}
    >
      {searchField}
      {searchList}
    </Sheet>
  );
  const plainList = search ? null : open ? (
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

  // The field's own box, measured to anchor the searchable list under it.
  const measuredField = (
    <View ref={fieldRef} collapsable={false}>
      {field}
    </View>
  );
  return hideLabel ? (
    <View style={{ gap: space.xs }}>
      {measuredField}
      {list ?? plainList}
    </View>
  ) : (
    <Labelled label={label}>
      {measuredField}
      {list ?? plainList}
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

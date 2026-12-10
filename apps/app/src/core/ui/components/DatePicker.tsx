import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { HostInstance, Role } from 'react-native';
import { useI18n, useMinuteClock } from '../../i18n';
import { useIsRTL } from '../lib/direction';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { Labelled } from './Field';
import { Icon } from './Icon';
import { Row } from './Row';
import { Sheet } from './Sheet';
import { Text } from './Text';

// Calendar days are YYYY-MM-DD strings, as the Task due date and every other date the app stores is; the sums
// below run in UTC, where a day is always 24 hours, so a summer-time change cannot move one.
const parse = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};
const text = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (iso: string, days: number) => {
  const date = parse(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return text(date);
};
const daysIn = (iso: string) => {
  const date = parse(iso);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
};
/** `months` later, keeping the day of the month where the month has it and its last day where it does not. */
const addMonths = (iso: string, months: number) => {
  const date = parse(iso);
  const first = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const day = Math.min(date.getUTCDate(), daysIn(text(first)));
  return text(first).slice(0, 8) + String(day).padStart(2, '0');
};
const startOfMonth = (iso: string) => iso.slice(0, 8) + '01';
const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

// React Native's Role type omits gridcell; react-native-web passes it through to the DOM.
const gridcell = 'gridcell' as Role;

type KeyEvent = {
  key?: string;
  nativeEvent?: { key?: string };
  preventDefault?: () => void;
};

/**
 * Picks a calendar day (DESIGN.md, DatePicker). The closed field shows the day, or "No date"; it opens a Sheet
 * with a month grid that starts its week on the User's first day of week, Today, Tomorrow and No date chips, and
 * Cancel and Done: the choice is a draft until Done calls `onChange`. `value` is YYYY-MM-DD or null.
 *
 * On the web the grid is keyboard-complete: one day is in the tab order; the arrow keys move a day or a week (left
 * and right swap in right-to-left), Home and End go to the week's ends, Page Up and Page Down to the month's.
 */
export function DatePicker({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  testID?: string;
}) {
  const { colors, space, radius, control } = useTheme();
  const { t, format, firstDay } = useI18n();
  const { handlers, ring } = useFocusRing();
  const rtl = useIsRTL();
  const today = format.isoDay(useMinuteClock());
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(value);
  const [shown, setShown] = useState(startOfMonth(value ?? today));
  // The day a key press moved to: it takes focus once its month is on screen.
  const [focused, setFocused] = useState(value ?? today);
  const days = useRef(new Map<string, HostInstance>());
  const moving = useRef(false);
  useEffect(() => {
    if (!moving.current) return;
    moving.current = false;
    days.current.get(focused)?.focus();
  }, [focused, shown]);

  const show = (iso: string) => {
    setShown(startOfMonth(iso));
    setFocused(iso);
  };
  const close = () => setOpen(false);
  const choose = (iso: string | null) => {
    setDraft(iso);
    if (iso) show(iso);
  };
  const onKey = (iso: string) => (e: KeyEvent) => {
    const toward = rtl ? -1 : 1;
    const weekStart = addDays(
      iso,
      -((parse(iso).getUTCDay() - firstDay + 7) % 7),
    );
    const target: Record<string, string> = {
      ArrowRight: addDays(iso, toward),
      ArrowLeft: addDays(iso, -toward),
      ArrowDown: addDays(iso, 7),
      ArrowUp: addDays(iso, -7),
      Home: weekStart,
      End: addDays(weekStart, 6),
      PageDown: addMonths(iso, 1),
      PageUp: addMonths(iso, -1),
    };
    const key = e.key ?? e.nativeEvent?.key ?? '';
    // A day is a gridcell, not a button, so the platform does not turn Enter or Space into a press.
    if (key === 'Enter' || key === ' ') {
      e.preventDefault?.();
      choose(iso);
      return;
    }
    const to = target[key];
    if (!to) return;
    e.preventDefault?.();
    moving.current = true;
    show(to);
  };

  const first = startOfMonth(shown);
  const lead = (parse(first).getUTCDay() - firstDay + 7) % 7;
  const weeks = Math.ceil((lead + daysIn(first)) / 7);
  // The day in the tab order: the one last moved to, else the chosen, else today, else the month's first.
  const tabbable =
    [focused, draft, today].find((d) => d && sameMonth(d, shown)) ?? first;
  const month = format.monthYear(first);
  const goto = (months: number) => setShown(addMonths(first, months));

  return (
    <Labelled label={label}>
      <Pressable
        testID={testID}
        role="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${value ? format.dayShort(value) : t('picker.noDate')}`}
        onPress={() => {
          setDraft(value);
          show(value ?? today);
          setOpen(true);
        }}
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
        <Icon name="calendar" tone="textMuted" />
        <Text numberOfLines={1} style={{ flexShrink: 1, flexGrow: 1 }}>
          {value ? format.dayShort(value) : t('picker.noDate')}
        </Text>
        <Icon name="chevronDown" tone="textMuted" />
      </Pressable>
      <Sheet
        visible={open}
        title={label}
        onClose={close}
        footer={
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: space.sm,
            }}
          >
            <Button
              testID={testID ? `${testID}-cancel` : undefined}
              title={t('picker.cancel')}
              kind="secondary"
              onPress={close}
            />
            <Button
              testID={testID ? `${testID}-done` : undefined}
              title={t('picker.done')}
              onPress={() => {
                onChange(draft);
                close();
              }}
            />
          </View>
        }
      >
        <View style={{ gap: space.sm }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Button
              testID={testID ? `${testID}-prev` : undefined}
              title={format.monthYear(addMonths(first, -1))}
              icon="back"
              iconOnly
              kind="ghost"
              onPress={() => goto(-1)}
            />
            <Text
              testID={testID ? `${testID}-month` : undefined}
              variant="heading"
              aria-live="polite"
            >
              {month}
            </Text>
            <Button
              testID={testID ? `${testID}-next` : undefined}
              title={format.monthYear(addMonths(first, 1))}
              icon="chevron"
              iconOnly
              kind="ghost"
              onPress={() => goto(1)}
            />
          </View>
          <View
            testID={testID ? `${testID}-grid` : undefined}
            role="grid"
            aria-label={month}
          >
            <View role="row" style={{ flexDirection: 'row' }}>
              {Array.from({ length: 7 }, (_, i) => (
                <Text
                  key={i}
                  role="columnheader"
                  variant="caption"
                  weight="medium"
                  tone="textMuted"
                  style={{ flex: 1, textAlign: 'center' }}
                >
                  {format.weekdayShort((firstDay + i) % 7)}
                </Text>
              ))}
            </View>
            {Array.from({ length: weeks }, (_, w) => (
              <View key={w} role="row" style={{ flexDirection: 'row' }}>
                {Array.from({ length: 7 }, (_, c) => {
                  const iso = addDays(first, w * 7 + c - lead);
                  return (
                    <Day
                      key={iso}
                      iso={iso}
                      inMonth={sameMonth(iso, shown)}
                      selected={iso === draft}
                      isToday={iso === today}
                      tabbable={iso === tabbable}
                      onPress={() => choose(iso)}
                      onKeyDown={onKey(iso)}
                      cell={(el) => {
                        if (el) days.current.set(iso, el);
                        else days.current.delete(iso);
                      }}
                      testID={testID ? `${testID}-day-${iso}` : undefined}
                    />
                  );
                })}
              </View>
            ))}
          </View>
          <Row>
            <Chip
              label={t('picker.today')}
              selected={draft === today}
              onPress={() => choose(today)}
              testID={testID ? `${testID}-today` : undefined}
            />
            <Chip
              label={t('picker.tomorrow')}
              selected={draft === addDays(today, 1)}
              onPress={() => choose(addDays(today, 1))}
              testID={testID ? `${testID}-tomorrow` : undefined}
            />
            <Chip
              label={t('picker.noDate')}
              selected={draft === null}
              onPress={() => choose(null)}
              testID={testID ? `${testID}-none` : undefined}
            />
          </Row>
        </View>
      </Sheet>
    </Labelled>
  );
}

function Day({
  iso,
  inMonth,
  selected,
  isToday,
  tabbable,
  onPress,
  onKeyDown,
  cell,
  testID,
}: {
  iso: string;
  inMonth: boolean;
  selected: boolean;
  isToday: boolean;
  tabbable: boolean;
  onPress: () => void;
  onKeyDown: (e: KeyEvent) => void;
  cell: (el: HostInstance | null) => void;
  testID?: string;
}) {
  const { colors, radius, control } = useTheme();
  const { format } = useI18n();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      ref={cell}
      testID={testID}
      role={gridcell}
      aria-label={format.day(iso)}
      aria-selected={selected}
      {...(isToday ? ({ 'aria-current': 'date' } as object) : null)}
      tabIndex={tabbable ? 0 : -1}
      onPress={onPress}
      onKeyDown={onKeyDown}
      {...handlers}
      style={{
        flex: 1,
        height: control.height,
        alignItems: 'center',
        justifyContent: 'center',
        ...ring,
      }}
    >
      <View
        style={{
          width: control.dayCircle,
          height: control.dayCircle,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? colors.accent : 'transparent',
          borderWidth: isToday && !selected ? control.todayRing : 0,
          borderColor: colors.accent,
        }}
      >
        <Text
          tone={
            selected
              ? 'onAccent'
              : isToday
                ? 'accent'
                : inMonth
                  ? 'text'
                  : 'textMuted'
          }
          weight={selected || isToday ? 'bold' : 'regular'}
        >
          {format.number(Number(iso.slice(8)))}
        </Text>
      </View>
    </Pressable>
  );
}

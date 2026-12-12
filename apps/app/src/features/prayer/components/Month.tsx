import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Badge, Button, Text, useTheme } from '../../../core/ui';
import { DAY_TIMES } from '../model';
import type { Prayer, PrayerDay } from '../model';

/** The month and its hijri span, with the buttons that move through months and back to today's. */
export function MonthNav({
  days,
  onPrevious,
  onNext,
  onToday,
  centered,
}: {
  days: PrayerDay[];
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  /** A phone centres the month between the arrows and leaves Today to the tabs. */
  centered?: boolean;
}) {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const first = days[0]?.date ?? '';
  const last = days[days.length - 1]?.date ?? '';
  const heading = (
    <View
      style={{
        flex: centered ? 1 : undefined,
        alignItems: centered ? 'center' : 'flex-start',
      }}
    >
      <Text testID="prayer-month-title" variant="heading">
        {first ? format.monthYear(first) : ''}
      </Text>
      <Text testID="prayer-month-hijri" variant="caption" tone="textMuted">
        {first ? format.hijriSpan(first, last) : ''}
      </Text>
    </View>
  );
  const previous = (
    <Button
      kind="ghost"
      icon="back"
      iconOnly
      title={t('prayer.previousMonth')}
      onPress={onPrevious}
      testID="prayer-month-previous"
    />
  );
  const next = (
    <Button
      kind="ghost"
      icon="chevron"
      iconOnly
      title={t('prayer.nextMonth')}
      onPress={onNext}
      testID="prayer-month-next"
    />
  );
  if (centered)
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {previous}
        {heading}
        {next}
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <View style={{ flex: 1 }}>{heading}</View>
      <Button
        kind="secondary"
        title={t('prayer.today')}
        onPress={onToday}
        testID="prayer-month-today"
      />
      {previous}
      {next}
    </View>
  );
}

/** The month as a table for a wide screen: each day's date, its hijri date and the six times; today's row marked. */
export function MonthTable({
  days,
  today,
  zone,
}: {
  days: PrayerDay[];
  today: string;
  zone: string;
}) {
  const { t, format } = useI18n();
  const { colors, space, radius } = useTheme();
  // Today's row sits on the soft accent band, so its cells take onAccentSoft, the tone that reads on it.
  const cell = (
    text: string,
    tone: 'text' | 'textMuted' | 'onAccentSoft',
    weight?: 'medium',
  ) => (
    <Text variant="caption" weight={weight} tone={tone}>
      {text}
    </Text>
  );
  return (
    <View
      testID="prayer-month-table"
      role="table"
      accessibilityLabel={t('prayer.tableLabel', {
        month: days[0] ? format.monthYear(days[0].date) : '',
      })}
    >
      <View
        role="row"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: space.xs,
          paddingHorizontal: space.xs,
        }}
      >
        <View role="columnheader" style={{ flex: 1.8 }}>
          {cell(t('prayer.date'), 'textMuted', 'medium')}
        </View>
        <View role="columnheader" style={{ flex: 1.6 }}>
          {cell(t('prayer.hijri'), 'textMuted', 'medium')}
        </View>
        {DAY_TIMES.map((p) => (
          <View key={p} role="columnheader" style={{ flex: 1 }}>
            {cell(t(`prayer.${p}`), 'textMuted', 'medium')}
          </View>
        ))}
      </View>
      {days.map((d) => {
        const isToday = d.date === today;
        const tone = isToday ? 'onAccentSoft' : 'text';
        return (
          <View
            key={d.date}
            testID={`prayer-day-${d.date}`}
            role="row"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: space.xs,
              paddingHorizontal: space.xs,
              borderRadius: radius.sm,
              backgroundColor: isToday ? colors.accentSoft : 'transparent',
            }}
          >
            <View
              role="cell"
              style={{
                flex: 1.8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.xs,
              }}
            >
              {cell(
                format.weekdayDay(d.date),
                tone,
                isToday ? 'medium' : undefined,
              )}
              {isToday ? (
                <View>
                  <Badge tone="highlight" label={t('prayer.today')} />
                </View>
              ) : null}
            </View>
            <View role="cell" style={{ flex: 1.6 }}>
              {cell(format.hijriDay(d.date), isToday ? tone : 'textMuted')}
            </View>
            {DAY_TIMES.map((p) => (
              <View key={p} role="cell" style={{ flex: 1 }}>
                {cell(
                  format.clockAt(d.times[p], zone),
                  tone,
                  isToday ? 'medium' : undefined,
                )}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

/**
 * The month for a phone: the six names once, then a block per day with its date and hijri date over its six times,
 * today's on the soft accent band with a Today badge.
 */
export function MonthList({
  days,
  today,
  zone,
}: {
  days: PrayerDay[];
  today: string;
  zone: string;
}) {
  const { t, format } = useI18n();
  const { colors, space, radius, control } = useTheme();
  const time = (d: PrayerDay, p: Prayer, isToday: boolean) => {
    const text = format.clockAt(d.times[p], zone);
    return (
      <Text
        key={p}
        tone={isToday ? 'onAccentSoft' : 'text'}
        accessibilityLabel={t('prayer.timeLabel', {
          prayer: t(`prayer.${p}`),
          time: text,
        })}
        style={{ flex: 1, textAlign: 'center' }}
      >
        {text}
      </Text>
    );
  };
  return (
    <View testID="prayer-month-list">
      <View
        style={{
          flexDirection: 'row',
          // The same inset as a day's block, so each name sits over its column of times.
          padding: space.xs,
          borderBottomWidth: control.hairline,
          borderBottomColor: colors.border,
        }}
        aria-hidden
      >
        {DAY_TIMES.map((p) => (
          <Text
            key={p}
            variant="caption"
            weight="medium"
            tone="textMuted"
            style={{ flex: 1, textAlign: 'center' }}
          >
            {t(`prayer.${p}`)}
          </Text>
        ))}
      </View>
      {days.map((d, i) => {
        const isToday = d.date === today;
        // Today's block is a band of its own, so neither it nor the day above it draws a divider into it.
        const divided =
          !isToday && i < days.length - 1 && days[i + 1].date !== today;
        return (
          <View
            key={d.date}
            testID={`prayer-day-${d.date}`}
            style={{
              padding: space.xs,
              borderRadius: isToday ? radius.md : 0,
              borderBottomWidth: divided ? control.hairline : 0,
              borderBottomColor: colors.border,
              backgroundColor: isToday ? colors.accentSoft : 'transparent',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.xs,
              }}
            >
              <Text variant="caption" style={{ flexShrink: 1 }}>
                <Text
                  variant="caption"
                  weight="bold"
                  tone={isToday ? 'onAccentSoft' : 'text'}
                >
                  {format.weekdayDay(d.date)}
                </Text>
                <Text
                  variant="caption"
                  tone={isToday ? 'onAccentSoft' : 'textMuted'}
                >
                  {` · ${format.hijriDay(d.date)}`}
                </Text>
              </Text>
              {isToday ? (
                <View style={{ marginStart: 'auto' }}>
                  <Badge tone="highlight" label={t('prayer.today')} />
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row' }}>
              {DAY_TIMES.map((p) => time(d, p, isToday))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

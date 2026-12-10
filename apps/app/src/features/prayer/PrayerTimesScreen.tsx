import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Button,
  Card,
  LoadingState,
  Screen,
  SegmentedTabs,
  Text,
  useGridColumns,
  useTheme,
} from '../../core/ui';
import { SetLocationCard } from '../locations';
import { Basis } from './components/Basis';
import { MonthList, MonthNav, MonthTable } from './components/Month';
import { NextPrayerCard, TodayRows } from './components/TodayCards';
import { usePrayerTimes } from './hooks/usePrayerTimes';

/** The month `delta` months from `month`, both YYYY-MM. */
const addMonths = (month: string, delta: number): string => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};

type PhoneView = 'today' | 'month';

/**
 * The Prayer Times screen, for the Default Location: its basis; the next prayer and today's six times; and any
 * month's times, reached by the month arrows. A wide screen shows them side by side; a phone has Today and Month
 * tabs. With no Default Location it asks for one.
 */
export default function PrayerTimesScreen() {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const router = useRouter();
  const phone = useGridColumns() === 1;
  const { ready, location, now, next, month } = usePrayerTimes();
  const [view, setView] = useState<PhoneView>('today');
  // The month shown, YYYY-MM; until one is chosen, today's.
  const [chosen, setChosen] = useState<string>();

  const today = next?.today.date;
  const shown = chosen ?? today?.slice(0, 7);
  const days = shown ? month(shown) : [];
  const zone = location?.time_zone ?? 'UTC';
  const monthNav = (
    <MonthNav
      days={days}
      centered={phone}
      onPrevious={() => shown && setChosen(addMonths(shown, -1))}
      onNext={() => shown && setChosen(addMonths(shown, 1))}
      onToday={() => setChosen(undefined)}
    />
  );

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
        >
          <Button
            kind="ghost"
            icon="back"
            iconOnly
            title={t('prayer.backHome')}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/')
            }
            testID="back"
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="title">{t('module.prayer_times')}</Text>
            {ready && today ? (
              <Text testID="prayer-date" variant="caption" tone="textMuted">
                {format.day(today)}
              </Text>
            ) : null}
          </View>
        </View>
        {ready && location && next ? (
          <Basis location={location} day={next.today} />
        ) : null}
      </View>
      {!ready ? (
        <LoadingState testID="waiting" label={t('prayer.waiting')} />
      ) : !location || !next || !today ? (
        <SetLocationCard
          module={t('module.prayer_times')}
          testID="set-location-prayer"
        />
      ) : (
        <View testID="prayer-screen" style={{ gap: space.md }}>
          {phone ? (
            <>
              <SegmentedTabs
                testID="prayer-view"
                fill
                value={view}
                onChange={(v) => setView(v as PhoneView)}
                options={[
                  { value: 'today', label: t('prayer.today') },
                  { value: 'month', label: t('prayer.month') },
                ]}
              />
              {view === 'today' ? (
                <>
                  <NextPrayerCard next={next} now={now} zone={zone} compact />
                  {/* Under the Today tab, the card is titled only when it lists tomorrow's, after Isha; the date always shows. */}
                  <Card
                    testID="prayer-rows-card"
                    title={next.tomorrow ? t('prayer.tomorrow') : undefined}
                  >
                    <Text
                      testID="prayer-rows-day"
                      variant="caption"
                      tone="textMuted"
                    >
                      {format.day(next.day.date)}
                    </Text>
                    <TodayRows next={next} now={now} zone={zone} />
                  </Card>
                </>
              ) : (
                <>
                  {monthNav}
                  <Card>
                    <MonthList days={days} today={today} zone={zone} />
                  </Card>
                  <Button
                    kind="secondary"
                    block
                    title={t('prayer.thisMonth')}
                    onPress={() => setChosen(undefined)}
                    testID="prayer-month-back"
                  />
                </>
              )}
            </>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: space.md,
              }}
            >
              <View style={{ width: 360, gap: space.md }}>
                <NextPrayerCard
                  next={next}
                  now={now}
                  zone={zone}
                  compact={false}
                />
                <Card
                  testID="prayer-rows-card"
                  title={t(next.tomorrow ? 'prayer.tomorrow' : 'prayer.today')}
                >
                  <Text
                    testID="prayer-rows-day"
                    variant="caption"
                    tone="textMuted"
                  >
                    {format.day(next.day.date)}
                  </Text>
                  <TodayRows next={next} now={now} zone={zone} />
                </Card>
              </View>
              <View style={{ flex: 1 }}>
                <Card>
                  {monthNav}
                  <MonthTable days={days} today={today} zone={zone} />
                </Card>
              </View>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

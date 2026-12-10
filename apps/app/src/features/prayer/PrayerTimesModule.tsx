import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import { Text, useTheme } from '../../core/ui';
import { Basis } from './components/Basis';
import { usePrayerTimes } from './hooks/usePrayerTimes';
import { PRAYERS } from './model';

/**
 * The Prayer Times Module's body on the Layout: the five prayers of the next prayer's day (today, or tomorrow
 * after Isha) in a row, name above time, the next one
 * emphasised, then what the times are computed from (BR-13). The times are on the Default Location's clock,
 * never the User's zone. The set-a-location card for a User with no Saved Location is the Layout's.
 */
export function PrayerTimesModule() {
  const { t, format } = useI18n();
  const { colors, space, radius } = useTheme();
  const { location, next } = usePrayerTimes();

  // The Default Location arrives after the first Saved Location is kept.
  if (!location || !next)
    return <Text tone="textMuted">{t('about.waitingPlace')}</Text>;
  const zone = location.time_zone ?? 'UTC';

  return (
    <View testID="prayer-module" style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {PRAYERS.map((p) => {
          const isNext = p === next.prayer;
          // The day the next prayer falls on: after Isha, tomorrow's five, as the basis line below describes.
          const at = next.day.times[p];
          return (
            <View
              key={p}
              testID={`prayer-cell-${p}`}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: space.xs / 2,
                borderRadius: radius.sm,
                backgroundColor: isNext ? colors.accentSoft : 'transparent',
              }}
            >
              <Text
                variant="caption"
                weight={isNext ? 'bold' : 'regular'}
                tone={isNext ? 'onAccentSoft' : 'textMuted'}
              >
                {t(`prayer.${p}`)}
              </Text>
              <Text
                testID={`prayer-time-${p}`}
                weight={isNext ? 'medium' : 'regular'}
                tone={isNext ? 'onAccentSoft' : 'text'}
                accessibilityLabel={t('prayer.timeLabel', {
                  prayer: t(`prayer.${p}`),
                  time: format.clockAt(at, zone),
                })}
              >
                {format.clockAt(at, zone)}
              </Text>
            </View>
          );
        })}
      </View>
      <Basis location={location} day={next.day} />
    </View>
  );
}

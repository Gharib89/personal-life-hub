import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Icon, Text, useTheme } from '../../../core/ui';
import { placeLine } from '../../locations';
import type { PrayerDay, PrayerPlace } from '../model';

/**
 * What the times are computed from, shown wherever they are (BR-13, BR-15): the Default Location and the
 * Calculation Method its country gives; and, only on a day the high-latitude rule moved a time, which times it
 * moved and by which rule.
 */
export function Basis({
  location,
  day,
}: {
  location: PrayerPlace & { place: string | null; country: string | null };
  day: PrayerDay;
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  const changed = day.rule?.changed.map((p) => t(`prayer.${p}`)) ?? [];
  const times =
    changed.length > 1
      ? t('prayer.and', { a: changed[0], b: changed[1] })
      : changed[0];
  return (
    <View testID="prayer-basis" style={{ gap: space.xs }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
      >
        <Icon name="pin" tone="textMuted" />
        <Text variant="caption" tone="textMuted" style={{ flexShrink: 1 }}>
          {`${placeLine(location)} · ${t(`prayer.method.${day.method}`)}`}
        </Text>
      </View>
      {day.rule && times ? (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
        >
          <Icon name="info" tone="textMuted" />
          <Text
            testID="prayer-rule"
            variant="caption"
            tone="textMuted"
            style={{ flexShrink: 1 }}
          >
            {t(
              day.rule.name === 'seventh_of_the_night'
                ? 'prayer.ruleSeventh'
                : 'prayer.ruleMiddle',
              { times },
            )}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

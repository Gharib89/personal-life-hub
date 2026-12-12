import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import { Button, Text, useGridColumns, useTheme } from '../../core/ui';
import { useCountdown } from './hooks/useCountdown';
import { usePrayerTimes } from './hooks/usePrayerTimes';

/**
 * The Prayer Times Module's head, beside its title: how long until the next prayer, such as "Asr in 1 h 12 min"
 * or "Fajr tomorrow in 6 h 58 min", and a link to the month on the Prayer Times screen.
 */
export function PrayerTimesModuleHead() {
  const { t } = useI18n();
  const { space } = useTheme();
  const router = useRouter();
  const columns = useGridColumns();
  const { next, now } = usePrayerTimes();
  const until = useCountdown(next, now);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {until ? (
        <Text
          variant="caption"
          weight="bold"
          tone="accent"
          testID="prayer-countdown"
        >
          {until.head}
        </Text>
      ) : null}
      <Button
        kind="ghost"
        icon="arrow"
        // Below the 4-column width the card is too narrow for the title, countdown and label in one row, so the
        // link keeps only its arrow there, the label becoming its accessible name.
        iconOnly={columns < 4}
        title={t('prayer.month')}
        onPress={() => router.push('/prayer')}
        testID="prayer-month-link"
      />
    </View>
  );
}

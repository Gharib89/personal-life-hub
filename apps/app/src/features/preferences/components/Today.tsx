import { useI18n, useMinuteClock } from '../../../core/i18n';
import { Text } from '../../../core/ui';

/**
 * Today's date and the time now, as the saved Preferences render them: the User's time zone and language, with
 * the hijri date when hijri display is on. It lets the User check the Hijri Adjustment against their local
 * announcement. Refreshes every minute.
 */
export function Today() {
  const { t, format } = useI18n();
  const now = useMinuteClock();
  return (
    <Text variant="caption" tone="textMuted" testID="today">
      {t('preferences.today', {
        date: format.date(now),
        time: format.time(now),
      })}
    </Text>
  );
}

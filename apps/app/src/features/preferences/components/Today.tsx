import { useEffect, useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { Text } from '../../../core/ui';

/**
 * Today's date and the time now, as the saved Preferences render them: the User's time zone and language, with
 * the hijri date when hijri display is on. It lets the User check the Hijri Adjustment against their local
 * announcement. Refreshes every minute.
 */
export function Today() {
  const { t, format } = useI18n();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Text variant="caption" tone="textMuted" testID="today">
      {t('preferences.today', {
        date: format.date(now),
        time: format.time(now),
      })}
    </Text>
  );
}

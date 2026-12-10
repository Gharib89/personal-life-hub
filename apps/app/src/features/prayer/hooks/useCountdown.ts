import { useI18n } from '../../../core/i18n';
import { countdown } from '../model';
import type { NextPrayer } from '../model';

/**
 * How long until the next prayer, in the User's language: its name, the span as "in 1 h 12 min" and the
 * Module head's line, "Asr in 1 h 12 min" or "Fajr tomorrow in 6 h 58 min". Null while there is no next prayer.
 */
export function useCountdown(
  next: NextPrayer | null,
  now: Date,
): { name: string; until: string; head: string } | null {
  const { t, format } = useI18n();
  if (!next) return null;
  const { hours, minutes } = countdown(now, next.at);
  const time =
    hours > 0
      ? t('prayer.durationHm', {
          hours: format.number(hours),
          minutes: format.number(minutes),
        })
      : t('prayer.durationM', { minutes: format.number(minutes) });
  const name = t(`prayer.${next.prayer}`);
  return {
    name,
    until: t('prayer.in', { time }),
    head: t(next.tomorrow ? 'prayer.headTomorrow' : 'prayer.headIn', {
      prayer: name,
      time,
    }),
  };
}

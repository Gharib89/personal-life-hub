import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Badge, Card, Text, useTheme } from '../../../core/ui';
import { useCountdown } from '../hooks/useCountdown';
import { DAY_TIMES } from '../model';
import type { NextPrayer } from '../model';

/** The page's one dark card: the next prayer's name and time, large, and how long until it. */
export function NextPrayerCard({
  next,
  now,
  zone,
  compact,
}: {
  next: NextPrayer;
  now: Date;
  zone: string;
  /** A phone's card writes in the title style, a wide screen's in the display style. */
  compact: boolean;
}) {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const until = useCountdown(next, now);
  const variant = compact ? 'title' : 'display';
  return (
    <Card
      testID="prayer-next-card"
      tone="inverse"
      title={t('prayer.next')}
      icon="clock"
    >
      <View style={{ gap: space.xs }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: space.sm,
          }}
        >
          <Text
            testID="prayer-next-name"
            variant={variant}
            tone="onInverse"
            style={{ flexShrink: 1 }}
          >
            {until?.name ?? ''}
          </Text>
          <Text testID="prayer-next-time" variant={variant} tone="onInverse">
            {format.clockAt(next.at, zone)}
          </Text>
        </View>
        <Text testID="prayer-next-in" tone="highlight">
          {until?.until ?? ''}
        </Text>
      </View>
    </Card>
  );
}

/**
 * The six times of the next prayer's day in order, Sunrise included: today's, or tomorrow's after Isha, so the
 * list always holds the next prayer. A time that has passed muted, Sunrise in the same type as the prayers; the next prayer in medium weight
 * on the soft accent band, with a Next badge beside its name.
 */
export function TodayRows({
  next,
  now,
  zone,
}: {
  next: NextPrayer;
  now: Date;
  zone: string;
}) {
  const { t, format } = useI18n();
  const { colors, space, radius, control } = useTheme();
  return (
    <View testID="prayer-today-rows">
      {DAY_TIMES.map((p) => {
        const at = next.day.times[p];
        const isNext = p === next.prayer;
        const muted = at <= now;
        const tone = isNext ? 'onAccentSoft' : muted ? 'textMuted' : 'text';
        return (
          <View
            key={p}
            testID={`prayer-row-${p}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              minHeight: control.height,
              paddingHorizontal: space.sm,
              borderRadius: radius.md,
              backgroundColor: isNext ? colors.accentSoft : 'transparent',
            }}
          >
            <Text weight={isNext ? 'medium' : 'regular'} tone={tone}>
              {t(`prayer.${p}`)}
            </Text>
            {isNext ? (
              // A Badge aligns itself to the start of whatever holds it; its own box lets the row centre it.
              <View>
                <Badge
                  testID="prayer-next-badge"
                  tone="highlight"
                  label={t('prayer.nextBadge')}
                />
              </View>
            ) : null}
            <Text
              weight={isNext ? 'medium' : 'regular'}
              tone={tone}
              style={{ marginStart: 'auto' }}
            >
              {format.clockAt(at, zone)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

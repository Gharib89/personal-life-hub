import { useI18n, useMinuteClock } from '../../core/i18n';
import { Badge, EmptyState, Row, Screen, Text } from '../../core/ui';

// The Calendar's stand-in until its feature replaces it: its title, today's date and what will show here.
export function CalendarScreen() {
  const { t, format } = useI18n();
  const now = useMinuteClock();
  return (
    <Screen>
      <Row>
        <Text variant="title">{t('module.calendar')}</Text>
        <Badge label={t('dashboard.placeholder')} />
      </Row>
      <Text variant="caption" tone="textMuted" testID="date">
        {format.date(now)}
      </Text>
      <EmptyState
        title={t('shell.calendarEmptyTitle')}
        body={t('shell.calendarEmptyBody')}
      />
    </Screen>
  );
}

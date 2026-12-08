import { useI18n } from '../../core/i18n';
import type { TranslationKey } from '../../core/i18n';
import { EmptyState, Screen, Text } from '../../core/ui';

// Stand-ins until each destination's own feature replaces its screen.
function Placeholder({ titleKey }: { titleKey: TranslationKey }) {
  const { t } = useI18n();
  return (
    <Screen>
      <Text variant="title">{t(titleKey)}</Text>
      <EmptyState title={t('shell.emptyTitle')} body={t('shell.emptyBody')} />
    </Screen>
  );
}

export const CalendarScreen = () => <Placeholder titleKey="module.calendar" />;
export const TasksScreen = () => <Placeholder titleKey="module.tasks" />;
export const NotesScreen = () => <Placeholder titleKey="module.notes" />;

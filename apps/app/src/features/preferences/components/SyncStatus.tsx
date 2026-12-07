import { useSessionState } from '../../../core/auth';
import { useI18n } from '../../../core/i18n';
import { useSyncStatus } from '../../../core/sync';
import { Text } from '../../../core/ui';

export function SyncStatus() {
  const label = useSyncStatus();
  const { syncError } = useSessionState();
  const { t } = useI18n();
  return (
    <Text variant="caption" tone="textMuted" testID="sync-status">
      {t('sync.status', { status: t(`sync.${label}`) })}
      {syncError ? ` (${syncError})` : ''}
    </Text>
  );
}

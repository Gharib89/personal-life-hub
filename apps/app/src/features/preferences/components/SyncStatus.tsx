import { useSessionState } from '../../../core/auth';
import { useI18n } from '../../../core/i18n';
import { useSyncStatus } from '../../../core/sync';
import { Text } from '../../../core/ui';

export function SyncStatus() {
  const label = useSyncStatus();
  const { syncError } = useSessionState();
  const { t } = useI18n();
  const status = t(`sync.${label}`);
  return (
    <Text variant="caption" tone="textMuted" testID="sync-status">
      {syncError
        ? t('sync.statusWithError', { status, reason: syncError })
        : t('sync.status', { status })}
    </Text>
  );
}

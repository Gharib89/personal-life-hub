import { useSessionState } from '../../../core/auth';
import { useSyncStatus } from '../../../core/sync';
import { Text } from '../../../core/ui';

export function SyncStatus() {
  const label = useSyncStatus();
  const { syncError } = useSessionState();
  return (
    <Text variant="caption" tone="textMuted" testID="sync-status">
      sync: {label}
      {syncError ? ` (${syncError})` : ''}
    </Text>
  );
}

import { useSessionState } from '../../../core/auth';
import { useSyncStatus } from '../../../core/sync';
import { Muted } from '../../../core/ui';

export function SyncStatus() {
  const label = useSyncStatus();
  const { syncError } = useSessionState();
  return (
    <Muted testID="sync-status">
      sync: {label}
      {syncError ? ` (${syncError})` : ''}
    </Muted>
  );
}

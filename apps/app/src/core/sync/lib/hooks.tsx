import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { usePowerSync, useQuery, useStatus } from '@powersync/react';

/** The local database, for a hook to pass to its feature's repository. */
export const useDatabase = (): AbstractPowerSyncDatabase => usePowerSync();

/** Rows of `sql`, re-read whenever the tables it reads change. */
export function useSyncedQuery<Row>(sql: string): Row[] {
  return useQuery<Row>(sql).data;
}

export type SyncLabel = 'uploading' | 'connected' | 'connecting' | 'offline';

export function useSyncStatus(): SyncLabel {
  const status = useStatus();
  if (status.dataFlowStatus.uploading) return 'uploading';
  if (status.connected) return 'connected';
  if (status.connecting) return 'connecting';
  return 'offline';
}

import type { AbstractPowerSyncDatabase } from '@powersync/common';
import {
  PowerSyncContext,
  usePowerSync,
  useQuery,
  useStatus,
} from '@powersync/react';
import type { ReactNode } from 'react';

/** Mounts PowerSync's own context, which `@powersync/react`'s hooks read, over `database`. */
export function DatabaseProvider({
  database,
  children,
}: {
  database: AbstractPowerSyncDatabase;
  children: ReactNode;
}) {
  return (
    <PowerSyncContext.Provider value={database}>
      {children}
    </PowerSyncContext.Provider>
  );
}

/** The local database, for a hook to pass to its feature's repository. */
export const useDatabase = (): AbstractPowerSyncDatabase => usePowerSync();

/** Rows of `sql`, re-read whenever the tables it reads change. */
export function useSyncedQuery<Row>(
  sql: string,
  parameters?: unknown[],
): Row[] {
  return useQuery<Row>(sql, parameters).data;
}

export type SyncLabel = 'uploading' | 'connected' | 'connecting' | 'offline';

export function useSyncStatus(): SyncLabel {
  const status = useStatus();
  if (status.dataFlowStatus.uploading) return 'uploading';
  if (status.connected) return 'connected';
  if (status.connecting) return 'connecting';
  return 'offline';
}

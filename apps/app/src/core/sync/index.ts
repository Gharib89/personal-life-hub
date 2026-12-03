// What features use from sync: the database and its queries, the one local-write path, and the sync status.
// The provider is `SyncProvider.tsx`; connecting and clearing per User is `connection.ts`.
export { Connector } from './lib/connector';
export type { ConnectorOptions } from './lib/connector';
export {
  DatabaseProvider,
  useDatabase,
  useSyncedQuery,
  useSyncStatus,
} from './lib/hooks';
export type { SyncLabel } from './lib/hooks';
export { localWrite } from './lib/localWrite';
export { AppSchema } from './lib/schema';
export type { Database, PreferencesRecord } from './lib/schema';

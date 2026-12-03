// What features use from sync: the database and its queries, the one local-write path, the sync status, and
// the connector and schema the tests drive. The provider is `SyncProvider.tsx`; connecting and clearing per
// User is `connection.ts`.
export { Connector } from './lib/connector';
export { useDatabase, useSyncedQuery, useSyncStatus } from './lib/hooks';
export { localWrite } from './lib/localWrite';
export { AppSchema } from './lib/schema';
export type { Database, PreferencesRecord } from './lib/schema';

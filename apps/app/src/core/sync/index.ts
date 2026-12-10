// What features use from sync: the database and its queries, the one local-write, -create and -delete paths,
// the sync status, the wait for queued uploads before a reload, and the connector and schema the tests drive.
// The provider is `SyncProvider.tsx`; connecting and clearing per User is `connection.ts`.
export { Connector } from './lib/connector';
export { useDatabase, useSyncedQuery, useSyncStatus } from './lib/hooks';
export { localCreate, localDelete, localWrite, newId } from './lib/localWrite';
export { AppSchema } from './lib/schema';
export { settleUploads } from './lib/uploads';
export type {
  Database,
  FolderRecord,
  LayoutRecord,
  NoteRecord,
  ModuleRecord,
  PreferencesRecord,
  RateSnapshotRecord,
  SavedLocationRecord,
  SubtaskRecord,
  TaskListRecord,
  TaskRecord,
} from './lib/schema';

import { PowerSyncDatabase } from '@powersync/react-native';
import { AppSchema } from './schema';

// Native (Android dev build): op-sqlite is bundled in @powersync/react-native. Web uses db.web.ts.
export const powersync = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'powersync.db' },
});

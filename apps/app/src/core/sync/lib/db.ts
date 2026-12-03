import { PowerSyncDatabase } from '@powersync/react-native';
import { AppSchema } from './schema';

// Native (Android dev build): @powersync/react-native uses op-sqlite, which is a direct dependency of this app because native autolinking needs it in the app's own package.json. Web uses db.web.ts.
export const powersync = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'powersync.db' },
});

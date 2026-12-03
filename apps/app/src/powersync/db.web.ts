import { PowerSyncDatabase } from '@powersync/web';
import { AppSchema } from './schema';

// Web: the worker and wasm are copied to public/@powersync by `pnpm powersync:assets` (postinstall).
// vfs 'auto' picks OPFS and needs no cross-origin isolation.
export const powersync = new PowerSyncDatabase({
  schema: AppSchema,
  database: {
    dbFilename: 'powersync.db',
    vfs: 'auto',
    worker: '/@powersync/worker.js',
  },
  sync: { worker: '/@powersync/worker.js' },
});

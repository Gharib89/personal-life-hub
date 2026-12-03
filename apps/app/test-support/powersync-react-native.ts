import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PowerSyncDatabase as NodeDatabase } from '@powersync/node';
import type { Schema } from '@powersync/node';

// Vitest resolves `@powersync/react-native` here (vitest.config.mts), so the app's own database module opens a
// real PowerSync store on Node, in a fresh directory per test worker. Everything above the SQLite driver
// (the schema, the CRUD queue, `@powersync/react`'s hooks) is the app's real code.
export class PowerSyncDatabase extends NodeDatabase {
  constructor({
    schema,
    database,
  }: {
    schema: Schema;
    database: { dbFilename: string };
  }) {
    super({
      schema,
      database: {
        dbFilename: database.dbFilename,
        dbLocation: mkdtempSync(join(tmpdir(), 'hub-app-')),
      },
    });
  }
}

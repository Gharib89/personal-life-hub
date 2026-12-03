import type {
  AbstractPowerSyncDatabase,
  PowerSyncBackendConnector,
} from '@powersync/common';
import { sendChange } from '../api/backend';
import { config } from '../config';
import { supabase } from '../lib/supabase';

async function accessToken(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.access_token ?? null;
}

export class Connector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const token = await accessToken();
    if (!token) return null;
    return { endpoint: config.powersyncUrl, token };
  }

  // One queued change per backend call, each carrying the version it was made against.
  // Applied, Sync Conflict and Rejected Change are all answers: the queue moves on (recording them is #68's).
  // Anything else is transient: throw, and PowerSync retries after its wait.
  async uploadData(db: AbstractPowerSyncDatabase): Promise<void> {
    const tx = await db.getNextCrudTransaction();
    if (!tx) return;
    const token = await accessToken();
    if (!token) throw new Error('not signed in: upload deferred');

    for (const entry of tx.crud) {
      const baseVersion = entry.previousValues?.version;
      // The row's previous version is the base; the locally bumped one is never sent, since the backend sets its own.
      const { version: _localVersion, ...data } = entry.opData ?? {};
      const answer = await sendChange(token, {
        table: entry.table,
        op: entry.op,
        id: entry.id,
        data,
        baseVersion: typeof baseVersion === 'number' ? baseVersion : undefined,
      });
      if (!answer)
        throw new Error(`backend unavailable for ${entry.table}/${entry.id}`);
      if (answer.outcome !== 'applied')
        console.warn('change not applied', entry.table, entry.id, answer);
    }
    await tx.complete();
  }
}

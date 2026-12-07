import type {
  AbstractPowerSyncDatabase,
  PowerSyncBackendConnector,
} from '@powersync/common';
import type { Change, ChangeOutcome } from '../../api';
import { config } from '../../config';

export type ConnectorOptions = {
  /** The session's access token; null when signed out. Auth passes it in, so sync never imports auth. */
  getToken: () => Promise<string | null>;
  /** The write API call: `core/api`'s client `sendChange`. */
  sendChange: (change: Change) => Promise<ChangeOutcome>;
};

export class Connector implements PowerSyncBackendConnector {
  readonly getToken: ConnectorOptions['getToken'];
  readonly sendChange: ConnectorOptions['sendChange'];

  constructor({ getToken, sendChange }: ConnectorOptions) {
    this.getToken = getToken;
    this.sendChange = sendChange;
  }

  async fetchCredentials() {
    const token = await this.getToken();
    if (!token) return null;
    return { endpoint: config.powersyncUrl, token };
  }

  // One queued change per backend call, each carrying the version it was made against.
  // Applied, Sync Conflict and Rejected Change are all answers: the queue moves on (recording them is #68's).
  // A transient outcome throws, and PowerSync retries after its wait.
  async uploadData(db: AbstractPowerSyncDatabase): Promise<void> {
    const tx = await db.getNextCrudTransaction();
    if (!tx) return;
    // The database's client id joined with the entry's clientId names the change on every device and
    // stays the same when this transaction is sent again after the app died mid-upload.
    const dbClientId = await db.getClientId();

    for (const entry of tx.crud) {
      const baseVersion = entry.previousValues?.version;
      // The row's previous version is the base; the version localWrite bumped is never sent, since the
      // backend sets its own.
      const { version: _localVersion, ...data } = entry.opData ?? {};
      const answer = await this.sendChange({
        table: entry.table,
        op: entry.op,
        id: entry.id,
        data,
        baseVersion: typeof baseVersion === 'number' ? baseVersion : undefined,
        changeId: `${dbClientId}:${entry.clientId}`,
      });
      if (answer.outcome === 'transient')
        throw new Error(
          `upload deferred for ${entry.table}/${entry.id}: ${answer.reason}`,
        );
      if (answer.outcome !== 'applied')
        console.warn('change not applied', entry.table, entry.id, answer);
    }
    await tx.complete();
  }
}

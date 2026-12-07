import type { AbstractPowerSyncDatabase } from '@powersync/common';

// Long enough for an upload on a working connection; offline, the queue waits in SQLite through the reload.
const SETTLE_TIMEOUT_MS = 5000;

/**
 * Resolves once the upload queue is empty, or after a few seconds if it never empties, as when offline. A reload
 * that cuts an upload short after the backend applied it sends the change again from the same base, which the
 * backend then answers as a Sync Conflict (ADR 0010). The wait only narrows that window, so a failed read of the
 * queue ends it with a warning rather than blocking the reload.
 */
export async function settleUploads(
  db: AbstractPowerSyncDatabase,
): Promise<void> {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  try {
    while ((await db.getUploadQueueStats()).count > 0 && Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 100));
  } catch (err: unknown) {
    console.warn('upload queue unreadable, reloading without waiting', err);
  }
}

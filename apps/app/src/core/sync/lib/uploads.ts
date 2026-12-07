import type { AbstractPowerSyncDatabase } from '@powersync/common';

/**
 * Resolves once the upload queue is empty, or after `timeoutMs` if it never empties, as when offline. A reload
 * that cuts an upload short after the backend applied it sends the change again from the same base, which the
 * backend then answers as a Sync Conflict (ADR 0010). A queue left at the timeout survives the reload.
 */
export async function settleUploads(
  db: AbstractPowerSyncDatabase,
  timeoutMs = 5000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while ((await db.getUploadQueueStats()).count > 0 && Date.now() < deadline)
    await new Promise((resolve) => setTimeout(resolve, 100));
}

import { Connector } from './lib/connector';
import type { ConnectorOptions } from './lib/connector';
import { powersync } from './lib/db';

// The sync connection, for `core/auth`: the local database holds one User's rows. Connecting and clearing it
// run one step at a time, so a clear never interleaves with a connect still in flight (an auth event may wait
// out a connect attempt).
let lifecycle: Promise<void> = Promise.resolve();
// The User whose rows the local database may hold: undefined while unknown, null once cleared.
let localUser: string | null | undefined;

function inOrder(step: () => Promise<void>): Promise<void> {
  const run = lifecycle.then(step);
  lifecycle = run.catch(() => undefined); // The caller handles the failure; the next step still runs.
  return run;
}

/**
 * Clears the local database when `user` is not the User whose rows it holds. At start (`initial`), the stored
 * rows are taken to be the stored session's User. Rejects when the clear fails, keeping the old User, so the
 * next call clears again.
 */
export function clearIfUserChanged(
  user: string | null,
  initial: boolean,
): Promise<void> {
  return inOrder(async () => {
    if (initial && user) localUser = user;
    if (localUser === user) return;
    await powersync.disconnectAndClear();
    localUser = user;
  });
}

/**
 * Connects the sync stream, in order with the clears, unless `stillWanted` says otherwise by then (a sign-out
 * queued ahead of this step has already cleared the session: connecting would download the rows again).
 */
export function connectSync(
  options: ConnectorOptions,
  stillWanted: () => Promise<boolean>,
): Promise<void> {
  return inOrder(async () => {
    if (await stillWanted()) await powersync.connect(new Connector(options));
  });
}

import { config } from '../config';

// The write API's answers (ADR 0010). 200, 409 and 422 are answers; anything else is transient.
export type ChangeOutcome =
  | { outcome: 'applied'; version: number }
  | { outcome: 'sync_conflict'; currentVersion: number }
  | { outcome: 'rejected'; reason: string };

export type Change = {
  table: string;
  op: string;
  id: string;
  data: Record<string, unknown>;
  baseVersion: number | undefined;
};

async function post(
  path: string,
  token: string,
  body: unknown,
): Promise<Response> {
  return fetch(`${config.backendUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

// Idempotent: creates the User, default Preferences and the first containers on the first call only.
export async function provisionAccount(
  token: string,
  timeZone: string,
): Promise<void> {
  const res = await post('/v1/account', token, { timeZone });
  if (!res.ok) throw new Error(`provisioning failed: ${res.status}`);
}

// Returns the backend's answer, or null when the outcome is transient (5xx, auth, anything unexpected):
// the caller then throws so PowerSync retries the queue.
export async function sendChange(
  token: string,
  change: Change,
): Promise<ChangeOutcome | null> {
  const res = await post('/v1/changes', token, change);
  if (res.status === 200 || res.status === 409 || res.status === 422) {
    return (await res.json()) as ChangeOutcome;
  }
  return null;
}

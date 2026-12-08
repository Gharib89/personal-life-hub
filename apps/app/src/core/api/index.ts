import { config } from '../config';

// The only module that calls `fetch` (ADR 0013); ESLint holds the rest of the app to that.

export { searchPlaces, timeZoneAt } from './lib/places';
export type { Place } from './lib/places';

/** One queued change, carrying the version it was made against (ADR 0010). */
export type Change = {
  table: string;
  op: string;
  id: string;
  data: Record<string, unknown>;
  baseVersion: number | undefined;
  /** The same on every re-send of this change and unique across devices, so the backend answers a repeat as applied. */
  changeId?: string;
};

/**
 * The write API's answers (ADR 0010): 200, 409 and 422 are answers. Anything else, a failed request, a
 * timeout or no session is `transient`, and the caller retries.
 */
export type ChangeOutcome =
  | { outcome: 'applied'; version: number }
  | { outcome: 'sync_conflict'; currentVersion: number }
  | { outcome: 'rejected'; reason: string }
  | Transient;

export type Transient = { outcome: 'transient'; reason: string };

export type ApiClient = {
  /**
   * Idempotent: creates the User, default Preferences and the first containers on the first call only. The
   * Preferences start in the device's time zone and the language the app is showing.
   */
  provisionAccount(
    timeZone: string,
    language: string,
  ): Promise<{ outcome: 'applied' } | Transient>;
  sendChange(change: Change): Promise<ChangeOutcome>;
};

export type ApiClientOptions = {
  /** The session's access token, read for every request; null when signed out. */
  getToken: () => Promise<string | null>;
  baseUrl?: string;
  /** A request still unanswered after this long is transient, so one hung request cannot stall the upload queue. */
  timeoutMs?: number;
};

export function createApiClient({
  getToken,
  baseUrl = config.backendUrl,
  timeoutMs = 15_000,
}: ApiClientOptions): ApiClient {
  // Posts `body` and hands the response to `read`, all under one timeout.
  async function post<T>(
    path: string,
    body: unknown,
    read: (res: Response) => Promise<T | Transient>,
  ): Promise<T | Transient> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const token = await getToken();
      if (!token) return { outcome: 'transient', reason: 'not signed in' };
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      return await read(res);
    } catch (err) {
      const reason = controller.signal.aborted
        ? `timed out after ${timeoutMs} ms`
        : err instanceof Error
          ? err.message
          : String(err);
      return { outcome: 'transient', reason };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    provisionAccount: (timeZone, language) =>
      post('/v1/account', { timeZone, language }, async (res) =>
        res.ok
          ? { outcome: 'applied' as const }
          : {
              outcome: 'transient',
              reason: `provisioning failed: ${res.status}`,
            },
      ),
    sendChange: (change) =>
      post('/v1/changes', change, async (res) =>
        res.status === 200 || res.status === 409 || res.status === 422
          ? ((await res.json()) as ChangeOutcome)
          : { outcome: 'transient', reason: `backend answered ${res.status}` },
      ),
  };
}

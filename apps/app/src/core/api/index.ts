import { config } from '../config';

// The only module that calls `fetch` (ADR 0013); ESLint holds the rest of the app to that.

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

/** An image picked on the device: where to read it, and its type. */
export type PickedImage = { uri: string; mimeType: string };

/**
 * An Attachment upload's answers: `not_found` while the Note has not reached the backend yet (the
 * caller tries again once its queue has gone up), `rejected` for an image the backend refuses.
 */
export type UploadOutcome =
  | { outcome: 'applied' }
  | { outcome: 'not_found' }
  | { outcome: 'rejected'; reason: 'too_large' | 'not_an_image' | 'refused' }
  | Transient;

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
  /** Adds the picked image to the Note as Attachment `id`; the backend creates its row (ADR 0018). */
  uploadAttachment(
    noteId: string,
    id: string,
    image: PickedImage,
  ): Promise<UploadOutcome>;
  /** A link to the Attachment's image, signed for an hour. */
  attachmentUrl(
    id: string,
  ): Promise<
    { outcome: 'ok'; url: string } | { outcome: 'not_found' } | Transient
  >;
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
  // Sends one request with the session's token and hands the response to `read`, all under one
  // timeout; `body` builds the payload inside it, so reading a picked file is timed too.
  async function request<T>(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    send: { contentType?: string; body?: () => Promise<BodyInit> },
    read: (res: Response) => Promise<T | Transient>,
    limitMs = timeoutMs,
  ): Promise<T | Transient> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), limitMs);
    try {
      const token = await getToken();
      if (!token) return { outcome: 'transient', reason: 'not signed in' };
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(send.contentType ? { 'content-type': send.contentType } : {}),
          authorization: `Bearer ${token}`,
        },
        ...(send.body ? { body: await send.body() } : {}),
        signal: controller.signal,
      });
      return await read(res);
    } catch (err) {
      const reason = controller.signal.aborted
        ? `timed out after ${limitMs} ms`
        : err instanceof Error
          ? err.message
          : String(err);
      return { outcome: 'transient', reason };
    } finally {
      clearTimeout(timer);
    }
  }

  const post = <T>(
    path: string,
    body: unknown,
    read: (res: Response) => Promise<T | Transient>,
  ) =>
    request(
      'POST',
      path,
      {
        contentType: 'application/json',
        body: async () => JSON.stringify(body),
      },
      read,
    );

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
    uploadAttachment: (noteId, id, image) =>
      request<UploadOutcome>(
        'PUT',
        `/v1/notes/${noteId}/attachments/${id}`,
        {
          contentType: image.mimeType,
          // fetch reads a picked file's uri on web (blob:) and on Android (file:) alike.
          body: async () => (await fetch(image.uri)).blob(),
        },
        async (res) => {
          if (res.ok) return { outcome: 'applied' };
          if (res.status === 404) return { outcome: 'not_found' };
          if (res.status === 413)
            return { outcome: 'rejected', reason: 'too_large' };
          if (res.status === 415)
            return { outcome: 'rejected', reason: 'not_an_image' };
          if (res.status === 400 || res.status === 409)
            return { outcome: 'rejected', reason: 'refused' };
          return {
            outcome: 'transient',
            reason: `backend answered ${res.status}`,
          };
        },
        // An image of up to 10 MB over a phone's connection.
        Math.max(timeoutMs, 60_000),
      ),
    attachmentUrl: (id) =>
      request('GET', `/v1/attachments/${id}/url`, {}, async (res) => {
        if (res.ok)
          return {
            outcome: 'ok' as const,
            url: ((await res.json()) as { url: string }).url,
          };
        if (res.status === 404) return { outcome: 'not_found' as const };
        return {
          outcome: 'transient',
          reason: `backend answered ${res.status}`,
        };
      }),
  };
}

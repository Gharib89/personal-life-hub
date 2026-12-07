import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../index';
import type { Change } from '../index';

const change: Change = {
  table: 'preferences',
  op: 'PATCH',
  id: 'p1',
  data: { display_name: 'Alice' },
  baseVersion: 1,
};

function answer(status: number, body: unknown = {}) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

const client = (timeoutMs = 1000) =>
  createApiClient({
    baseUrl: 'https://api.hub.example',
    getToken: async () => 'token-1',
    timeoutMs,
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('sendChange', () => {
  it('posts the change to the base URL with the session token', async () => {
    const fetchMock = answer(200, { outcome: 'applied', version: 2 });
    vi.stubGlobal('fetch', fetchMock);
    await client().sendChange(change);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.hub.example/v1/changes',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(change),
        headers: expect.objectContaining({ authorization: 'Bearer token-1' }),
      }),
    );
  });

  it.each([
    [200, { outcome: 'applied', version: 2 }],
    [409, { outcome: 'sync_conflict', currentVersion: 3 }],
    [422, { outcome: 'rejected', reason: 'time zone unknown' }],
  ])('returns the backend answer to a %i', async (status, body) => {
    vi.stubGlobal('fetch', answer(status, body));
    expect(await client().sendChange(change)).toEqual(body);
  });

  it('is transient on any other status', async () => {
    vi.stubGlobal('fetch', answer(503));
    expect(await client().sendChange(change)).toMatchObject({
      outcome: 'transient',
    });
  });

  it('is transient when the request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    expect(await client().sendChange(change)).toEqual({
      outcome: 'transient',
      reason: 'Failed to fetch',
    });
  });

  it('is transient with no session token, without calling the backend', async () => {
    const fetchMock = answer(200);
    vi.stubGlobal('fetch', fetchMock);
    const signedOut = createApiClient({ getToken: async () => null });
    expect(await signedOut.sendChange(change)).toMatchObject({
      outcome: 'transient',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is transient when the backend takes longer than the timeout', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) =>
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            ),
          ),
      ),
    );
    const pending = client(5000).sendChange(change);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await pending).toEqual({
      outcome: 'transient',
      reason: 'timed out after 5000 ms',
    });
  });
});

describe('provisionAccount', () => {
  it('posts the time zone and language and is applied on success', async () => {
    const fetchMock = answer(200);
    vi.stubGlobal('fetch', fetchMock);
    expect(await client().provisionAccount('Africa/Cairo', 'ar')).toEqual({
      outcome: 'applied',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.hub.example/v1/account',
      expect.objectContaining({
        body: JSON.stringify({ timeZone: 'Africa/Cairo', language: 'ar' }),
      }),
    );
  });

  it('is transient on a failed status', async () => {
    vi.stubGlobal('fetch', answer(500));
    expect(await client().provisionAccount('UTC', 'en')).toEqual({
      outcome: 'transient',
      reason: 'provisioning failed: 500',
    });
  });
});

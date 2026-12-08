import { describe, expect, it } from 'vitest';
import { KEEP_ALIVE_USER, keepAlive } from '../src/keep-alive.ts';

const opts = {
  supabaseUrl: 'http://supabase.test',
  publishableKey: 'pub',
  secretKey: 'secret',
  password: 'pw',
  powersyncUrl: 'http://powersync.test',
};

type Call = { url: string; init: RequestInit };

// A fake Supabase and PowerSync: answers each call the keep-alive makes, in order.
function fakeServices(
  stream: string[],
  overrides: Partial<Record<string, Response>> = {},
) {
  const calls: Call[] = [];
  const fetcher = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const path = new URL(url).pathname;
    const override = overrides[path];
    if (override) return override;
    if (path === '/auth/v1/admin/users') return new Response('{}');
    if (path === '/auth/v1/token')
      return new Response(JSON.stringify({ access_token: 'jwt' }));
    if (path === '/rest/v1/preferences') return new Response('[]');
    if (path === '/sync/stream')
      return new Response(stream.map((l) => `${l}\n`).join(''), {
        headers: { 'content-type': 'application/x-ndjson' },
      });
    return new Response('unexpected', { status: 500 });
  };
  return { calls, fetcher };
}

const synced = [
  '{"checkpoint":{"last_op_id":"7","buckets":[]}}',
  '{"checkpoint_complete":{"last_op_id":"7"}}',
  '{"token_expires_in":3600}',
];

describe('keepAlive', () => {
  it('signs in as its own service User, calls Supabase, then syncs to a complete checkpoint', async () => {
    const { calls, fetcher } = fakeServices(synced);
    expect(await keepAlive(opts, fetcher)).toEqual({ lastOpId: '7' });

    const [create, signIn, rest, sync] = calls;
    expect(JSON.parse(String(create?.init.body))).toMatchObject({
      id: KEEP_ALIVE_USER.id,
      email: KEEP_ALIVE_USER.email,
      password: 'pw',
    });
    expect(signIn?.url).toBe(
      'http://supabase.test/auth/v1/token?grant_type=password',
    );
    expect(JSON.parse(String(signIn?.init.body))).toEqual({
      email: KEEP_ALIVE_USER.email,
      password: 'pw',
    });
    expect(rest?.url).toBe(
      'http://supabase.test/rest/v1/preferences?select=id&limit=1',
    );
    expect(new Headers(rest?.init.headers).get('authorization')).toBe(
      'Bearer jwt',
    );
    expect(sync?.url).toBe('http://powersync.test/sync/stream');
    expect(new Headers(sync?.init.headers).get('authorization')).toBe(
      'Token jwt',
    );
  });

  it('is not the demo persona, so a seed reset never touches it', async () => {
    const { PERSONA } = await import('../src/seed.ts');
    expect(KEEP_ALIVE_USER.id).not.toBe(PERSONA.id);
    expect(KEEP_ALIVE_USER.email).not.toBe(PERSONA.email);
  });

  it('fails when the stream ends before a complete checkpoint', async () => {
    const { fetcher } = fakeServices([synced[0] as string]);
    await expect(keepAlive(opts, fetcher)).rejects.toThrow(
      'ended before a complete checkpoint',
    );
  });

  it('fails, rather than hangs, when no checkpoint arrives in time', async () => {
    const { fetcher: services } = fakeServices(synced);
    // A stream that stays open with no lines until the request is aborted.
    const fetcher = async (url: string, init: RequestInit) => {
      if (!url.endsWith('/sync/stream')) return services(url, init);
      const body = new ReadableStream({
        start(controller) {
          init.signal?.addEventListener('abort', () =>
            controller.error(init.signal?.reason),
          );
        },
      });
      return new Response(body);
    };
    await expect(
      keepAlive({ ...opts, syncTimeoutMs: 50 }, fetcher),
    ).rejects.toThrow('the sync reached no complete checkpoint in 50 ms');
  });

  it('fails on a refused sign-in', async () => {
    const { fetcher } = fakeServices(synced, {
      '/auth/v1/token': new Response('bad password', { status: 400 }),
    });
    await expect(keepAlive(opts, fetcher)).rejects.toThrow(
      'signing in failed: 400',
    );
  });

  it('fails on a refused Supabase call', async () => {
    const { fetcher } = fakeServices(synced, {
      '/rest/v1/preferences': new Response('paused', { status: 503 }),
    });
    await expect(keepAlive(opts, fetcher)).rejects.toThrow(
      'the Supabase call failed: 503',
    );
  });

  it('fails on a refused sync', async () => {
    const { fetcher } = fakeServices(synced, {
      '/sync/stream': new Response('deactivated', { status: 401 }),
    });
    await expect(keepAlive(opts, fetcher)).rejects.toThrow(
      'opening the sync stream failed: 401',
    );
  });
});

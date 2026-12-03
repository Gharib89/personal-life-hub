import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
beforeAll(async () => {
  s = await createStack({ corsOrigins: ['http://localhost:8081'] });
});
afterAll(async () => {
  await s.close();
});

const preflight = (origin: string) =>
  Promise.resolve(
    s.app.request('/v1/changes', {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization,content-type',
      },
    }),
  );

describe('CORS on /v1', () => {
  it('answers a preflight from an allowed origin with the allow headers', async () => {
    const res = await preflight('http://localhost:8081');
    expect(res.headers.get('access-control-allow-origin')).toBe(
      'http://localhost:8081',
    );
    expect(
      res.headers.get('access-control-allow-headers')?.toLowerCase(),
    ).toContain('authorization');
  });

  it('does not allow a foreign origin', async () => {
    const res = await preflight('http://evil.example');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('adds the header to a real response for an allowed origin', async () => {
    const res = await s.app.request('/v1/account', {
      method: 'POST',
      headers: { origin: 'http://localhost:8081' },
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('access-control-allow-origin')).toBe(
      'http://localhost:8081',
    );
  });
});

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack, ISSUER, START } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
beforeAll(async () => {
  s = await createStack();
});
afterAll(async () => {
  await s.close();
});

async function rows(sql: string, params: unknown[]) {
  return (await s.pool.query(sql, params)).rows;
}

describe('POST /v1/account', () => {
  it('provisions the User, default Preferences, one Local Calendar and one Local Task List on first call', async () => {
    const sub = randomUUID();
    const res = await s.call('POST', '/v1/account', {}, await s.token(sub));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ userId: sub, created: true });

    const [user] = await rows('select * from users where id = $1', [sub]);
    expect(user.created_at.toISOString()).toBe(START);

    const [prefs] = await rows('select * from preferences where id = $1', [
      sub,
    ]);
    expect(prefs).toMatchObject({
      display_name: '',
      time_zone: 'UTC',
      first_day_of_week: 1,
      temperature_unit: 'celsius',
      base_currency: 'USD',
      ai_enabled: false,
      language: 'en',
      hijri_display: false,
      hijri_adjustment: 0,
      version: 1,
    });
    expect(prefs.updated_at.toISOString()).toBe(START);

    const calendars = await rows('select * from calendars where user_id = $1', [
      sub,
    ]);
    expect(calendars).toHaveLength(1);
    expect(calendars[0]).toMatchObject({ source: 'local', version: 1 });
    const lists = await rows('select * from task_lists where user_id = $1', [
      sub,
    ]);
    expect(lists).toHaveLength(1);
    expect(lists[0]).toMatchObject({ source: 'local', version: 1 });
  });

  it('uses the device time zone from the body when it is a real zone', async () => {
    const sub = randomUUID();
    await s.call(
      'POST',
      '/v1/account',
      { timeZone: 'Africa/Cairo' },
      await s.token(sub),
    );
    const [prefs] = await rows(
      'select time_zone from preferences where id = $1',
      [sub],
    );
    expect(prefs.time_zone).toBe('Africa/Cairo');
  });

  it.each([
    ['ar', 'ar'],
    ['en', 'en'],
    ['fr', 'en'],
    [7, 'en'],
  ])(
    'takes the device language %j from the body, falling back to English: %s',
    async (language, stored) => {
      const sub = randomUUID();
      const res = await s.call(
        'POST',
        '/v1/account',
        { language },
        await s.token(sub),
      );
      expect(res.status).toBe(201);
      const [prefs] = await rows(
        'select language from preferences where id = $1',
        [sub],
      );
      expect(prefs.language).toBe(stored);
    },
  );

  it('falls back to UTC when the device time zone is not a real zone', async () => {
    const sub = randomUUID();
    const res = await s.call(
      'POST',
      '/v1/account',
      { timeZone: 'Mars/Olympus' },
      await s.token(sub),
    );
    expect(res.status).toBe(201);
    const [prefs] = await rows(
      'select time_zone from preferences where id = $1',
      [sub],
    );
    expect(prefs.time_zone).toBe('UTC');
  });

  it('changes nothing when called again for the same User', async () => {
    const sub = randomUUID();
    const token = await s.token(sub);
    await s.call('POST', '/v1/account', { timeZone: 'Africa/Cairo' }, token);
    s.clock.set(new Date('2026-12-04T07:00:00Z'));
    const again = await s.call(
      'POST',
      '/v1/account',
      { timeZone: 'Asia/Tokyo' },
      token,
    );
    s.clock.set(new Date(START));

    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ userId: sub, created: false });
    expect(
      await rows('select * from calendars where user_id = $1', [sub]),
    ).toHaveLength(1);
    expect(
      await rows('select * from task_lists where user_id = $1', [sub]),
    ).toHaveLength(1);
    const [prefs] = await rows('select * from preferences where id = $1', [
      sub,
    ]);
    expect(prefs.time_zone).toBe('Africa/Cairo');
    expect(prefs.updated_at.toISOString()).toBe(START);
  });

  it('provisions exactly once when two calls race', async () => {
    const sub = randomUUID();
    const token = await s.token(sub);
    const [a, b] = await Promise.all([
      s.call('POST', '/v1/account', {}, token),
      s.call('POST', '/v1/account', {}, token),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(
      await rows('select * from calendars where user_id = $1', [sub]),
    ).toHaveLength(1);
  });

  it('accepts a call with no body', async () => {
    const res = await s.app.request('/v1/account', {
      method: 'POST',
      headers: { authorization: `Bearer ${await s.token(randomUUID())}` },
    });
    expect(res.status).toBe(201);
  });
});

describe('authentication', () => {
  it('answers 401 when there is no token', async () => {
    expect((await s.call('POST', '/v1/account', {})).status).toBe(401);
  });

  it('answers 401 for a token that is not a JWT', async () => {
    expect((await s.call('POST', '/v1/account', {}, 'not-a-jwt')).status).toBe(
      401,
    );
  });

  it('answers 401 for a token signed by a key the JWKS does not list', async () => {
    const token = await s.tokenSignedByStranger(randomUUID());
    expect((await s.call('POST', '/v1/account', {}, token)).status).toBe(401);
  });

  it('answers 401 for a token from another issuer', async () => {
    const token = await s.token(randomUUID(), {
      issuer: 'http://evil.example/auth/v1',
    });
    expect((await s.call('POST', '/v1/account', {}, token)).status).toBe(401);
    expect(ISSUER).not.toBe('http://evil.example/auth/v1');
  });

  it('answers 401 for a token whose audience is not authenticated', async () => {
    const token = await s.token(randomUUID(), { audience: 'anon' });
    expect((await s.call('POST', '/v1/account', {}, token)).status).toBe(401);
  });

  it('answers 401 for a token whose subject is not a UUID', async () => {
    const token = await s.token('not-a-uuid');
    expect((await s.call('POST', '/v1/account', {}, token)).status).toBe(401);
  });

  it('creates nothing for a rejected token', async () => {
    const before = await rows('select count(*)::int as n from users', []);
    await s.call('POST', '/v1/account', {}, 'bad');
    const after = await rows('select count(*)::int as n from users', []);
    expect(after[0].n).toBe(before[0].n);
  });
});

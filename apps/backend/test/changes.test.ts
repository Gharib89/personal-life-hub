import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
beforeAll(async () => {
  s = await createStack();
});
afterAll(async () => {
  await s.close();
});

async function newUser() {
  const sub = randomUUID();
  const token = await s.token(sub);
  await s.call('POST', '/v1/account', {}, token);
  return { sub, token };
}

function patch(
  u: { sub: string; token: string },
  data: unknown,
  baseVersion: unknown = 1,
  extra: object = {},
) {
  return s.call(
    'POST',
    '/v1/changes',
    {
      table: 'preferences',
      op: 'PATCH',
      id: u.sub,
      data,
      baseVersion,
      ...extra,
    },
    u.token,
  );
}

async function prefs(sub: string) {
  return (await s.pool.query('select * from preferences where id = $1', [sub]))
    .rows[0];
}

describe('POST /v1/changes applied', () => {
  it('applies a Preferences change, bumps the version and stamps the Clock time', async () => {
    const u = await newUser();
    s.clock.set(new Date('2026-12-05T10:00:00Z'));
    const res = await patch(u, {
      display_name: '  Karim  ',
      time_zone: 'Africa/Cairo',
      first_day_of_week: 6,
    });
    s.clock.set(new Date('2026-12-03T07:00:00Z'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: 'applied', version: 2 });
    const row = await prefs(u.sub);
    expect(row).toMatchObject({
      display_name: 'Karim',
      time_zone: 'Africa/Cairo',
      first_day_of_week: 6,
      version: 2,
    });
    expect(row.updated_at.toISOString()).toBe('2026-12-05T10:00:00.000Z');
  });

  it('applies each of the remaining Preferences fields', async () => {
    const u = await newUser();
    const res = await patch(u, {
      temperature_unit: 'fahrenheit',
      base_currency: 'EGP',
    });
    expect(res.status).toBe(200);
    expect(await prefs(u.sub)).toMatchObject({
      temperature_unit: 'fahrenheit',
      base_currency: 'EGP',
    });
  });

  it('applies the language and hijri display, the switch as the integer PowerSync uploads', async () => {
    const u = await newUser();
    const res = await patch(u, {
      language: 'ar',
      hijri_display: 1,
      hijri_adjustment: -2,
    });
    expect(res.status).toBe(200);
    expect(await prefs(u.sub)).toMatchObject({
      language: 'ar',
      hijri_display: true,
      hijri_adjustment: -2,
    });
    await patch(u, { hijri_display: 0 }, 2);
    expect(await prefs(u.sub)).toMatchObject({ hijri_display: false });
  });

  it('keeps bumping: a second change against the new version applies too', async () => {
    const u = await newUser();
    await patch(u, { display_name: 'A' }, 1);
    const second = await patch(u, { display_name: 'B' }, 2);
    expect(await second.json()).toEqual({ outcome: 'applied', version: 3 });
  });
});

describe('POST /v1/changes Sync Conflict', () => {
  it('answers 409 with the current version when the base is stale, and changes nothing', async () => {
    const u = await newUser();
    await patch(u, { display_name: 'first' }, 1);
    const res = await patch(u, { display_name: 'second' }, 1);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      outcome: 'sync_conflict',
      currentVersion: 2,
    });
    expect((await prefs(u.sub)).display_name).toBe('first');
  });

  it('answers 409 when the base is ahead of the stored version', async () => {
    const u = await newUser();
    const res = await patch(u, { display_name: 'x' }, 7);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      outcome: 'sync_conflict',
      currentVersion: 1,
    });
  });

  it('lets exactly one of two racing changes with the same base apply', async () => {
    const u = await newUser();
    const [a, b] = await Promise.all([
      patch(u, { display_name: 'a' }, 1),
      patch(u, { display_name: 'b' }, 1),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
  });
});

describe('POST /v1/changes re-sent', () => {
  it('answers a change re-sent with the same change id as applied, with its version, and applies it once', async () => {
    const u = await newUser();
    const first = await patch(u, { display_name: 'A' }, 1, {
      changeId: 'db-1:7',
    });
    const again = await patch(u, { display_name: 'A' }, 1, {
      changeId: 'db-1:7',
    });
    expect(await first.json()).toEqual({ outcome: 'applied', version: 2 });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ outcome: 'applied', version: 2 });
    expect((await prefs(u.sub)).version).toBe(2);
  });

  it('still answers the repeat with its own version after the row moved on', async () => {
    const u = await newUser();
    await patch(u, { display_name: 'A' }, 1, { changeId: 'db-1:1' });
    await patch(u, { display_name: 'B' }, 2, { changeId: 'db-1:2' });
    const again = await patch(u, { display_name: 'A' }, 1, {
      changeId: 'db-1:1',
    });
    expect(await again.json()).toEqual({ outcome: 'applied', version: 2 });
    expect(await prefs(u.sub)).toMatchObject({ display_name: 'B', version: 3 });
  });

  it('answers a new change id from a stale base as a Sync Conflict', async () => {
    const u = await newUser();
    await patch(u, { display_name: 'A' }, 1, { changeId: 'db-1:1' });
    const res = await patch(u, { display_name: 'B' }, 1, {
      changeId: 'db-2:1',
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      outcome: 'sync_conflict',
      currentVersion: 2,
    });
  });

  it("keeps each User's change ids apart", async () => {
    const ann = await newUser();
    const bob = await newUser();
    await patch(ann, { display_name: 'A' }, 1, { changeId: 'db-1:1' });
    const res = await patch(bob, { display_name: 'B' }, 1, {
      changeId: 'db-1:1',
    });
    expect(await res.json()).toEqual({ outcome: 'applied', version: 2 });
    expect((await prefs(bob.sub)).display_name).toBe('B');
  });

  it('answers a repeat without a change id as today: a Sync Conflict', async () => {
    const u = await newUser();
    await patch(u, { display_name: 'A' }, 1);
    const res = await patch(u, { display_name: 'A' }, 1);
    expect(res.status).toBe(409);
  });

  // ADR 0010 answers a re-send as applied. One that arrives while its original is still inside its
  // transaction gets that answer only because the row lock comes before the applied-change lookup: it waits
  // for the original, then finds it. Looked up first, it finds nothing and reads the new version as a
  // Sync Conflict.
  it('answers a re-send racing its original as applied, with the original version', async () => {
    const u = await newUser();
    // Hold the row lock, so the original and then the re-send queue on it in the order they were sent.
    const holder = await s.pool.connect();
    try {
      await holder.query('begin');
      await holder.query('select 1 from preferences where id = $1 for update', [
        u.sub,
      ]);
      const pid = (await holder.query('select pg_backend_pid() as pid')).rows[0]
        .pid as number;
      // The backends queued behind this one, directly or behind another waiter.
      const waiting = async () =>
        Number(
          (
            await s.pool.query(
              `with recursive w(pid) as (
                 select pid from pg_stat_activity where $1 = any(pg_blocking_pids(pid))
                 union
                 select a.pid from pg_stat_activity a join w on w.pid = any(pg_blocking_pids(a.pid)))
               select count(*) as n from w`,
              [pid],
            )
          ).rows[0].n,
        );

      const original = patch(u, { display_name: 'A' }, 1, {
        changeId: 'db-1:9',
      });
      await vi.waitFor(async () => expect(await waiting()).toBe(1), {
        timeout: 5_000,
      });
      const resend = patch(u, { display_name: 'A' }, 1, {
        changeId: 'db-1:9',
      });
      await vi.waitFor(async () => expect(await waiting()).toBe(2), {
        timeout: 5_000,
      });
      await holder.query('rollback');

      expect(await (await original).json()).toEqual({
        outcome: 'applied',
        version: 2,
      });
      const again = await resend;
      expect(again.status).toBe(200);
      expect(await again.json()).toEqual({ outcome: 'applied', version: 2 });
      expect((await prefs(u.sub)).version).toBe(2);
    } finally {
      await holder.query('rollback').catch(() => {});
      holder.release();
    }
  });
});

describe('POST /v1/changes rejected', () => {
  async function rejected(res: Response, reason: string) {
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ outcome: 'rejected', reason });
  }

  it.each([
    ['invalid_time_zone', { time_zone: 'Mars/Olympus' }],
    ['invalid_time_zone', { time_zone: '+01:00' }],
    ['invalid_time_zone', { time_zone: 42 }],
    ['invalid_first_day_of_week', { first_day_of_week: 7 }],
    ['invalid_first_day_of_week', { first_day_of_week: 1.5 }],
    ['invalid_first_day_of_week', { first_day_of_week: '1' }],
    ['invalid_temperature_unit', { temperature_unit: 'kelvin' }],
    ['invalid_base_currency', { base_currency: 'usd' }],
    ['invalid_base_currency', { base_currency: 'ZZZ' }],
    ['invalid_display_name', { display_name: 'x'.repeat(81) }],
    ['invalid_display_name', { display_name: 5 }],
    ['invalid_language', { language: 'fr' }],
    ['invalid_language', { language: 'AR' }],
    ['invalid_hijri_display', { hijri_display: 2 }],
    ['invalid_hijri_display', { hijri_display: 'yes' }],
    ['invalid_hijri_adjustment', { hijri_adjustment: 3 }],
    ['invalid_hijri_adjustment', { hijri_adjustment: -3 }],
    ['invalid_hijri_adjustment', { hijri_adjustment: 0.5 }],
    ['invalid_hijri_adjustment', { hijri_adjustment: '1' }],
    ['unknown_field', { favourite_colour: 'blue' }],
    ['unknown_field', { version: 99 }],
    ['unknown_field', { id: randomUUID() }],
    ['no_changes', {}],
  ])(
    'rejects with %s for %j and leaves the row alone',
    async (reason, data) => {
      const u = await newUser();
      await rejected(await patch(u, data), reason);
      expect(await prefs(u.sub)).toMatchObject({
        version: 1,
        display_name: '',
        time_zone: 'UTC',
      });
    },
  );

  it('accepts a display name of exactly 80 characters after trimming', async () => {
    const u = await newUser();
    const res = await patch(u, { display_name: ` ${'x'.repeat(80)} ` });
    expect(res.status).toBe(200);
  });

  it('rejects a change with no base version', async () => {
    const u = await newUser();
    await rejected(
      await patch(u, { display_name: 'x' }, null),
      'missing_base_version',
    );
    await rejected(
      await patch(u, { display_name: 'x' }, 'one'),
      'missing_base_version',
    );
  });

  it("rejects a change to another User's row and does not touch it", async () => {
    const mallory = await newUser();
    const victim = await newUser();
    const res = await s.call(
      'POST',
      '/v1/changes',
      {
        table: 'preferences',
        op: 'PATCH',
        id: victim.sub,
        data: { display_name: 'pwned' },
        baseVersion: 1,
      },
      mallory.token,
    );
    await rejected(res, 'not_your_row');
    expect((await prefs(victim.sub)).display_name).toBe('');
  });

  it('rejects a change for a User who has not been provisioned', async () => {
    const sub = randomUUID();
    const token = await s.token(sub);
    const res = await s.call(
      'POST',
      '/v1/changes',
      {
        table: 'preferences',
        op: 'PATCH',
        id: sub,
        data: { display_name: 'x' },
        baseVersion: 1,
      },
      token,
    );
    await rejected(res, 'not_found');
  });

  it.each([
    ['unsupported_table', { table: 'calendars', op: 'PATCH' }],
    ['unsupported_table', { table: 'users; drop table users', op: 'PATCH' }],
    ['unsupported_op', { table: 'preferences', op: 'DELETE' }],
    ['unsupported_op', { table: 'preferences', op: 'PUT' }],
  ])('rejects with %s for %j', async (reason, shape) => {
    const u = await newUser();
    const res = await s.call(
      'POST',
      '/v1/changes',
      { ...shape, id: u.sub, data: { display_name: 'x' }, baseVersion: 1 },
      u.token,
    );
    await rejected(res, reason);
  });

  it.each([[''], [42], ['x'.repeat(201)]])(
    'rejects a change id of %j as malformed and leaves the row alone',
    async (changeId) => {
      const u = await newUser();
      await rejected(
        await patch(u, { display_name: 'x' }, 1, { changeId }),
        'malformed_request',
      );
      expect((await prefs(u.sub)).version).toBe(1);
    },
  );

  it('rejects a body that is not a JSON object', async () => {
    const u = await newUser();
    const res = await s.app.request('/v1/changes', {
      method: 'POST',
      headers: { authorization: `Bearer ${u.token}` },
      body: '[not json',
    });
    await rejected(res, 'malformed_request');
  });

  it('answers 401 without a token and applies nothing', async () => {
    const u = await newUser();
    const res = await s.call('POST', '/v1/changes', {
      table: 'preferences',
      op: 'PATCH',
      id: u.sub,
      data: { display_name: 'x' },
      baseVersion: 1,
    });
    expect(res.status).toBe(401);
    expect((await prefs(u.sub)).version).toBe(1);
  });
});

describe('POST /v1/changes when the database is unreachable', () => {
  it('answers a 5xx, never a rejection, so the device retries', async () => {
    const u = await newUser();
    const deadPool = new pg.Pool({
      connectionString: 'postgresql://postgres:postgres@127.0.0.1:1/none',
    });
    deadPool.on('error', () => {});
    const app = createApp({
      clock: s.clock,
      pool: deadPool,
      verifier: async () => ({ sub: u.sub }),
      jobs: s.jobs,
      corsOrigins: [],
    });
    const res = await app.request('/v1/changes', {
      method: 'POST',
      headers: {
        authorization: 'Bearer anything',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        table: 'preferences',
        op: 'PATCH',
        id: u.sub,
        data: { display_name: 'x' },
        baseVersion: 1,
      }),
    });
    await deadPool.end();
    expect(res.status).toBeGreaterThanOrEqual(500);
    expect(res.status).toBeLessThan(600);
    expect(await res.json()).not.toHaveProperty('outcome');
  });

  it('answers a 5xx for account provisioning too', async () => {
    const deadPool = new pg.Pool({
      connectionString: 'postgresql://postgres:postgres@127.0.0.1:1/none',
    });
    deadPool.on('error', () => {});
    const app = createApp({
      clock: s.clock,
      pool: deadPool,
      verifier: async () => ({ sub: randomUUID() }),
      jobs: s.jobs,
      corsOrigins: [],
    });
    const res = await app.request('/v1/account', {
      method: 'POST',
      headers: { authorization: 'Bearer x' },
    });
    await deadPool.end();
    expect(res.status).toBe(500);
  });
});

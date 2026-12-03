import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
let ran: { kind: string; payload: unknown; at: string }[];

beforeAll(async () => {
  s = await createStack();
});
afterAll(async () => {
  await s.close();
});

async function setup(kind: string) {
  ran = [];
  await s.jobs.register(kind, async (payload) => {
    ran.push({ kind, payload, at: s.clock.now().toISOString() });
  });
}

const advance = (to: string) => s.call('POST', '/test/clock/advance', { to });

describe('the test control', () => {
  it('sets the Clock', async () => {
    const res = await s.call('POST', '/test/clock', {
      at: '2026-12-10T06:00:00Z',
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ now: '2026-12-10T06:00:00.000Z' });
    expect(s.clock.now().toISOString()).toBe('2026-12-10T06:00:00.000Z');
  });

  it('rejects a time that is not an instant', async () => {
    expect(
      (await s.call('POST', '/test/clock', { at: 'tomorrow-ish' })).status,
    ).toBe(400);
    expect((await advance('')).status).toBe(400);
  });

  it.each(['null', '[]', '"text"', '42'])(
    'answers 400, not 500, for the JSON body %s',
    async (raw) => {
      for (const path of ['/test/clock', '/test/clock/advance']) {
        const res = await s.app.request(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: raw,
        });
        expect(res.status).toBe(400);
      }
    },
  );

  it('is not mounted when the backend runs on the system Clock', async () => {
    const { createApp } = await import('../src/app.ts');
    const app = createApp({
      clock: s.clock,
      pool: s.pool,
      verifier: async () => ({ sub: 'x' }),
      jobs: s.jobs,
      corsOrigins: [],
    });
    expect(
      (await app.request('/test/clock', { method: 'POST', body: '{}' })).status,
    ).toBe(404);
    expect(
      (await app.request('/test/clock/advance', { method: 'POST', body: '{}' }))
        .status,
    ).toBe(404);
  });
});

describe('domain jobs on a fixed Clock', () => {
  it('runs a due job when the Clock advances to its due time, with its payload', async () => {
    await setup('probe-due');
    await s.call('POST', '/test/clock', { at: '2026-12-03T07:00:00Z' });
    await s.jobs.schedule('probe-due', new Date('2026-12-03T09:00:00Z'), {
      reminder: 'drink water',
    });

    expect(ran).toEqual([]);
    const res = await advance('2026-12-03T09:00:00Z');
    expect(await res.json()).toEqual({
      now: '2026-12-03T09:00:00.000Z',
      ran: 1,
    });
    expect(ran).toEqual([
      {
        kind: 'probe-due',
        payload: { reminder: 'drink water' },
        at: '2026-12-03T09:00:00.000Z',
      },
    ]);
  });

  it('leaves a not-yet-due job queued and runs it when its time comes', async () => {
    await setup('probe-later');
    await s.call('POST', '/test/clock', { at: '2026-12-03T07:00:00Z' });
    await s.jobs.schedule('probe-later', new Date('2026-12-03T09:00:00Z'), {
      n: 1,
    });
    await s.jobs.schedule('probe-later', new Date('2026-12-03T20:00:00Z'), {
      n: 2,
    });

    const first = await advance('2026-12-03T10:00:00Z');
    expect(await first.json()).toEqual({
      now: '2026-12-03T10:00:00.000Z',
      ran: 1,
    });
    expect(ran.map((r) => r.payload)).toEqual([{ n: 1 }]);
    expect(await s.jobs.pending('probe-later')).toBe(1);

    const second = await advance('2026-12-03T20:00:00Z');
    expect(await second.json()).toEqual({
      now: '2026-12-03T20:00:00.000Z',
      ran: 1,
    });
    expect(ran.map((r) => r.payload)).toEqual([{ n: 1 }, { n: 2 }]);
    expect(await s.jobs.pending('probe-later')).toBe(0);
  });

  it('runs a job once, not again on the next advance', async () => {
    await setup('probe-once');
    await s.call('POST', '/test/clock', { at: '2026-12-03T07:00:00Z' });
    await s.jobs.schedule('probe-once', new Date('2026-12-03T08:00:00Z'), {});
    await advance('2026-12-03T08:00:00Z');
    const again = await advance('2026-12-03T12:00:00Z');
    expect(((await again.json()) as { ran: number }).ran).toBe(0);
    expect(ran).toHaveLength(1);
  });

  it('runs a job already due when it was scheduled on the next advance', async () => {
    await setup('probe-past');
    await s.call('POST', '/test/clock', { at: '2026-12-03T07:00:00Z' });
    await s.jobs.schedule('probe-past', new Date('2026-12-03T06:00:00Z'), {});
    const res = await advance('2026-12-03T07:00:00Z');
    expect(((await res.json()) as { ran: number }).ran).toBe(1);
  });

  it('does not run a due job on its own: with a fixed Clock jobs run only through the control', async () => {
    await setup('probe-idle');
    await s.call('POST', '/test/clock', { at: '2026-12-03T07:00:00Z' });
    await s.jobs.schedule('probe-idle', new Date('2026-12-03T07:00:00Z'), {});
    await new Promise((r) => setTimeout(r, 300));
    expect(ran).toEqual([]);
    expect(await s.jobs.pending('probe-idle')).toBe(1);
  });

  // Keep last: a failed job may be retried by pg-boss on a later advance.
  it('does not strand the rest of the batch when a handler throws, and reports the failure', async () => {
    const done: unknown[] = [];
    let calls = 0;
    // The first job run throws, whichever it is: pg-boss does not promise a fetch order.
    await s.jobs.register('probe-throws', async (payload) => {
      if (++calls === 1) throw new Error('handler blew up');
      done.push(payload);
    });
    await s.call('POST', '/test/clock', { at: '2026-12-03T07:00:00Z' });
    await s.jobs.schedule('probe-throws', new Date('2026-12-03T07:00:00Z'), {
      n: 1,
    });
    await s.jobs.schedule('probe-throws', new Date('2026-12-03T07:00:00Z'), {
      n: 2,
    });

    const res = await advance('2026-12-03T08:00:00Z');
    expect(res.status).toBe(500);
    expect(done).toHaveLength(1);
  });
});

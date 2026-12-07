import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerAiLapse } from '../src/ai/lapse.ts';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
let u: { sub: string; token: string };

beforeAll(async () => {
  s = await createStack();
  u = { sub: randomUUID(), token: '' };
  u.token = await s.token(u.sub);
  await s.call('POST', '/v1/account', {}, u.token);
  const { rows } = await s.pool.query(
    'select version from preferences where id = $1',
    [u.sub],
  );
  await s.call(
    'POST',
    '/v1/changes',
    {
      table: 'preferences',
      op: 'PATCH',
      id: u.sub,
      data: { ai_enabled: 1 },
      baseVersion: rows[0].version,
    },
    u.token,
  );
});
afterAll(async () => {
  await s.close();
});

async function logAt(at: string): Promise<string> {
  s.clock.set(new Date(at));
  s.ai.answer('composeBriefing', { outcome: 'ok', value: { statements: [] } });
  const r = await s.assistant.composeBriefing(u.sub, {
    language: 'en',
    facts: [],
  });
  return (r as { interactionId: string }).interactionId;
}

async function ids(): Promise<string[]> {
  const res = await s.call('GET', '/v1/ai-interactions', undefined, u.token);
  return (
    (await res.json()) as { interactions: { id: string }[] }
  ).interactions.map((i) => i.id);
}

const advance = (to: string) => s.call('POST', '/test/clock/advance', { to });

describe('the AI Interaction lapse', () => {
  it('removes AI Interactions older than 90 days by the Clock, once a day', async () => {
    await logAt('2026-09-01T10:00:00Z');
    const newer = await logAt('2026-10-01T10:00:00Z');
    s.clock.set(new Date('2026-12-01T00:00:00Z'));
    await registerAiLapse(s.jobs, s.pool, s.clock);

    // 2026-12-01 00:00 is 90 days 14 hours after 2026-09-01 10:00: the first run removes it.
    await advance('2026-12-01T00:00:00Z');
    expect(await ids()).toEqual([newer]);

    // 2026-12-29 00:00 is 88 days 14 hours after 2026-10-01 10:00: kept.
    await advance('2026-12-29T00:00:00Z');
    expect(await ids()).toEqual([newer]);

    // 2026-12-30 00:00 is the next day's run, 89 days 14 hours after: still kept.
    await advance('2026-12-30T00:00:00Z');
    expect(await ids()).toEqual([newer]);

    // 2026-12-31 00:00 is 90 days 14 hours after: removed.
    await advance('2026-12-31T00:00:00Z');
    expect(await ids()).toEqual([]);
  });

  it('keeps one daily job when it is registered again, as on a restart', async () => {
    await registerAiLapse(s.jobs, s.pool, s.clock);
    await registerAiLapse(s.jobs, s.pool, s.clock);
    expect(await s.jobs.pending('ai-interactions-lapse')).toBe(1);
  });

  it('folds a second daily chain back into one, as after a restart killed a run mid-way', async () => {
    // The killed run is retried while startup has already queued a fresh one: two chains.
    const now = s.clock.now();
    await s.jobs.schedule('ai-interactions-lapse', now, {
      dueAt: now.toISOString(),
    });
    expect(await s.jobs.pending('ai-interactions-lapse')).toBe(2);

    await advance(new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString());

    expect(await s.jobs.pending('ai-interactions-lapse')).toBe(1);
  });
});

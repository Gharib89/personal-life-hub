import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { registerRatesFetch } from '../src/rates/fetch.ts';
import type { RatesOutcome, RatesSource } from '../src/rates/rates.ts';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

// Answers each fetch from a script, in order; an exhausted script is unavailable.
class ScriptedRates implements RatesSource {
  script: RatesOutcome[] = [];
  calls = 0;
  async latest(): Promise<RatesOutcome> {
    this.calls++;
    return (
      this.script.shift() ?? {
        outcome: 'unavailable',
        reason: 'nothing scripted',
      }
    );
  }
}

const table = (egp: number): RatesOutcome => ({
  outcome: 'ok',
  value: { base: 'USD', rates: { USD: 1, EGP: egp, EUR: 0.9 } },
});

let s: Stack;
const source = new ScriptedRates();

beforeAll(async () => {
  s = await createStack();
  s.clock.set(new Date('2026-12-01T00:00:00Z'));
  await registerRatesFetch(s.jobs, s.pool, s.clock, source);
});
afterAll(async () => {
  await s.close();
});
beforeEach(() => {
  source.script = [];
});

const advance = (to: string) => s.call('POST', '/test/clock/advance', { to });

async function snapshots() {
  const { rows } = await s.pool.query(
    `select to_char(day, 'YYYY-MM-DD') as day, base, rates, retrieved_at, stale_after
       from rate_snapshots order by day`,
  );
  return rows as {
    day: string;
    base: string;
    rates: Record<string, number>;
    retrieved_at: Date;
    stale_after: Date;
  }[];
}

describe('the daily rates fetch', () => {
  it('BR-13 stores the day snapshot with its retrieval time, stale 26 hours after it', async () => {
    source.script = [table(49.5)];
    await advance('2026-12-01T00:00:00Z');

    const [snap] = await snapshots();
    expect(snap).toMatchObject({
      day: '2026-12-01',
      base: 'USD',
      rates: { USD: 1, EGP: 49.5, EUR: 0.9 },
    });
    expect(snap!.retrieved_at.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(snap!.stale_after.toISOString()).toBe('2026-12-02T02:00:00.000Z');
  });

  it('BR-14 keeps the last snapshot when a fetch fails, and tries again an hour later', async () => {
    source.script = [{ outcome: 'unavailable', reason: 'HTTP 503' }];
    await advance('2026-12-02T00:00:00Z');
    expect((await snapshots()).map((r) => r.day)).toEqual(['2026-12-01']);

    source.script = [table(49.7)];
    await advance('2026-12-02T01:00:00Z');
    const rows = await snapshots();
    expect(rows.map((r) => [r.day, r.rates.EGP])).toEqual([
      ['2026-12-01', 49.5],
      ['2026-12-02', 49.7],
    ]);
    expect(rows[1]!.retrieved_at.toISOString()).toBe(
      '2026-12-02T01:00:00.000Z',
    );
  });

  it('fetches once a day after a success, keeping one queued run', async () => {
    const before = source.calls;
    source.script = [table(49.8)];
    await advance('2026-12-02T12:00:00Z');
    expect(source.calls).toBe(before);

    await advance('2026-12-03T01:00:00Z');
    expect(source.calls).toBe(before + 1);
    expect((await snapshots()).at(-1)?.day).toBe('2026-12-03');
    expect(await s.jobs.pending('rates-fetch')).toBe(1);
  });

  it('keeps one daily run when it is registered again, as on a restart', async () => {
    await registerRatesFetch(s.jobs, s.pool, s.clock, source);
    expect(await s.jobs.pending('rates-fetch')).toBe(1);
  });
});

describe('rates and the AI', () => {
  // The AI requests carry only what each feature passes in (src/ai/ai.ts), so the guard is that
  // nothing on the AI side can reach a rate: no AI source reads the snapshots or the rates code.
  it('BR-16 no AI source reads rate snapshots or the rates module, so rates never enter an AI call', () => {
    const aiDir = fileURLToPath(new URL('../src/ai', import.meta.url));
    const sources = readdirSync(aiDir, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .map((f) => [f, readFileSync(join(aiDir, f), 'utf8')] as const);
    expect(sources.length).toBeGreaterThan(0);
    const reaching = sources
      .filter(([, text]) => /rate_snapshots|['"][./]*\/?rates\//.test(text))
      .map(([f]) => f);
    expect(reaching).toEqual([]);
  });
});

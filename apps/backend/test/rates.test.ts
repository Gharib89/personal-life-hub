import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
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

  it('fetches once a day after a success, back on the daily time after a retry, keeping one queued run', async () => {
    const before = source.calls;
    source.script = [table(49.8)];
    await advance('2026-12-02T12:00:00Z');
    expect(source.calls).toBe(before);

    // The retry above ran at 01:00, yet the daily run stays at midnight, the time it first ran.
    await advance('2026-12-03T00:00:00Z');
    expect(source.calls).toBe(before + 1);
    expect((await snapshots()).at(-1)?.day).toBe('2026-12-03');
    expect(await s.jobs.pending('rates-fetch')).toBe(1);
  });

  it('keeps one daily run when it is registered again, as on a restart', async () => {
    await registerRatesFetch(s.jobs, s.pool, s.clock, source);
    expect(await s.jobs.pending('rates-fetch')).toBe(1);
  });

  // The rates stream's own query, run against Postgres: PowerSync cannot filter on the time (no now()),
  // so the daily run keeps in_sync_window and the stream syncs the rows it marks.
  it('syncs only the snapshots of the last 7 UTC days, so an 8-day-old snapshot leaves every device', async () => {
    const synced = async () =>
      (
        await s.pool.query<{ day: string }>(
          `select to_char(day, 'YYYY-MM-DD') as day from (${ratesStreamQuery()}) q order by day`,
        )
      ).rows.map((r) => r.day);

    source.script = [table(49.9)];
    await advance('2026-12-04T00:00:00Z');
    expect(await synced()).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);

    // On 9 December the window is 3-9 December: 1 and 2 December drop out, even on a failed run, which stores no
    // 9 December snapshot.
    source.script = [
      ...['05', '06', '07', '08'].map(() => table(50)),
      { outcome: 'unavailable', reason: 'HTTP 503' },
    ];
    for (const day of ['05', '06', '07', '08', '09'])
      await advance(`2026-12-${day}T00:00:00Z`);
    expect((await snapshots()).map((r) => r.day)).toContain('2026-12-01');
    expect(await synced()).toEqual([
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ]);
  });
});

// The `rates` stream's query in the PowerSync sync config, which is plain SQL Postgres can run too.
function ratesStreamQuery(): string {
  const config = readFileSync(
    fileURLToPath(
      new URL('../../../powersync/sync-config.yaml', import.meta.url),
    ),
    'utf8',
  );
  const query = /\n {2}rates:\n(?: {4}.*\n)*? {4}query: (.+)\n/.exec(
    config,
  )?.[1];
  if (!query) throw new Error('no rates stream query in sync-config.yaml');
  return query;
}

// A relative module path a source imports or re-exports, statically or with import().
const RELATIVE_IMPORT =
  /(?:\bfrom|\bimport)\s*\(?\s*[`'"](\.{1,2}\/[^`'"\n]+)[`'"]/g;
const relativeImports = (text: string) =>
  [...text.matchAll(RELATIVE_IMPORT)].map((m) => m[1]!);

// Every backend source the AI side reaches, its own files and each one they import, transitively.
function reachedFromAi(): string[] {
  const aiDir = fileURLToPath(new URL('../src/ai/', import.meta.url));
  const queue = readdirSync(aiDir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.ts'))
    .map((f) => resolve(aiDir, f));
  const seen = new Set<string>();
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of relativeImports(readFileSync(file, 'utf8')))
      queue.push(resolve(dirname(file), spec));
  }
  return [...seen];
}

describe('rates and the AI', () => {
  it('finds a relative import in each form a source can write one, and no other text', () => {
    expect(
      relativeImports(
        [
          "import { a } from '../rates/fetch.ts';",
          'import type { B } from "./b.ts";',
          "export * from '../c.ts';",
          'const d = await import(`../rates/d.ts`);',
          "import 'pg';",
          "const rates = 'rates/';",
        ].join('\n'),
      ),
    ).toEqual(['../rates/fetch.ts', './b.ts', '../c.ts', '../rates/d.ts']);
  });

  // The AI requests carry only what each feature passes in (src/ai/ai.ts), so the guard is that
  // nothing the AI side reaches, directly or through another module, reads a rate.
  it('BR-16 nothing the AI side reaches reads rate snapshots or the rates module, so rates never enter an AI call', () => {
    const ratesDir = fileURLToPath(new URL('../src/rates/', import.meta.url));
    const reached = reachedFromAi();
    expect(reached.some((f) => f.endsWith('assistant.ts'))).toBe(true);
    expect(
      reached.filter(
        (f) =>
          resolve(f).startsWith(resolve(ratesDir)) ||
          /rate_snapshots/i.test(readFileSync(f, 'utf8')),
      ),
    ).toEqual([]);
  });
});

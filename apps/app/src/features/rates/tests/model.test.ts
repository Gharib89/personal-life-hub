import { describe, expect, it } from 'vitest';
import {
  convert,
  history,
  parseAmount,
  parseSnapshots,
  watchlistOf,
  watchlistView,
} from '../model';
import type { RateSnapshotRecord } from '../model';

const row = (
  day: string,
  rates: Record<string, number>,
  retrieved: string,
  staleAfter: string,
): RateSnapshotRecord => ({
  id: `r-${day}`,
  day,
  base: 'USD',
  rates: JSON.stringify(rates),
  retrieved_at: retrieved,
  stale_after: staleAfter,
});

// As PowerSync writes them: newest last here, and a space between date and time.
const ROWS = [
  row(
    '2026-12-05',
    { USD: 1, EGP: 49, EUR: 0.9, GBP: 0.8 },
    '2026-12-05 00:00:00.000Z',
    '2026-12-06 02:00:00.000Z',
  ),
  row(
    '2026-12-06',
    { USD: 1, EGP: 50, EUR: 0.8, GBP: 0.8 },
    '2026-12-06 00:00:00.000Z',
    '2026-12-07 02:00:00.000Z',
  ),
];

describe('parseSnapshots', () => {
  it('orders the snapshots newest first and drops an unreadable one', () => {
    const snaps = parseSnapshots([
      ...ROWS,
      { ...ROWS[0]!, id: 'bad', day: '2026-12-07', rates: 'not json' },
    ]);
    expect(snaps.map((s) => s.day)).toEqual(['2026-12-06', '2026-12-05']);
    expect(snaps[0]!.retrievedAt.toISOString()).toBe(
      '2026-12-06T00:00:00.000Z',
    );
  });
});

describe('watchlistOf', () => {
  it("reads the Module settings' Watchlist, defaulting to USD, EUR and GBP", () => {
    expect(watchlistOf('{"watchlist":["SAR","EUR","SAR","bad"]}')).toEqual([
      'SAR',
      'EUR',
    ]);
    expect(watchlistOf('{}')).toEqual(['USD', 'EUR', 'GBP']);
    expect(watchlistOf(null)).toEqual(['USD', 'EUR', 'GBP']);
  });
});

describe('watchlistView', () => {
  const snaps = parseSnapshots(ROWS);

  it('shows each pair as one unit in the base currency, with the previous close and the retrieval time', () => {
    const view = watchlistView(
      snaps,
      'EGP',
      ['USD', 'EUR', 'EGP', 'JPY'],
      new Date('2026-12-06T12:00:00Z'),
    );
    expect(view).toEqual({
      retrievedAt: new Date('2026-12-06T00:00:00Z'),
      stale: false,
      rows: [
        { code: 'USD', value: 50, previousClose: 49 },
        { code: 'EUR', value: 62.5, previousClose: 49 / 0.9 },
        { code: 'JPY', value: null, previousClose: null },
      ],
    });
  });

  it('BR-13 marks the rates stale from their stale time on, 26 hours after retrieval', () => {
    const at = (iso: string) =>
      watchlistView(snaps, 'EGP', ['USD'], new Date(iso))?.stale;
    expect(at('2026-12-07T01:59:59Z')).toBe(false);
    expect(at('2026-12-07T02:00:00Z')).toBe(true);
  });

  it('BR-14 keeps showing the last values once they are stale', () => {
    const view = watchlistView(
      snaps,
      'EGP',
      ['USD'],
      new Date('2026-12-20T00:00:00Z'),
    );
    expect(view?.stale).toBe(true);
    expect(view?.rows).toEqual([{ code: 'USD', value: 50, previousClose: 49 }]);
  });

  it('shows no previous close when the day before is missing, never an older value', () => {
    const gap = parseSnapshots([
      ROWS[0]!,
      row(
        '2026-12-07',
        { USD: 1, EGP: 51 },
        '2026-12-07 00:00:00.000Z',
        '2026-12-08 02:00:00.000Z',
      ),
    ]);
    expect(
      watchlistView(gap, 'EGP', ['USD'], new Date('2026-12-07T12:00:00Z'))
        ?.rows,
    ).toEqual([{ code: 'USD', value: 51, previousClose: null }]);
  });

  it('is null when no snapshot has ever arrived', () => {
    expect(watchlistView([], 'EGP', ['USD'], new Date())).toBeNull();
  });
});

describe('convert', () => {
  it('converts an amount between any two currencies of the latest snapshot', () => {
    const snaps = parseSnapshots(ROWS);
    expect(convert(snaps, 100, 'USD', 'EGP')).toBe(5000);
    expect(convert(snaps, 100, 'EGP', 'EUR')).toBeCloseTo(1.6);
    expect(convert(snaps, 100, 'XXX', 'EGP')).toBeNull();
    expect(convert([], 100, 'USD', 'EGP')).toBeNull();
  });
});

describe('parseAmount', () => {
  it('reads an amount typed with Latin or Arabic-Indic digits and either decimal mark, and nothing else', () => {
    expect(parseAmount('100')).toBe(100);
    expect(parseAmount(' 2.5 ')).toBe(2.5);
    expect(parseAmount('2,5')).toBe(2.5);
    expect(parseAmount('١٠٠')).toBe(100);
    expect(parseAmount('٢٫٥')).toBe(2.5);
    expect(parseAmount('1,000')).toBe(1000);
    expect(parseAmount('1,234,567.5')).toBe(1234567.5);
    expect(parseAmount('١٬٠٠٠')).toBe(1000);
    expect(parseAmount('١٬٠٠٠٫٥')).toBe(1000.5);
    expect(parseAmount('0,500')).toBe(0.5);
    for (const text of ['', '  ', 'abc', '1e3', '-5', '1.2.3', '1٬5'])
      expect(parseAmount(text)).toBeNull();
  });
});

describe('history', () => {
  it('lists one unit of a currency in the base currency for each stored day, newest first', () => {
    expect(history(parseSnapshots(ROWS), 'EUR', 'EGP')).toEqual([
      { day: '2026-12-06', value: 62.5 },
      { day: '2026-12-05', value: 49 / 0.9 },
    ]);
  });
});

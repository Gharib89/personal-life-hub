import type { RateSnapshotRecord } from '../../core/sync';

export type { RateSnapshotRecord };

/** One day's rates: units of each currency one unit of the snapshot's base buys. */
export type Snapshot = {
  day: string;
  rates: Record<string, number>;
  retrievedAt: Date;
  /** The backend sets it 26 hours after retrieval (BR-13); the app only compares it with now. */
  staleAfter: Date;
};

// PowerSync writes an instant as `YYYY-MM-DD hh:mm:ss.sssZ`; not every engine parses the space.
const instant = (text: string | null) =>
  new Date((text ?? '').replace(' ', 'T'));

/** The synced snapshots, newest first; one whose rates or times cannot be read is left out. */
export function parseSnapshots(rows: RateSnapshotRecord[]): Snapshot[] {
  const snaps: Snapshot[] = [];
  for (const row of rows) {
    try {
      const rates: unknown = JSON.parse(row.rates ?? '');
      const retrievedAt = instant(row.retrieved_at);
      const staleAfter = instant(row.stale_after);
      if (
        typeof rates !== 'object' ||
        rates === null ||
        !row.day ||
        Number.isNaN(retrievedAt.getTime()) ||
        Number.isNaN(staleAfter.getTime())
      )
        continue;
      snaps.push({
        day: row.day,
        rates: rates as Record<string, number>,
        retrievedAt,
        staleAfter,
      });
    } catch {
      continue;
    }
  }
  return snaps.sort((a, b) => b.day.localeCompare(a.day));
}

export const DEFAULT_WATCHLIST: readonly string[] = ['USD', 'EUR', 'GBP'];

/** The Watchlist in the Rates Module's settings, each currency once, or the default when there is none. */
export function watchlistOf(settings: string | null): string[] {
  try {
    const list: unknown = JSON.parse(settings ?? '{}')?.watchlist;
    if (Array.isArray(list))
      return [
        ...new Set(
          list.filter(
            (c): c is string => typeof c === 'string' && /^[A-Z]{3}$/.test(c),
          ),
        ),
      ];
  } catch {
    // Unreadable settings read as none.
  }
  return [...DEFAULT_WATCHLIST];
}

/** How many units of `to` one unit of `from` buys on `snap`'s day, or null when either is missing. */
function rate(snap: Snapshot, from: string, to: string): number | null {
  const f = snap.rates[from];
  const t = snap.rates[to];
  return typeof f === 'number' && typeof t === 'number' && f > 0 ? t / f : null;
}

export type WatchRow = {
  code: string;
  /** One unit of `code` in the base currency; null when the snapshot does not list it. */
  value: number | null;
  /** The same on the day before, or null. */
  previousClose: number | null;
};

/**
 * The Watchlist in `base`, from the newest snapshot, with its retrieval time and whether it is stale
 * at `now`; null when no snapshot has ever arrived. The base currency itself is left out.
 */
export function watchlistView(
  snaps: Snapshot[],
  base: string,
  watchlist: string[],
  now: Date,
): { retrievedAt: Date; stale: boolean; rows: WatchRow[] } | null {
  const [latest, second] = snaps;
  if (!latest) return null;
  // A day the fetch missed would otherwise show an older close under the day before's name.
  const dayBefore = new Date(`${latest.day}T00:00:00Z`);
  dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
  const previous =
    second?.day === dayBefore.toISOString().slice(0, 10) ? second : undefined;
  return {
    retrievedAt: latest.retrievedAt,
    stale: now.getTime() >= latest.staleAfter.getTime(),
    rows: watchlist
      .filter((code) => code !== base)
      .map((code) => ({
        code,
        value: rate(latest, code, base),
        previousClose: previous ? rate(previous, code, base) : null,
      })),
  };
}

/** `amount` of `from` in `to` on the newest snapshot, or null when it lists neither or none has arrived. */
export function convert(
  snaps: Snapshot[],
  amount: number,
  from: string,
  to: string,
): number | null {
  const r = snaps[0] ? rate(snaps[0], from, to) : null;
  return r === null ? null : amount * r;
}

/**
 * The amount the converter's field holds: a non-negative number in Latin or Arabic-Indic digits, with `.`,
 * `,` or `٫` as its decimal mark; null for an empty field or anything else. Commas that split a whole part
 * not starting with 0 into groups of three are thousands separators, so `1,000` is a thousand, not one;
 * `٬` is only ever a thousands separator.
 */
export function parseAmount(text: string): number | null {
  const latin = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/, '.');
  const plain = /^[1-9]\d{0,2}([,٬]\d{3})+(\.\d+)?$/.test(latin)
    ? latin.replace(/[,٬]/g, '')
    : latin.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null;
}

/** One unit of `code` in `base` on each stored day that lists both, newest first. */
export function history(
  snaps: Snapshot[],
  code: string,
  base: string,
): { day: string; value: number }[] {
  return snaps.flatMap((s) => {
    const value = rate(s, code, base);
    return value === null ? [] : [{ day: s.day, value }];
  });
}

/** The currencies the newest snapshot lists, A to Z: what the converter and the Watchlist can offer. */
export const currencies = (snaps: Snapshot[]): string[] =>
  snaps[0] ? Object.keys(snaps[0].rates).sort() : [];

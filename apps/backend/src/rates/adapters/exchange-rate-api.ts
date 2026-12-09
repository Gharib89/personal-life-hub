import type { RatesOutcome, RatesSource } from '../rates.ts';

/** The one call this adapter makes; `fetch` in production, a stand-in in tests. */
export type Fetcher = (url: string) => Promise<Response>;

// ExchangeRate-API's open access endpoint: no key, updated once a day, USD-based.
const ENDPOINT = 'https://open.er-api.com/v6/latest/USD';

const isRateTable = (v: unknown): v is Record<string, number> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.keys(v).length > 0 &&
  Object.entries(v).every(
    ([code, rate]) =>
      /^[A-Z]{3}$/.test(code) && typeof rate === 'number' && rate > 0,
  );

/** A RatesSource reading ExchangeRate-API's free endpoint; any failure is `unavailable`. */
export function createExchangeRateApi(
  fetcher: Fetcher = (url) => fetch(url),
): RatesSource {
  return {
    async latest(): Promise<RatesOutcome> {
      try {
        const res = await fetcher(ENDPOINT);
        if (!res.ok)
          return { outcome: 'unavailable', reason: `HTTP ${res.status}` };
        const body = (await res.json().catch(() => null)) as {
          result?: unknown;
          'error-type'?: unknown;
          base_code?: unknown;
          rates?: unknown;
        } | null;
        if (body?.result === 'error')
          return {
            outcome: 'unavailable',
            reason: `error result: ${String(body['error-type'])}`,
          };
        if (
          body?.result !== 'success' ||
          body.base_code !== 'USD' ||
          !isRateTable(body.rates)
        )
          return { outcome: 'unavailable', reason: 'malformed rate table' };
        return { outcome: 'ok', value: { base: 'USD', rates: body.rates } };
      } catch (err) {
        return {
          outcome: 'unavailable',
          reason: err instanceof Error ? err.message : String(err),
        };
      }
    },
  };
}

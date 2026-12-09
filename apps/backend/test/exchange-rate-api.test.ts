import { describe, expect, it } from 'vitest';
import { createExchangeRateApi } from '../src/rates/adapters/exchange-rate-api.ts';

// A stand-in for fetch answering one response, recording the URL asked for.
function answering(response: () => Response) {
  const asked: string[] = [];
  const fetcher = async (url: string) => {
    asked.push(url);
    return response();
  };
  return { asked, source: createExchangeRateApi(fetcher) };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('the ExchangeRate-API source', () => {
  it("reads the free endpoint's USD table", async () => {
    const { asked, source } = answering(() =>
      json({
        result: 'success',
        time_last_update_unix: 1796774552,
        base_code: 'USD',
        rates: { USD: 1, EGP: 49.5, EUR: 0.9 },
      }),
    );
    expect(await source.latest()).toEqual({
      outcome: 'ok',
      value: { base: 'USD', rates: { USD: 1, EGP: 49.5, EUR: 0.9 } },
    });
    expect(asked).toEqual(['https://open.er-api.com/v6/latest/USD']);
  });

  it('is unavailable on an HTTP failure, an error result or a malformed table, never throwing', async () => {
    const cases: [string, () => Response | never][] = [
      ['HTTP 503', () => new Response('down', { status: 503 })],
      [
        'error result: unsupported-code',
        () => json({ result: 'error', 'error-type': 'unsupported-code' }),
      ],
      [
        'malformed rate table',
        () =>
          json({ result: 'success', base_code: 'USD', rates: { EGP: 'x' } }),
      ],
      ['malformed rate table', () => json({ result: 'success', rates: {} })],
      [
        'malformed rate table',
        () =>
          json({ result: 'success', base_code: 'EUR', rates: { USD: 1.1 } }),
      ],
      [
        'malformed rate table',
        () => json({ result: 'success', base_code: 'USD', rates: [1, 2] }),
      ],
      [
        'malformed rate table',
        () => json({ result: 'success', base_code: 'USD', rates: { egp: 49 } }),
      ],
      [
        'malformed rate table',
        () => json({ result: 'success', base_code: 'USD', rates: { EGP: 0 } }),
      ],
      [
        'malformed rate table',
        () => json({ result: 'success', base_code: 'USD', rates: { EGP: -1 } }),
      ],
      ['malformed rate table', () => new Response('<html>', { status: 200 })],
      [
        'network down',
        () => {
          throw new Error('network down');
        },
      ],
    ];
    for (const [reason, response] of cases)
      expect(await answering(response).source.latest()).toEqual({
        outcome: 'unavailable',
        reason,
      });
  });
});

/** One day's rates: how many units of each currency one unit of `base` buys. */
export type RateTable = { base: string; rates: Record<string, number> };

/** A fetch never throws: a source that cannot answer is `unavailable`, with why. */
export type RatesOutcome =
  | { outcome: 'ok'; value: RateTable }
  | { outcome: 'unavailable'; reason: string };

/** Where the day's rates come from: ExchangeRate-API's free endpoint, or a test's script. */
export interface RatesSource {
  latest(): Promise<RatesOutcome>;
}

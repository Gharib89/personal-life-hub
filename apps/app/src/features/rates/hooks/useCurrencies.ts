import { useI18n } from '../../../core/i18n';
import { useSyncedQuery } from '../../../core/sync';
import * as repo from '../data/ratesRepository';
import { currencies, parseSnapshots } from '../model';
import type { RateSnapshotRecord } from '../model';

/** The currencies the newest stored rate snapshot lists, A to Z: the ones a rate converts into or from. */
export function useCurrencies(): string[] {
  return currencies(
    parseSnapshots(useSyncedQuery<RateSnapshotRecord>(repo.snapshotsQuery)),
  );
}

/**
 * Turns a currency code into a Select option named as DESIGN's Base currency reads, "US dollar (USD)", so a
 * search finds it by name or code; `short`, the code, is what a closed narrow field shows.
 */
export function useCurrencyOption() {
  const { t, format } = useI18n();
  return (code: string) => {
    const name = format.currency(code);
    return {
      value: code,
      label: name === code ? code : t('rates.currencyOption', { name, code }),
      short: code,
    };
  };
}

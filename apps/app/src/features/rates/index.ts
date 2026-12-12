import type { ModuleSize } from '../../core/ui';

export { RatesModule } from './RatesModule';
export { useCurrencies, useCurrencyOption } from './hooks/useCurrencies';

/**
 * The Rates Module's sizes in grid units (ADR 0015): its Watchlist, converter and history show one at a time
 * behind tabs, so the default size fits each view whole without scrolling.
 */
export const RATES_SIZES: { minSize: ModuleSize; defaultSize: ModuleSize } = {
  minSize: { span: 1, rows: 4 },
  defaultSize: { span: 2, rows: 5 },
};

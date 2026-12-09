import type { ModuleSize } from '../../core/ui';

export { RatesModule } from './RatesModule';

/**
 * The Rates Module's sizes in grid units (ADR 0015): its Watchlist, converter and history stack in one
 * column, so it needs height more than width.
 */
export const RATES_SIZES: { minSize: ModuleSize; defaultSize: ModuleSize } = {
  minSize: { span: 1, rows: 4 },
  defaultSize: { span: 2, rows: 6 },
};

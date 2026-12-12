import type { ModuleSize } from '../../core/ui';

/**
 * The Prayer Times Module's sizes in grid units (ADR 0015): its head, one row of five times and the basis line fit
 * two rows, the size the Approved page draws it at.
 */
export const PRAYER_SIZES: { minSize: ModuleSize; defaultSize: ModuleSize } = {
  minSize: { span: 1, rows: 2 },
  defaultSize: { span: 2, rows: 2 },
};

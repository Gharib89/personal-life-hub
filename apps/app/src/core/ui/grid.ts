import { useWindowDimensions } from 'react-native';
import { grid } from './tokens';

/** A Module's size on a Layout: columns wide and 80 px rows tall (ADR 0015). */
export type ModuleSize = { span: number; rows: number };

/** ADR 0015: 4 columns at >= 1024 px, 2 at 768-1023 px, 1 below. Columns follow the window, not the container. */
export function gridColumns(windowWidth: number): number {
  if (windowWidth >= grid.breakpoints.four) return 4;
  if (windowWidth >= grid.breakpoints.two) return 2;
  return 1;
}

export function useGridColumns(): number {
  return gridColumns(useWindowDimensions().width);
}

/** One column's width on a grid `width` px wide with `columns` columns, the gaps between them taken out. */
export const columnWidth = (width: number, columns: number) =>
  (width - grid.gap * (columns - 1)) / columns;

/**
 * The width and height of a Module frame `span` columns wide and `rows` rows tall, on a grid `width` px wide
 * with `columns` columns. A span clamps to the columns available and rows to 1-8, so a Layout saved on a wide
 * screen still fits a narrow one.
 */
export function moduleFrameSize(
  { span, rows }: ModuleSize,
  { columns, width }: { columns: number; width: number },
): { width: number; height: number } {
  const cols = Math.max(1, Math.min(span, columns));
  const tall = Math.max(1, Math.min(rows, grid.maxRows));
  const column = columnWidth(width, columns);
  return {
    width: cols * column + (cols - 1) * grid.gap,
    height: tall * grid.rowHeight + (tall - 1) * grid.gap,
  };
}

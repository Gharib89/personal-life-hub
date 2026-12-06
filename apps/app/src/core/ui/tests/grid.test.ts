import { describe, expect, it } from 'vitest';
import { gridColumns, moduleFrameSize } from '../grid';

describe('gridColumns (ADR 0015)', () => {
  it.each([
    [1440, 4],
    [1024, 4],
    [1023, 2],
    [768, 2],
    [767, 1],
    [390, 1],
  ])('a %i px window has %i columns', (width, columns) => {
    expect(gridColumns(width)).toBe(columns);
  });
});

describe('moduleFrameSize', () => {
  it('spans columns and 80 px rows, counting the gutters between them', () => {
    // 4 columns in 1000 px with 20 px gutters: each column is (1000 - 3 × 20) / 4 = 235.
    expect(
      moduleFrameSize({ span: 2, rows: 3 }, { columns: 4, width: 1000 }),
    ).toEqual({
      width: 2 * 235 + 20,
      height: 3 * 80 + 2 * 20,
    });
  });

  it('clamps a span to the columns available', () => {
    expect(
      moduleFrameSize({ span: 4, rows: 2 }, { columns: 2, width: 700 }).width,
    ).toBe(700);
    expect(
      moduleFrameSize({ span: 3, rows: 2 }, { columns: 1, width: 360 }).width,
    ).toBe(360);
  });

  it('clamps rows to between 1 and 8', () => {
    const grid = { columns: 1, width: 360 };
    expect(moduleFrameSize({ span: 1, rows: 12 }, grid).height).toBe(
      8 * 80 + 7 * 20,
    );
    expect(moduleFrameSize({ span: 1, rows: 0 }, grid).height).toBe(80);
  });
});

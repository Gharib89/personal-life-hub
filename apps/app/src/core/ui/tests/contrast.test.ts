import { describe, expect, it } from 'vitest';
import { palettes } from '../tokens';
import type { Palette } from '../tokens';

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// DESIGN.md's contrast list: every text colour on every background, each "on" colour on its fill, and the
// colours an inverse card writes in.
const TEXT: (keyof Palette)[] = [
  'text',
  'textMuted',
  'accent',
  'signal',
  'danger',
  'success',
  'warn',
];
const BACKGROUNDS: (keyof Palette)[] = ['bg', 'surface', 'surfaceAlt'];
const PAIRS: [keyof Palette, keyof Palette][] = [
  ...TEXT.flatMap((fg) =>
    BACKGROUNDS.map((bg): [keyof Palette, keyof Palette] => [fg, bg]),
  ),
  ['onAccent', 'accent'],
  ['onAccentSoft', 'accentSoft'],
  // The active top-bar link.
  ['accent', 'accentSoft'],
  ['surface', 'danger'],
  ['onHighlight', 'highlight'],
  ['onInverse', 'inverse'],
  ['highlight', 'inverse'],
  // A Toast's icon.
  ['onInverseDanger', 'inverse'],
];

describe('token contrast', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const [fg, bg] of PAIRS) {
      it(`${scheme}: ${fg} on ${bg} meets WCAG AA (4.5:1)`, () => {
        const palette = palettes[scheme];
        expect(contrast(palette[fg], palette[bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

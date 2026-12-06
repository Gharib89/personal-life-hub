import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// A source scan backing two of #103's rules: the token module is the only source of colours, spacing and type
// sizes, and layout is direction-neutral (start/end, never left/right).
const SRC = fileURLToPath(new URL('../../..', import.meta.url));
const TOKENS = 'core/ui/tokens.ts';

const files = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !f.split('/').includes('tests'))
  .map((f) => relative(SRC, join(SRC, f)));

function offenders(pattern: RegExp, include: (file: string) => boolean) {
  return files.filter(include).flatMap((file) =>
    readFileSync(join(SRC, file), 'utf8')
      .split('\n')
      .map((line, i) => ({ line: line.trim(), at: `${file}:${i + 1}` }))
      .filter(({ line }) => !line.startsWith('//') && pattern.test(line))
      .map(({ at, line }) => `${at}: ${line}`),
  );
}

describe('the token module is the only source of style values', () => {
  it('finds files to scan', () => {
    expect(files).toContain(TOKENS);
    expect(files.length).toBeGreaterThan(10);
  });

  it('has no colour literal outside core/ui/tokens.ts', () => {
    expect(
      offenders(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, (f) => f !== TOKENS),
    ).toEqual([]);
  });

  it('has no spacing or type-size number outside core/ui', () => {
    expect(
      offenders(
        /\b(fontSize|lineHeight|gap|rowGap|columnGap|padding\w*|margin\w*)\s*:\s*\d/,
        (f) => !f.startsWith('core/ui/'),
      ),
    ).toEqual([]);
  });
});

describe('layout is direction-neutral', () => {
  it('uses start/end, never left/right', () => {
    expect(
      offenders(
        /\b(margin|padding|border)(Left|Right)|\b(left|right)\s*:|textAlign\s*:\s*['"](left|right)['"]|\b(borderTop|borderBottom)(Left|Right)Radius/,
        () => true,
      ),
    ).toEqual([]);
  });
});

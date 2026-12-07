import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// A source scan backing two of #103's rules: the token module is the only source of colours, spacing, radii,
// border widths and type sizes, and layout is direction-neutral (start/end, never left/right).
const SRC = fileURLToPath(new URL('../../..', import.meta.url));
const TOKENS = 'core/ui/tokens.ts';

// readdirSync joins with the platform separator; every check below compares '/' paths, so Windows needs them
// rewritten or the tests/ folder and the token module are never recognised.
const files = (readdirSync(SRC, { recursive: true }) as string[])
  .map((f) => f.split(sep).join('/'))
  .filter((f) => /\.tsx?$/.test(f) && !f.split('/').includes('tests'));

// A colour written as hex, rgb(a) or hsl(a), or a named colour given to a colour key or prop; `transparent` is
// not a palette colour, so it may be written as is.
const COLOUR =
  /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|\w*[cC]olor\s*[:=]\s*\{?[^,;}]*['"`](?!transparent['"`])[a-zA-Z]+['"`]/;
const SIZE =
  /\b(fontSize|lineHeight|gap|rowGap|columnGap|padding\w*|margin\w*|border\w*Radius|border\w*Width)\s*:\s*-?\.?\d/;
const SIDED =
  /\b(margin|padding|border)(Left|Right)|\b(left|right)\s*:|textAlign\s*:\s*['"](left|right)['"]|\b(borderTop|borderBottom)(Left|Right)Radius/;

// A line the pattern flags, unless it is a comment.
const flags = (pattern: RegExp, line: string) =>
  !/^(\/\/|\/?\*)/.test(line.trim()) && pattern.test(line);

function offenders(pattern: RegExp, include: (file: string) => boolean) {
  return files.filter(include).flatMap((file) =>
    readFileSync(join(SRC, file), 'utf8')
      .split('\n')
      .map((line, i) => ({ line, at: `${file}:${i + 1}` }))
      .filter(({ line }) => flags(pattern, line))
      .map(({ at, line }) => `${at}: ${line.trim()}`),
  );
}

describe('the scan patterns', () => {
  it.each([
    [COLOUR, "backgroundColor: '#fff',"],
    [COLOUR, 'color: "#0f172a"'],
    [COLOUR, "shadowColor: 'rgba(0, 0, 0, 0.2)'"],
    [COLOUR, "color: 'red',"],
    [COLOUR, "borderColor: active ? colors.border : 'white',"],
    [COLOUR, 'color: `red`,'],
    [COLOUR, '<Icon color="black" />'],
    [SIZE, 'padding: 12,'],
    [SIZE, 'marginTop: -4,'],
    [SIZE, 'lineHeight: .5,'],
    [SIZE, 'borderRadius: 6,'],
    [SIZE, 'borderBottomWidth: 1,'],
    [SIZE, 'fontSize: 15 }'],
    [SIDED, 'marginLeft: space.md,'],
    [SIDED, 'left: 0,'],
    [SIDED, "textAlign: 'right',"],
    [SIDED, 'borderTopLeftRadius: radius.lg,'],
  ])('%s flags %s', (pattern, line) => {
    expect(flags(pattern, line)).toBe(true);
  });

  it.each([
    [COLOUR, 'backgroundColor: colors.surface,'],
    [COLOUR, "backgroundColor: active ? colors.surface : 'transparent',"],
    [COLOUR, 'color: `transparent`,'],
    [COLOUR, 'color: `${colors.text}`,'],
    [COLOUR, '// #0f172a is the light text colour'],
    [COLOUR, ' * rgba() is written by react-native-web'],
    [SIZE, 'padding: space.md,'],
    [SIZE, 'gap: space.sm,'],
    [SIZE, 'borderRadius: radius.md,'],
    [SIZE, 'borderWidth: control.hairline,'],
    [SIDED, 'marginStart: space.md,'],
    [SIDED, 'start: 0,'],
    [SIDED, '// left: 0 would break RTL'],
  ])('%s passes %s', (pattern, line) => {
    expect(flags(pattern, line)).toBe(false);
  });
});

describe('the token module is the only source of style values', () => {
  it('finds files to scan', () => {
    expect(files).toContain(TOKENS);
    expect(files.length).toBeGreaterThan(10);
  });

  it('has no colour literal outside core/ui/tokens.ts', () => {
    expect(offenders(COLOUR, (f) => f !== TOKENS)).toEqual([]);
  });

  it('has no spacing, radius, border-width or type-size number outside core/ui', () => {
    expect(offenders(SIZE, (f) => !f.startsWith('core/ui/'))).toEqual([]);
  });
});

describe('layout is direction-neutral', () => {
  it('uses start/end, never left/right', () => {
    expect(offenders(SIDED, () => true)).toEqual([]);
  });
});

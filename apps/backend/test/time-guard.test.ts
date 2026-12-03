import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findTimeReadsInSql, findTimeReadsInTs } from './support/time-guard.ts';

const backendRoot = fileURLToPath(new URL('..', import.meta.url));
const repoRoot = join(backendRoot, '..', '..');

function walk(dir: string, accept: (f: string) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p, accept) : accept(p) ? [p] : [];
  });
}

describe('the time guard matcher', () => {
  it.each([
    ['Date.now() call', 'const t = Date.now();'],
    ['spaced Date . now ()', 'const t = Date . now ();'],
    ['new Date() with no argument', 'const d = new Date();'],
    ['new Date( ) with whitespace', 'const d = new Date( );'],
    ['Date() called as a function', 'const s = Date();'],
    ['a call inside a template interpolation', 'const s = `at ${Date.now()}`;'],
    ['now() in SQL held in a string', "pool.query('select now()');"],
    ['CURRENT_DATE in a template string', 'pool.query(`select * from t where d = current_date`);'],
    ['Temporal.Now', 'const n = Temporal.Now.instant();'],
  ])('flags %s', (_name, snippet) => {
    expect(findTimeReadsInTs(snippet).length).toBeGreaterThan(0);
  });

  it.each([
    ['a line comment', '// Date.now() is forbidden here\nconst a = 1;'],
    ['a block comment', '/* new Date() and now() */ const a = 1;'],
    ['a message string', "const m = 'never call Date.now()';"],
    ['a template text', 'const m = `never call new Date()`;'],
    ['new Date with an argument', 'const d = new Date(iso);'],
    ['Date.parse', 'const t = Date.parse(iso);'],
    ['a method named now on another object', 'const t = clock.now();'],
    ['an identifier ending in Date()', 'const d = makeDate();'],
  ])('does not flag %s', (_name, snippet) => {
    expect(findTimeReadsInTs(snippet)).toEqual([]);
  });

  it('still flags a real call that follows a comment mentioning the same call', () => {
    const src = '// Date.now() would be wrong\nconst t = Date.now();';
    const found = findTimeReadsInTs(src);
    expect(found).toEqual([{ rule: 'Date.now()', line: 2 }]);
  });

  it('flags a call after a string that contains a quote and a comment marker', () => {
    const src = 'const u = "http://x"; const t = Date.now();';
    expect(findTimeReadsInTs(src).map((f) => f.rule)).toEqual(['Date.now()']);
  });

  it.each([
    ['now()', 'insert into t values (now());'],
    ['now () with a space', 'select now ();'],
    ['CURRENT_DATE', 'select CURRENT_DATE;'],
    ['CURRENT_TIMESTAMP', 'created_at timestamptz default current_timestamp'],
    ['clock_timestamp()', 'select clock_timestamp();'],
  ])('flags %s in SQL', (_name, snippet) => {
    expect(findTimeReadsInSql(snippet).length).toBeGreaterThan(0);
  });

  it.each([
    ['a line comment', '-- default now() is not used\ncreate table t (id int);'],
    ['a block comment', '/* current_date */ create table t (id int);'],
    ['a column named current_date_x', 'create table t (current_date_x int);'],
    ['a function named know()', 'select know();'],
  ])('does not flag %s in SQL', (_name, snippet) => {
    expect(findTimeReadsInSql(snippet)).toEqual([]);
  });
});

describe('the backend reads no system time outside the Clock adapters', () => {
  it('has no system-time read in src/ outside src/clock/adapters/', () => {
    const adapters = join(backendRoot, 'src', 'clock', 'adapters') + sep;
    const files = walk(join(backendRoot, 'src'), (f) => f.endsWith('.ts') && !f.startsWith(adapters));
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((f) =>
      findTimeReadsInTs(readFileSync(f, 'utf8')).map((x) => `${relative(backendRoot, f)}:${x.line} ${x.rule}`),
    );
    expect(offenders).toEqual([]);
  });

  it('has no system-time read in the migrations', () => {
    const files = walk(join(repoRoot, 'supabase', 'migrations'), (f) => f.endsWith('.sql'));
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((f) =>
      findTimeReadsInSql(readFileSync(f, 'utf8')).map((x) => `${relative(repoRoot, f)}:${x.line} ${x.rule}`),
    );
    expect(offenders).toEqual([]);
  });

  it('keeps the Clock adapters as the one place that reads system time', () => {
    const systemClock = readFileSync(join(backendRoot, 'src', 'clock', 'adapters', 'system-clock.ts'), 'utf8');
    expect(findTimeReadsInTs(systemClock).length).toBeGreaterThan(0);
  });
});

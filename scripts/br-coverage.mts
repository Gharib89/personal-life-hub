// BR coverage: lists every business rule binding in a phase that no test names
// (spec #33, Testing Decisions). Its input is scripts/br-phases.json, the spec's
// table of rules by the phase they first bind in; a rule binds from that phase on.
//
//   node scripts/br-coverage.mts             gaps for the phase in progress, exit 0
//   node scripts/br-coverage.mts --tag p<N>  gaps for phase N, exit 1 on any gap
//
// Only a phase tag fails on a gap, so a PR is never blocked by a rule whose
// test lands later in the phase. Exit 2 is a usage error.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export type PhaseTable = Record<string, string[]>;

export function bindingRules(table: PhaseTable, phase: number): string[] {
  const rules: string[] = [];
  for (let p = 1; p <= phase; p++) rules.push(...(table[`P${p}`] ?? []));
  return rules.sort();
}

// The name opening a test or describe call such as `it(`, `it.each([f(1)])(` or
// `it.each\`table\`(`, in any quote style; never a method of something else (`re.test(`).
const testName =
  /(?<![\w.$])(?:it|test|describe)(?:\.\w+)*(?:\((?:[^()]|\([^()]*\))*\)|`[^`]*`)?\(\s*(['"`])((?:\\[\s\S]|(?!\1)[\s\S])*)\1/g;
// A call that may not run: it covers no rule, and neither does any test inside it.
const notRun =
  /(?<![\w.$])(?:it|test|describe)(?:\.\w+)*\.(?:skip|todo|fixme|skipIf|runIf)\b/g;
const ruleId = /(?<![\w-])BR-\d{2}(?![\w-])/g;

// The end of a regex literal opening at `i`, past its closing `/`, or -1 where
// the line ends first. A `/` inside a `[...]` class closes nothing.
function regexEnd(source: string, i: number): number {
  let inClass = false;
  for (let j = i + 1; j < source.length && source[j] !== '\n'; j++) {
    const c = source[j];
    if (c === '\\') j++;
    else if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    else if (c === '/' && !inClass) return j + 1;
  }
  return -1;
}

// `source` with each comment turned to spaces, and with `strings`, each string,
// template and regex literal's contents too; every offset stays where it was.
// Not a parser: a quote it misreads (JSX text such as `Don't`) opens a string
// that ends with its line, so the misread never reaches the next line's test.
function blank(source: string, strings: boolean): string {
  const spaces = (s: string) => s.replace(/[^\n]/g, ' ');
  let out = '';
  let prev = ''; // the last code character that is not whitespace
  let i = 0;
  while (i < source.length) {
    const c = source[i] ?? '';
    const two = source.slice(i, i + 2);
    const regex =
      c === '/' && /^$|[(,=:[!&|?{};]/.test(prev) ? regexEnd(source, i) : -1;
    if (two === '//' || two === '/*') {
      const end = source.indexOf(two === '//' ? '\n' : '*/', i + 2);
      const stop = end === -1 ? source.length : two === '//' ? end : end + 2;
      out += spaces(source.slice(i, stop));
      i = stop;
    } else if (regex !== -1) {
      const body = source.slice(i + 1, regex - 1);
      out += '/' + (strings ? spaces(body) : body) + '/';
      prev = '/';
      i = regex;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (
        j < source.length &&
        source[j] !== c &&
        (c === '`' || source[j] !== '\n')
      )
        j += source[j] === '\\' ? 2 : 1;
      const body = source.slice(i + 1, j);
      out += c + (strings ? spaces(body) : body) + (source[j] ?? '');
      prev = c;
      i = j + 1;
    } else {
      out += c;
      if (/\S/.test(c)) prev = c;
      i++;
    }
  }
  return out;
}

export function ruleIdsInTestNames(source: string): Set<string> {
  const code = blank(source, false);
  const shape = blank(source, true); // no comment or literal: parens and names are code
  let kept = code;
  for (const m of shape.matchAll(notRun)) {
    // The call runs to the close of its last argument list: `it.skipIf(c)('name', fn)`.
    let end = m.index + m[0].length;
    for (;;) {
      const open = shape.slice(end).search(/\S/) + end;
      if (shape[open] !== '(') break;
      let depth = 0;
      end = open;
      do depth += shape[end] === '(' ? 1 : shape[end] === ')' ? -1 : 0;
      while (depth > 0 && ++end < shape.length);
      end++;
    }
    kept = kept.slice(0, m.index) + ' '.repeat(end - m.index) + kept.slice(end);
  }
  const ids = new Set<string>();
  for (const m of kept.matchAll(testName)) {
    if (shape[m.index] !== kept[m.index]) continue; // a call written inside a string
    for (const [id] of (m[2] ?? '').matchAll(ruleId)) ids.add(id);
  }
  return ids;
}

export function coverage(table: PhaseTable, phase: number, sources: string[]) {
  const tested = new Set(sources.flatMap((s) => [...ruleIdsInTestNames(s)]));
  const binding = bindingRules(table, phase);
  return { phase, binding, gaps: binding.filter((id) => !tested.has(id)) };
}

export function phaseOfTag(tag: string): number | null {
  const match = /^p([1-7])$/.exec(tag);
  return match ? Number(match[1]) : null;
}

// The phase after the newest phase tag, or P1 before any; P7 stays P7.
export function phaseInProgress(tags: string[]): number {
  const done = tags.map(phaseOfTag).filter((p) => p !== null);
  return Math.min(7, Math.max(0, ...done) + 1);
}

function main(args: string[]): number {
  const git = (...a: string[]) =>
    execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
  let tag: string | undefined;
  if (args.length === 2 && args[0] === '--tag') tag = args[1];
  else if (args.length !== 0) {
    console.error('usage: node scripts/br-coverage.mts [--tag p<N>]');
    return 2;
  }
  const phase =
    tag === undefined ? phaseInProgress(git('tag', '--list')) : phaseOfTag(tag);
  if (phase === null) {
    console.error(`br-coverage: ${tag} is not a phase tag (p1 to p7)`);
    return 2;
  }
  const root = git('rev-parse', '--show-toplevel')[0] ?? '.';
  const table = JSON.parse(
    readFileSync(new URL('./br-phases.json', import.meta.url), 'utf8'),
  ) as PhaseTable;
  const files = git(
    '-C',
    root,
    'ls-files',
    '*.test.ts',
    '*.test.tsx',
    '*.spec.ts',
  );
  const sources = files.map((f) => readFileSync(`${root}/${f}`, 'utf8'));
  const { binding, gaps } = coverage(table, phase, sources);
  console.log(
    `P${phase}: ${binding.length - gaps.length} of ${binding.length} binding rules have a test`,
  );
  if (gaps.length > 0) console.log(`untested: ${gaps.join(', ')}`);
  return tag !== undefined && gaps.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));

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

// The name opening a test or describe call such as `it(`, `it.each([...])(` or
// `it.each\`table\`(`, in any quote style. Not a method of something else
// (`re.test(`), and not `.skip` or `.todo`: a test that does not run covers no rule.
const testName =
  /(?<![\w.$])(?:it|test|describe)(?:\.(?!skip\b|todo\b)\w+)*(?:\([^()]*\)|`[^`]*`)?\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
const ruleId = /(?<![\w-])BR-\d{2}(?![\w-])/g;

export function ruleIdsInTestNames(source: string): Set<string> {
  const ids = new Set<string>();
  for (const [, , name] of source.matchAll(testName))
    for (const [id] of (name ?? '').matchAll(ruleId)) ids.add(id);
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

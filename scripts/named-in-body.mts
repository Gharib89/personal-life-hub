// Named in body: fails a PR whose diff lowers the bar or adds a dependency
// without the PR body saying so (coding standards: "A diff that lowers the bar
// says so" and "A dependency the change adds says why...", #165).
//
//   node scripts/named-in-body.mts --base <ref> --body-file <path>
//
// Reads the diff from <ref> to HEAD. Each added line carrying a suppression
// marker must have its file path in the body's `## Special things to note`
// section, and each key added to the dependencies or devDependencies of a
// package.json must have its package name there. A version bump adds no key.
// Exit 1 lists each unnamed one; exit 2 is a usage error, a <ref> git cannot
// read or a package.json that does not parse.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const heading = '## Special things to note';

// Matched as plain substrings of an added line, so a marker quoted in prose or
// in a test counts too: naming the file is cheap, a missed suppression is not.
const markers = [
  'shellcheck disable',
  'eslint-disable',
  'noqa',
  'nosemgrep',
  'gitleaks:allow',
  '@ts-expect-error',
  '@ts-ignore',
];

export type Suppression = { file: string; line: number; marker: string };
export type Dependency = { file: string; name: string };
type Manifest = Partial<
  Record<(typeof sections)[number], Record<string, string>>
>;

const sections = ['dependencies', 'devDependencies'] as const;

export function specialSection(body: string): string {
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((l) => l.trim() === heading);
  if (start === -1) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith('## '));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

// Walks a unified diff, tracking each hunk's new-side line number. A line
// inside a hunk is content until the next `diff --git`, so an added line that
// itself starts with `++` is never taken for a file header.
export function addedSuppressions(diff: string): Suppression[] {
  const found: Suppression[] = [];
  let file: string | null = null;
  let inHunk = false;
  let line = 0;
  for (const text of diff.split('\n')) {
    if (text.startsWith('diff --git ')) {
      file = null;
      inHunk = false;
    } else if (!inHunk && text.startsWith('+++ ')) {
      const path = text.slice(4);
      file = path.startsWith('b/') ? path.slice(2) : null;
    } else if (text.startsWith('@@')) {
      inHunk = true;
      line = Number(/\+(\d+)/.exec(text)?.[1] ?? 0);
    } else if (inHunk && text.startsWith('+')) {
      const marker = markers.find((m) => text.includes(m));
      if (file && marker) found.push({ file, line, marker });
      line++;
    } else if (inHunk && text.startsWith(' ')) {
      line++;
    }
  }
  return found;
}

export function addedDependencies(
  base: Manifest | null,
  head: Manifest | null,
): string[] {
  const added = new Set<string>();
  for (const section of sections) {
    const before = base?.[section] ?? {};
    for (const name of Object.keys(head?.[section] ?? {}))
      if (!(name in before)) added.add(name);
  }
  return [...added];
}

// A package name counts only whole: `react` is not named by `react-native`,
// but is by `react@19`.
const namesPackage = (section: string, name: string) =>
  new RegExp(
    `(?<![\\w@/.-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w/.-])`,
  ).test(section);

export function unnamed(
  suppressions: Suppression[],
  dependencies: Dependency[],
  body: string,
): string[] {
  const section = specialSection(body);
  const where = `under ${heading} in the PR body`;
  return [
    ...suppressions
      .filter((s) => !section.includes(s.file))
      .map(
        (s) =>
          `${s.file}:${s.line}: adds a suppression (${s.marker}); name ${s.file} and say why ${where}`,
      ),
    ...dependencies
      .filter((d) => !namesPackage(section, d.name))
      .map(
        (d) =>
          `${d.file}: adds the dependency ${d.name}; name ${d.name} and the requirement nothing installed meets ${where}`,
      ),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [baseFlag, ref, bodyFlag, bodyFile] = process.argv.slice(2);
  if (
    baseFlag !== '--base' ||
    !ref ||
    bodyFlag !== '--body-file' ||
    !bodyFile
  ) {
    console.error(
      'usage: node scripts/named-in-body.mts --base <ref> --body-file <path>',
    );
    process.exit(2);
  }
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  let diff: string;
  try {
    diff = git('diff', '--no-color', '--no-ext-diff', '-U0', ref, 'HEAD');
  } catch (e) {
    const why = (e as { stderr?: string }).stderr?.trim() || String(e);
    console.error(`named-in-body: cannot read ${ref} with git diff: ${why}`);
    process.exit(2);
  }
  const manifest = (rev: string, path: string): Manifest | null => {
    let text: string;
    try {
      text = git('show', `${rev}:${path}`);
    } catch {
      return null; // absent on that side: added or deleted
    }
    try {
      return JSON.parse(text) as Manifest;
    } catch (e) {
      console.error(
        `named-in-body: ${rev}:${path} does not parse: ${String(e)}`,
      );
      process.exit(2);
    }
  };
  const dependencies = git('diff', '--name-only', ref, 'HEAD')
    .split('\n')
    .filter((p) => p === 'package.json' || p.endsWith('/package.json'))
    .flatMap((file) =>
      addedDependencies(manifest(ref, file), manifest('HEAD', file)).map(
        (name) => ({ file, name }),
      ),
    );
  const errors = unnamed(
    addedSuppressions(diff),
    dependencies,
    readFileSync(bodyFile, 'utf8'),
  );
  for (const e of errors) console.error(e);
  if (errors.length > 0) process.exit(1);
  console.log('named in body: ok');
}

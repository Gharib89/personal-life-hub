// Named in body: fails a PR whose diff lowers the bar or adds a dependency
// without the PR body saying so (coding standards: "A diff that lowers the bar
// says so" and "A dependency the change adds says why...", #165).
//
//   node scripts/named-in-body.mts --base <ref> --body-file <path>
//
// Reads the diff from <ref> to HEAD. Each added line carrying a suppression
// marker must have its file path in the body's `## Special things to note`
// section, and each package a package.json's dependencies or devDependencies
// gains must have its name there. A version bump, or a move between the two
// fields, adds no package.
// Exit 1 lists each unnamed one; exit 2 is a usage error, a <ref> git cannot
// read or a package.json that does not parse.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const heading = '## Special things to note';

// Matched as plain substrings of an added line, so a marker quoted in prose or
// in a test counts too: naming the file is cheap, a missed suppression is not.
export const markers = [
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

const fields = ['dependencies', 'devDependencies'] as const;
type Manifest = Partial<
  Record<(typeof fields)[number], Record<string, string>>
>;

export function specialSection(body: string): string {
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((l) => l.trim() === heading);
  if (start === -1) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith('## '));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

const escapes: Record<string, string> = {
  a: '\x07',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
  v: '\v',
};

// The path a `+++ ` header names, or null for /dev/null. Even with
// core.quotePath=false git C-quotes a path holding a quote, a backslash or a
// control character, and ends one holding a space with a tab.
function headerPath(raw: string): string | null {
  let path = raw.replace(/\t$/, '');
  if (path.length > 1 && path.startsWith('"') && path.endsWith('"'))
    path = path
      .slice(1, -1)
      .replace(/\\([0-7]{3}|.)/g, (_, c: string) =>
        c.length === 3
          ? String.fromCharCode(parseInt(c, 8))
          : (escapes[c] ?? c),
      );
  return path.startsWith('b/') ? path.slice(2) : null;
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
      file = headerPath(text.slice(4));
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

const packages = (manifest: Manifest | null) =>
  fields.flatMap((f) => Object.keys(manifest?.[f] ?? {}));

export function addedDependencies(
  base: Manifest | null,
  head: Manifest | null,
): string[] {
  const before = new Set(packages(base));
  return [...new Set(packages(head))].filter((name) => !before.has(name));
}

// A path or package name counts only whole: `react` is not named by
// `react-native` nor `app.ts` by `apps/app.tsx`, but `react@19` names `react`
// and a sentence ending `left-pad.` names `left-pad`.
const isNamed = (section: string, token: string) =>
  new RegExp(
    `(?<![\\w@/.-])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w/-]|\\.\\w)`,
  ).test(section);

export function unnamedErrors(
  suppressions: Suppression[],
  dependencies: Dependency[],
  body: string,
): string[] {
  const section = specialSection(body);
  const where = `under ${heading} in the PR body`;
  return [
    ...suppressions
      .filter((s) => !isNamed(section, s.file))
      .map(
        (s) =>
          `${s.file}:${s.line}: adds a suppression (${s.marker}); name ${s.file} and say why ${where}`,
      ),
    ...dependencies
      .filter((d) => !isNamed(section, d.name))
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
    // The prefixes are forced: headerPath reads only `b/` paths, and
    // diff.noprefix or diff.mnemonicPrefix in a user's config would change them.
    diff = git(
      'diff',
      '--no-color',
      '--no-ext-diff',
      '--src-prefix=a/',
      '--dst-prefix=b/',
      '-U0',
      ref,
      'HEAD',
    );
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
  // -z lists each path raw, never C-quoted.
  const dependencies = git('diff', '--name-only', '-z', ref, 'HEAD')
    .split('\0')
    .filter((p) => p === 'package.json' || p.endsWith('/package.json'))
    .flatMap((file) =>
      addedDependencies(manifest(ref, file), manifest('HEAD', file)).map(
        (name) => ({ file, name }),
      ),
    );
  const errors = unnamedErrors(
    addedSuppressions(diff),
    dependencies,
    readFileSync(bodyFile, 'utf8'),
  );
  for (const e of errors) console.error(e);
  if (errors.length > 0) process.exit(1);
  console.log('named in body: ok');
}

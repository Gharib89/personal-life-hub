import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  addedDependencies,
  addedSuppressions,
  specialSection,
  unnamed,
} from './named-in-body.mts';

const script = fileURLToPath(new URL('./named-in-body.mts', import.meta.url));

const body = (special: string) =>
  `## Why the change\n\nscripts/deploy.sh left-pad\n\n## Special things to note\n\n${special}\n\n## Needs attention\n\nNone.\n`;

const shellcheckDiff = `diff --git a/scripts/deploy.sh b/scripts/deploy.sh
index 1111111..2222222 100755
--- a/scripts/deploy.sh
+++ b/scripts/deploy.sh
@@ -2,0 +3 @@ set -euo pipefail
+# shellcheck disable=SC2016
`;

test('the section runs from its heading to the next ## heading', () => {
  assert.equal(
    specialSection(body('- 🟢 Door: two-way.')).trim(),
    '- 🟢 Door: two-way.',
  );
});

test('a CRLF body still yields its section', () => {
  assert.equal(
    specialSection(body('- names x').replaceAll('\n', '\r\n')).trim(),
    '- names x',
  );
});

test('a body without the section yields an empty one', () => {
  assert.equal(specialSection('## Why the change\n\nscripts/deploy.sh'), '');
});

test('an added suppression is found with its file and new-side line', () => {
  assert.deepEqual(addedSuppressions(shellcheckDiff), [
    { file: 'scripts/deploy.sh', line: 3, marker: 'shellcheck disable' },
  ]);
});

test('every suppression marker the issue names is found', () => {
  const markers = [
    'shellcheck disable',
    'eslint-disable',
    'noqa',
    'nosemgrep',
    'gitleaks:allow',
    '@ts-expect-error',
    '@ts-ignore',
  ];
  const diff = `diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -0,0 +1,${markers.length} @@
${markers.map((m) => `+x // ${m}`).join('\n')}
`;
  assert.deepEqual(
    addedSuppressions(diff).map((s) => s.marker),
    markers,
  );
});

test('a removed or unchanged suppression line is not an addition', () => {
  const diff = `diff --git a/a.sh b/a.sh
--- a/a.sh
+++ b/a.sh
@@ -1,3 +1,3 @@
 # shellcheck disable=SC2016
-# eslint-disable-next-line
+echo ok
`;
  assert.deepEqual(addedSuppressions(diff), []);
});

test('new-side line numbers follow context lines and later hunks', () => {
  const diff = `diff --git a/a.sh b/a.sh
--- a/a.sh
+++ b/a.sh
@@ -1,2 +1,3 @@
 one
+two
 three
@@ -10,1 +11,2 @@
 ten
+x # noqa
diff --git a/b.py b/b.py
new file mode 100644
--- /dev/null
+++ b/b.py
@@ -0,0 +1 @@
+import os  # noqa
`;
  assert.deepEqual(addedSuppressions(diff), [
    { file: 'a.sh', line: 12, marker: 'noqa' },
    { file: 'b.py', line: 1, marker: 'noqa' },
  ]);
});

test('an added line starting with ++ is content, not a file header', () => {
  const diff = `diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -0,0 +1,2 @@
+++i; // @ts-ignore
+ok
`;
  assert.deepEqual(addedSuppressions(diff), [
    { file: 'a.ts', line: 1, marker: '@ts-ignore' },
  ]);
});

test('a dependency added to dependencies or devDependencies is found', () => {
  assert.deepEqual(
    addedDependencies(
      { dependencies: { react: '1' }, devDependencies: { vitest: '5' } },
      {
        dependencies: { react: '1', 'left-pad': '1.3.0' },
        devDependencies: { vitest: '5', '@types/node': '24' },
      },
    ),
    ['left-pad', '@types/node'],
  );
});

test('a version bump of an existing dependency is not an addition', () => {
  assert.deepEqual(
    addedDependencies(
      { dependencies: { react: '19.0.0' } },
      { dependencies: { react: '19.1.0' } },
    ),
    [],
  );
});

test('a new package.json adds each of its dependencies', () => {
  assert.deepEqual(addedDependencies(null, { dependencies: { a: '1' } }), [
    'a',
  ]);
});

test('a deleted package.json adds nothing', () => {
  assert.deepEqual(addedDependencies({ dependencies: { a: '1' } }, null), []);
});

const suppression = {
  file: 'scripts/deploy.sh',
  line: 3,
  marker: 'shellcheck disable',
};
const dependency = { file: 'apps/app/package.json', name: 'left-pad' };

test('a suppression whose file the section does not name fails, with file and line', () => {
  const errors = unnamed([suppression], [], body('- 🟢 Door: two-way.'));
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /^scripts\/deploy\.sh:3: .*shellcheck disable/);
});

test('a suppression whose file the section names passes', () => {
  assert.deepEqual(
    unnamed(
      [suppression],
      [],
      body('- `scripts/deploy.sh` disables SC2016 because...'),
    ),
    [],
  );
});

test('a dependency the section does not name fails', () => {
  const errors = unnamed([], [dependency], body('- 🟢 Door: two-way.'));
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /^apps\/app\/package\.json: .*left-pad/);
});

test('a dependency the section names passes', () => {
  assert.deepEqual(
    unnamed([], [dependency], body('- `left-pad`: nothing installed pads.')),
    [],
  );
});

test('a package name is matched whole, not inside a longer name', () => {
  const react = { file: 'apps/app/package.json', name: 'react' };
  assert.equal(unnamed([], [react], body('- `react-native` bump')).length, 1);
  assert.deepEqual(unnamed([], [react], body('- `react@19`: why')), []);
});

test('a name outside the section does not count', () => {
  // body() mentions both names under ## Why the change only.
  assert.equal(unnamed([suppression], [dependency], body('- x')).length, 2);
});

// The CLI on a real repository: <base> commit, then a head commit on top.
function repo(head: (dir: string) => void): string {
  const dir = mkdtempSync(join(tmpdir(), 'named-in-body-'));
  const git = (...args: string[]) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@t',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd: dir, stdio: 'ignore' },
    );
  git('init', '-q');
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'apps/app'), { recursive: true });
  writeFileSync(
    join(dir, 'scripts/deploy.sh'),
    '#!/usr/bin/env bash\nset -euo pipefail\necho "$x"\n',
  );
  writeFileSync(
    join(dir, 'apps/app/package.json'),
    JSON.stringify({ dependencies: { react: '19.0.0' } }, null, 2),
  );
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  head(dir);
  git('add', '-A');
  git('commit', '-q', '--allow-empty', '-m', 'head');
  return dir;
}

function run(dir: string, special: string) {
  writeFileSync(join(dir, 'body.md'), body(special));
  return spawnSync(
    process.execPath,
    [script, '--base', 'HEAD^1', '--body-file', join(dir, 'body.md')],
    { cwd: dir, encoding: 'utf8' },
  );
}

test('CLI: an added shellcheck disable fails unless the section names the script', () => {
  const dir = repo((d) =>
    writeFileSync(
      join(d, 'scripts/deploy.sh'),
      "#!/usr/bin/env bash\nset -euo pipefail\n# shellcheck disable=SC2016\necho '$x'\n",
    ),
  );
  try {
    const red = run(dir, '- 🟢 Door: two-way.');
    assert.equal(red.status, 1);
    assert.match(red.stderr, /scripts\/deploy\.sh:3:/);
    const green = run(
      dir,
      '- `scripts/deploy.sh` disables SC2016: the $x is literal.',
    );
    assert.equal(green.status, 0, green.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI: an added left-pad fails unless the section names it; a bump does not trigger', () => {
  const dir = repo((d) =>
    writeFileSync(
      join(d, 'apps/app/package.json'),
      JSON.stringify(
        { dependencies: { react: '19.1.0', 'left-pad': '1.3.0' } },
        null,
        2,
      ),
    ),
  );
  try {
    const red = run(dir, '- 🟢 Door: two-way.');
    assert.equal(red.status, 1);
    assert.match(red.stderr, /apps\/app\/package\.json: .*left-pad/);
    assert.doesNotMatch(red.stderr, /\breact\b/);
    assert.equal(run(dir, '- `left-pad`: why.').status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI: a base ref git cannot read is a usage error, exit 2', () => {
  const dir = repo(() => {});
  try {
    writeFileSync(join(dir, 'body.md'), body('- x'));
    const r = spawnSync(
      process.execPath,
      [script, '--base', 'no-such-ref', '--body-file', join(dir, 'body.md')],
      { cwd: dir, encoding: 'utf8' },
    );
    assert.equal(r.status, 2);
    assert.match(r.stderr, /cannot read no-such-ref/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

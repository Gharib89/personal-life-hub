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
  markers,
  specialSection,
  unnamedErrors,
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

test('the markers are the seven the issue names', () => {
  assert.deepEqual(markers, [
    'shellcheck disable',
    'eslint-disable',
    'noqa',
    'nosemgrep',
    'gitleaks:allow',
    '@ts-expect-error',
    '@ts-ignore',
  ]);
});

test('every suppression marker is found', () => {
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

test('a path git C-quotes or ends with a tab is read whole', () => {
  const diff = `diff --git "a/qu\\"ote.sh" "b/qu\\"ote.sh"
--- "a/qu\\"ote.sh"
+++ "b/qu\\"ote.sh"
@@ -0,0 +1 @@
+# shellcheck disable=SC2016
diff --git a/sp ace.sh b/sp ace.sh
--- a/sp ace.sh\t
+++ b/sp ace.sh\t
@@ -0,0 +1 @@
+# shellcheck disable=SC2016
`;
  assert.deepEqual(
    addedSuppressions(diff).map((s) => s.file),
    ['qu"ote.sh', 'sp ace.sh'],
  );
});

test("git's C escapes in a quoted path are decoded", () => {
  const diff = `diff --git "a/x\\vy\\001z\\\\.sh" "b/x\\vy\\001z\\\\.sh"
--- /dev/null
+++ "b/x\\vy\\001z\\\\.sh"
@@ -0,0 +1 @@
+# noqa
`;
  assert.deepEqual(
    addedSuppressions(diff).map((s) => s.file),
    ['x\vy\x01z\\.sh'],
  );
});

test('a deleted file adds no suppression', () => {
  const diff = `diff --git a/a.sh b/a.sh
deleted file mode 100644
--- a/a.sh
+++ /dev/null
@@ -1 +0,0 @@
-# shellcheck disable=SC2016
`;
  assert.deepEqual(addedSuppressions(diff), []);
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

test('a package moved between dependencies and devDependencies is not an addition', () => {
  assert.deepEqual(
    addedDependencies(
      { devDependencies: { react: '19.0.0' } },
      { dependencies: { react: '19.0.0' } },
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
  const errors = unnamedErrors([suppression], [], body('- 🟢 Door: two-way.'));
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /^scripts\/deploy\.sh:3: .*shellcheck disable/);
});

test('a suppression whose file the section names passes', () => {
  assert.deepEqual(
    unnamedErrors(
      [suppression],
      [],
      body('- `scripts/deploy.sh` disables SC2016 because...'),
    ),
    [],
  );
});

test('a dependency the section does not name fails', () => {
  const errors = unnamedErrors([], [dependency], body('- 🟢 Door: two-way.'));
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /^apps\/app\/package\.json: .*left-pad/);
});

test('a dependency the section names passes', () => {
  assert.deepEqual(
    unnamedErrors(
      [],
      [dependency],
      body('- `left-pad`: nothing installed pads.'),
    ),
    [],
  );
});

test('a package name is matched whole, not inside a longer name', () => {
  const react = { file: 'apps/app/package.json', name: 'react' };
  assert.equal(
    unnamedErrors([], [react], body('- `react-native` bump')).length,
    1,
  );
  assert.deepEqual(unnamedErrors([], [react], body('- `react@19`: why')), []);
});

test('a path is matched whole, not inside a longer path', () => {
  const app = { file: 'apps/app.ts', line: 1, marker: 'noqa' };
  const errors = (special: string) =>
    unnamedErrors([app], [], body(special)).length;
  assert.equal(errors('- `src/apps/app.ts`'), 1);
  assert.equal(errors('- `apps/app.tsx`'), 1);
  assert.equal(errors('- `apps/app.ts.bak`'), 1);
  assert.equal(errors('- `apps/app.ts`: why'), 0);
  assert.equal(errors('- see apps/app.ts.'), 0);
  assert.equal(errors('- "apps/app.ts", why'), 0);
});

test('a name ending a sentence counts', () => {
  assert.deepEqual(
    unnamedErrors([], [dependency], body('- Adds left-pad.')),
    [],
  );
});

test('a heading that differs from the template names nothing', () => {
  const variant = body('- `left-pad`').replace(
    '## Special things to note',
    '## Special things to note:',
  );
  assert.equal(unnamedErrors([], [dependency], variant).length, 1);
});

test('a name outside the section does not count', () => {
  // body() mentions both names under ## Why the change only.
  assert.equal(
    unnamedErrors([suppression], [dependency], body('- x')).length,
    2,
  );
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

test('CLI: diff.noprefix in git config still finds the suppression', () => {
  const dir = repo((d) =>
    writeFileSync(
      join(d, 'scripts/deploy.sh'),
      "#!/usr/bin/env bash\nset -euo pipefail\n# shellcheck disable=SC2016\necho '$x'\n",
    ),
  );
  try {
    execFileSync('git', ['config', 'diff.noprefix', 'true'], { cwd: dir });
    const red = run(dir, '- 🟢 Door: two-way.');
    assert.equal(red.status, 1);
    assert.match(red.stderr, /scripts\/deploy\.sh:3:/);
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

test('CLI: a package.json in a folder git would quote is still read', () => {
  const dir = repo((d) => {
    mkdirSync(join(d, 'we"ird'));
    writeFileSync(
      join(d, 'we"ird/package.json'),
      JSON.stringify({ dependencies: { 'left-pad': '1.3.0' } }),
    );
  });
  try {
    const red = run(dir, '- 🟢 Door: two-way.');
    assert.equal(red.status, 1);
    assert.match(red.stderr, /we"ird\/package\.json: .*left-pad/);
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

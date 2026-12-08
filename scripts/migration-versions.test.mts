import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { migrationVersionErrors } from './migration-versions.mts';

const base = [
  '20261203000000_walking_skeleton.sql',
  '20261207000000_language_and_hijri.sql',
];

test('a newer, unique migration passes', () => {
  assert.deepEqual(
    migrationVersionErrors(base, [...base, '20261208000000_new.sql']),
    [],
  );
});

test('a PR that adds no migration passes', () => {
  assert.deepEqual(migrationVersionErrors(base, base), []);
});

test('an added migration duplicating a version in the tree fails', () => {
  const errors = migrationVersionErrors(base, [
    ...base,
    '20261207000000_ai_switch.sql',
  ]);
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /20261207000000_ai_switch\.sql.*duplicates/);
});

test('two added migrations sharing a version both fail', () => {
  const errors = migrationVersionErrors(base, [
    ...base,
    '20261209000000_a.sql',
    '20261209000000_b.sql',
  ]);
  assert.equal(errors.length, 2);
});

test('an added migration older than the base branch newest fails', () => {
  const errors = migrationVersionErrors(base, [
    ...base,
    '20261205000000_backdated.sql',
  ]);
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /not newer than 20261207000000/);
});

test('a file with no numeric version prefix fails', () => {
  const errors = migrationVersionErrors(base, [...base, 'add_table.sql']);
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? '', /no version prefix/);
});

test('a base ref git cannot read is a usage error, exit 2', () => {
  const run = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('./migration-versions.mts', import.meta.url)),
      '--base',
      'no-such-ref',
    ],
    { encoding: 'utf8' },
  );
  assert.equal(run.status, 2);
  assert.match(run.stderr, /cannot read no-such-ref/);
});

test('a base branch with no migrations admits any version', () => {
  assert.deepEqual(migrationVersionErrors([], ['20261203000000_a.sql']), []);
});

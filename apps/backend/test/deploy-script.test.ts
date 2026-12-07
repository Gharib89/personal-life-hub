import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// deploy/deploy.sh runs on the demo VM. Here it runs against a stub `docker` that logs
// each call and fails the migration on request, so the order of the steps is the test.
const script = resolve(import.meta.dirname, '../../../deploy/deploy.sh');

function deploy(
  args: string[],
  opts: { failMigrate?: boolean; env?: boolean } = {},
) {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-'));
  copyFileSync(script, join(dir, 'deploy.sh'));
  if (opts.env !== false) writeFileSync(join(dir, '.env'), 'X=1\n');
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(
    join(bin, 'docker'),
    `#!/usr/bin/env bash
echo "$*" >> "${dir}/calls"
if [ "$4" = run ] && [ -n "\${FAIL_MIGRATE:-}" ]; then exit 1; fi
`,
  );
  chmodSync(join(bin, 'docker'), 0o755);
  const run = spawnSync('bash', [join(dir, 'deploy.sh'), ...args], {
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      ...(opts.failMigrate ? { FAIL_MIGRATE: '1' } : {}),
    },
    encoding: 'utf8',
  });
  let calls: string[] = [];
  try {
    calls = readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n');
  } catch {
    // no docker call was made
  }
  return { status: run.status, stderr: run.stderr, calls };
}

describe('deploy/deploy.sh', () => {
  it('pulls, runs the migrations as a one-shot service, then brings the stack up', () => {
    const { status, calls } = deploy([]);
    expect(status).toBe(0);
    expect(calls).toEqual([
      'compose --env-file .env --profile migrate pull',
      'compose --env-file .env run --rm migrate',
      'compose --env-file .env up -d --remove-orphans',
    ]);
  });

  it('leaves the old containers running when the migration fails', () => {
    const { status, calls } = deploy([], { failMigrate: true });
    expect(status).not.toBe(0);
    expect(calls.some((c) => c.includes(' up '))).toBe(false);
  });

  it('skips the migrations on a rollback', () => {
    const { status, calls } = deploy(['--no-migrate']);
    expect(status).toBe(0);
    expect(calls).toEqual([
      'compose --env-file .env --profile migrate pull',
      'compose --env-file .env up -d --remove-orphans',
    ]);
  });

  it('refuses to run without the env file', () => {
    const { status, stderr, calls } = deploy([], { env: false });
    expect(status).not.toBe(0);
    expect(stderr).toContain('.env');
    expect(calls).toEqual([]);
  });
});

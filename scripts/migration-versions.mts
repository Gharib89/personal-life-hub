// Migration versions: fails a PR whose added migration would clash once merged.
// Supabase keys each migration on its filename's numeric prefix, so two PRs that
// each pass alone can both add `20261207000000_*` (#108 and #109 did, #124).
//
//   node scripts/migration-versions.mts --base <ref>
//
// Compares supabase/migrations/ in the working tree with <ref>'s copy: each
// added migration's version must be unique in the tree and newer than <ref>'s
// newest. Exit 1 lists each clash; exit 2 is a usage error or a <ref> git cannot read.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = 'supabase/migrations';
const versionOf = (file: string) => /^(\d+)_/.exec(file)?.[1];

export function migrationVersionErrors(
  base: string[],
  head: string[],
): string[] {
  const baseSet = new Set(base);
  const newest = Math.max(
    0,
    ...base.map((f) => Number(versionOf(f))).filter((v) => !Number.isNaN(v)),
  );
  const errors: string[] = [];
  for (const file of head.filter((f) => !baseSet.has(f))) {
    const version = versionOf(file);
    if (version === undefined) {
      errors.push(`${file}: no version prefix (want <digits>_<name>.sql)`);
      continue;
    }
    const others = head.filter((f) => f !== file && versionOf(f) === version);
    if (others.length > 0)
      errors.push(
        `${file}: version ${version} duplicates ${others.join(', ')}`,
      );
    else if (Number(version) <= newest)
      errors.push(
        `${file}: version ${version} is not newer than ${newest}, the base branch's newest`,
      );
  }
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [flag, ref] = process.argv.slice(2);
  if (flag !== '--base' || !ref) {
    console.error('usage: node scripts/migration-versions.mts --base <ref>');
    process.exit(2);
  }
  const sql = (f: string) => f.endsWith('.sql');
  let listing: string;
  try {
    listing = execFileSync('git', ['ls-tree', '--name-only', ref, `${dir}/`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (e) {
    const why = (e as { stderr?: string }).stderr?.trim() || String(e);
    console.error(
      `migration-versions: cannot read ${ref} with git ls-tree: ${why}`,
    );
    process.exit(2);
  }
  const base = listing
    .split('\n')
    .map((p) => basename(p))
    .filter(sql);
  const head = readdirSync(dir).filter(sql);
  const errors = migrationVersionErrors(base, head);
  for (const e of errors) console.error(e);
  if (errors.length > 0) process.exit(1);
  console.log('migration versions: ok');
}

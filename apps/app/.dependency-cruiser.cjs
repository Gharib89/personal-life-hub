// @ts-check
// ADR 0013's tool-checked rules for the Expo app. A module is a feature (`src/features/<name>/`) or a core
// area (`src/core/<area>/`). Its root files are its entry points; anything in a subfolder is private.
// `$1` in a `to` pattern is the group the `from` pattern captured: it lets a module reach its own internals
// while everyone else cannot. Run with `pnpm lint:boundaries` from apps/app.

const MODULE = '^src/((?:features|core)/[^/]+)/';
const INTERNALS = '^src/(?:features|core)/[^/]+/[^/]+/';
const TESTS = '^src/(?:features|core)/[^/]+/tests/';
// pnpm resolves a package to node_modules/.pnpm/@scope+name@x/..., so match either separator.
const POWERSYNC = '@powersync[+/]';
const SUPABASE = '@supabase[+/]';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'entrypoint-boundary-from-app',
      comment:
        'Code outside every module (the routes in src/app/) imports only a module entry point.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/(?:features|core)/' },
      to: { path: INTERNALS },
    },
    {
      name: 'entrypoint-boundary-across-modules',
      comment:
        "A module's own files import each other freely, but reach another module only through its entry points.",
      severity: 'error',
      from: { path: MODULE, pathNot: TESTS },
      to: { path: INTERNALS, pathNot: '^src/$1/' },
    },
    {
      name: 'tests-through-entrypoints',
      comment:
        "Tests import entry points, their own tests/ helpers and the shared test-support/, never a module's internals, not even their own.",
      severity: 'error',
      from: { path: `${MODULE}tests/` },
      to: { path: INTERNALS, pathNot: '^src/$1/tests/' },
    },
    {
      name: 'tests-folder-is-private',
      comment: 'Nothing outside a tests/ folder imports one.',
      severity: 'error',
      from: { pathNot: TESTS },
      to: { path: TESTS },
    },
    {
      name: 'test-support-only-from-tests',
      comment:
        "test-support/ holds the tests' shared helpers and Node stand-ins; only a tests/ folder imports it.",
      severity: 'error',
      from: { pathNot: [TESTS, '^test-support/'] },
      to: { path: '^test-support/' },
    },
    {
      name: 'core-never-imports-features',
      comment: 'Dependencies run app -> features -> core.',
      severity: 'error',
      from: { path: '^src/core/' },
      to: { path: '^src/features/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'powersync-only-in-data-and-core-sync',
      comment:
        "Only data/ folders and core/sync import PowerSync's packages or its database module.",
      severity: 'error',
      from: { pathNot: '^src/(?:core/sync/|features/[^/]+/data/)' },
      to: { path: [POWERSYNC, '^src/core/sync/lib/db(?:\\.web)?\\.ts$'] },
    },
    {
      name: 'supabase-only-in-core-auth',
      severity: 'error',
      from: { pathNot: '^src/core/auth/' },
      to: { path: SUPABASE },
    },
    {
      name: 'data-only-from-hooks',
      comment:
        "Outside data/ itself, only a feature's hooks/ imports its data/ folder.",
      severity: 'error',
      from: {
        path: '^src/features/([^/]+)/',
        pathNot: '^src/features/[^/]+/(?:hooks|data)/',
      },
      to: { path: '^src/features/$1/data/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Type-only imports count: a type from a module's internals is still a deep import.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};

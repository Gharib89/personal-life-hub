import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DESTINATIONS, MODULE_SCREENS } from '../../dashboard';

// The routes are one-line re-exports, so their wiring is read from the source: AuthGate already keeps a signed-out
// User out, so signing in lands on `/`, the dashboard in the shell group.
const APP = fileURLToPath(new URL('../../../app/', import.meta.url));
const source = (file: string) => readFileSync(join(APP, file), 'utf8');

describe('the routes', () => {
  it('lands `/` on the dashboard inside the shell group, with no route outside it', () => {
    expect(source('(shell)/index.tsx')).toContain(
      "export { default } from '../../features/dashboard/DashboardScreen'",
    );
    expect(existsSync(join(APP, 'index.tsx'))).toBe(false);
  });

  it('lays the shell group out with the shell feature', () => {
    expect(source('(shell)/_layout.tsx')).toContain(
      "export { default } from '../../features/shell/ShellLayout'",
    );
  });

  it('has a screen in the shell group for every destination but Home: its feature own, else a placeholder', () => {
    expect(source('(shell)/tasks.tsx')).toContain(
      "export { default } from '../../features/tasks/TasksScreen'",
    );
    expect(source('(shell)/notes.tsx')).toContain(
      "export { default } from '../../features/notes/NotesScreen'",
    );
    for (const d of DESTINATIONS.filter(
      (d) => !['home', 'tasks', 'notes'].includes(d.key),
    ))
      expect(source(`(shell)/${d.key}.tsx`)).toContain(
        'features/shell/PlaceholderScreens',
      );
  });

  it('holds exactly one route file per destination, named after its href, and one per screen a Module opens, as the shell declares its screens by those names', () => {
    const files = readdirSync(join(APP, '(shell)'))
      .filter((f) => f !== '_layout.tsx')
      .map((f) => f.replace(/\.tsx$/, ''));
    const names = [
      ...DESTINATIONS.map((d) => (d.href === '/' ? 'index' : d.href.slice(1))),
      ...MODULE_SCREENS.map((s) => s.name),
    ];
    expect(files.sort()).toEqual(names.sort());
  });

  it('opens Prayer Times inside the shell group, so the top bar and tab bar stay with Home current', () => {
    expect(source('(shell)/prayer.tsx')).toContain(
      "export { default } from '../../features/prayer/PrayerTimesScreen'",
    );
    expect(existsSync(join(APP, 'prayer.tsx'))).toBe(false);
  });

  it('declares the shell group and Preferences on the root stack, so Preferences covers the whole shell', () => {
    const root = source('_layout.tsx');
    expect(root).toContain('<Stack.Screen name="(shell)" />');
    expect(root).toContain('<Stack.Screen name="preferences" />');
    expect(root).not.toContain('name="index"');
  });

  it('declares Saved Locations and onboarding on the root stack, each rendering its feature screen', () => {
    const root = source('_layout.tsx');
    expect(root).toContain('<Stack.Screen name="locations" />');
    expect(root).toContain('<Stack.Screen name="onboarding" />');
    expect(source('locations.tsx')).toContain(
      "export { default } from '../features/locations/LocationsScreen'",
    );
    expect(source('onboarding.tsx')).toContain(
      "export { default } from '../features/onboarding/OnboardingScreen'",
    );
  });
});

// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import DashboardScreen from '../DashboardScreen';
import { render } from '../../../../test-support/render';

const push = vi.hoisted(() => vi.fn());
vi.mock('expo-router', () => ({ useRouter: () => ({ push }) }));

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>>;

function Probe() {
  db = useDatabase();
  return null;
}

const KEYS = ['calendar', 'tasks', 'notes', 'weather', 'prayer_times'];
const MOBILE = JSON.stringify([
  { module: 'calendar', span: 1, rows: 2, hidden: true },
]);

// The screen renders into its own container; the Modules Sheet is a react-native-web Modal outside it.
const inDocument = (id: string) =>
  screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`) ??
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const press = (id: string) =>
  act(async () => {
    inDocument(id)?.click();
  });
// The Modules on the Layout, in the order they show.
const shownModules = () =>
  [
    ...screen.container.querySelectorAll<HTMLElement>(
      '[data-testid^="module-"]',
    ),
  ].map((el) => el.dataset.testid!.slice('module-'.length));
const layout = async (platform: string) =>
  db.get<{ items: string; version: number }>(
    'SELECT items, version FROM layouts WHERE platform = ?',
    [platform],
  );
const webItems = async () =>
  (JSON.parse((await layout('web')).items) as { module: string }[]).map(
    (i) => i.module,
  );
const sync = (sql: string, params: unknown[] = []) =>
  act(async () => {
    await db.execute(sql, params);
  });

beforeEach(async () => {
  screen = await render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        <DashboardScreen />
      </I18nProvider>
    </SyncProvider>,
  );
  await db.execute('DELETE FROM modules');
  await db.execute('DELETE FROM layouts');
  for (const key of KEYS)
    await db.execute(
      "INSERT INTO modules (id, module, enabled, settings, version) VALUES (?, ?, 1, '{}', 1)",
      [`m-${key}`, key],
    );
  await db.execute(
    "INSERT INTO layouts (id, platform, items, version) VALUES ('l-web', 'web', '[]', 1), ('l-mobile', 'mobile', ?, 1)",
    [MOBILE],
  );
  await vi.waitFor(() => expect(shownModules()).toHaveLength(5));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await screen.unmount();
});

describe('DashboardScreen', () => {
  it('hosts a placeholder for every enabled Module, in the default order, on the web Layout', () => {
    expect(shownModules()).toEqual(KEYS);
    expect(inDocument('module-weather')?.textContent).toContain('Weather');
    expect(inDocument('module-weather')?.textContent).toContain('Coming soon');
  });

  it("shows this platform's Layout: the mobile one hiding Calendar does not hide it in a browser", () => {
    expect(shownModules()).toContain('calendar');
  });

  it('moves, hides, adds back and resets on the web Layout only, leaving the mobile Layout as it was', async () => {
    await press('arrange');
    await press('later-calendar');
    await vi.waitFor(async () =>
      expect((await webItems()).slice(0, 2)).toEqual(['tasks', 'calendar']),
    );
    await vi.waitFor(() =>
      expect(shownModules().slice(0, 2)).toEqual(['tasks', 'calendar']),
    );

    await press('hide-notes');
    await vi.waitFor(() => expect(shownModules()).not.toContain('notes'));
    expect(inDocument('add-notes')).not.toBeNull();
    await press('add-notes');
    await vi.waitFor(() => expect(shownModules()).toContain('notes'));

    await press('reset');
    await vi.waitFor(async () =>
      expect((await layout('web')).items).toBe('[]'),
    );
    await vi.waitFor(() => expect(shownModules()).toEqual(KEYS));
    // Four writes, each bumping the local version the connector uploads as its base.
    expect((await layout('web')).version).toBe(5);
    expect(await layout('mobile')).toEqual({ items: MOBILE, version: 1 });
  });

  it('offers no move earlier on the first Module and no move later on the last', async () => {
    await press('arrange');
    const disabled = (id: string) =>
      inDocument(id)?.getAttribute('aria-disabled') === 'true';
    expect(disabled('earlier-calendar')).toBe(true);
    expect(disabled('later-calendar')).toBe(false);
    expect(disabled('earlier-prayer_times')).toBe(false);
    expect(disabled('later-prayer_times')).toBe(true);
  });

  it('keeps both of two arranging actions made before the first one shows', async () => {
    await press('arrange');
    await act(async () => {
      inDocument('later-calendar')?.click();
      inDocument('hide-notes')?.click();
    });
    await vi.waitFor(() =>
      expect(shownModules()).toEqual([
        'tasks',
        'calendar',
        'weather',
        'prayer_times',
      ]),
    );
    expect((await layout('web')).version).toBe(3);
  });

  it('removes a Module so that adding it back puts it last', async () => {
    await press('arrange');
    await press('remove-calendar');
    await vi.waitFor(() => expect(shownModules()).not.toContain('calendar'));
    await press('add-calendar');
    await vi.waitFor(() =>
      expect(shownModules()).toEqual([
        'tasks',
        'notes',
        'weather',
        'prayer_times',
        'calendar',
      ]),
    );
  });

  it('shows the arrangement a second device of the same platform synced down', async () => {
    await sync("UPDATE layouts SET items = ?, version = 2 WHERE id = 'l-web'", [
      JSON.stringify([
        { module: 'prayer_times', span: 4, rows: 2, hidden: false },
        { module: 'tasks', span: 1, rows: 2, hidden: true },
      ]),
    ]);
    await vi.waitFor(() =>
      expect(shownModules()).toEqual([
        'prayer_times',
        'calendar',
        'notes',
        'weather',
      ]),
    );
  });

  it('disables a Module for the whole account, which takes it off the Layout without offering to add it back', async () => {
    await press('modules');
    await press('enable-weather');
    await vi.waitFor(async () =>
      expect(
        (
          await db.get<{ enabled: number }>(
            "SELECT enabled FROM modules WHERE module = 'weather'",
          )
        ).enabled,
      ).toBe(0),
    );
    await vi.waitFor(() => expect(shownModules()).not.toContain('weather'));
    await press('arrange');
    expect(inDocument('add-weather')).toBeNull();
    // Disabling wrote the Module row, never either Layout.
    expect((await layout('web')).version).toBe(1);
  });

  it('shows a write that failed and keeps the Layout as it was', async () => {
    const execute = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(
      (sql: string, params?: unknown[]) =>
        sql.startsWith('UPDATE')
          ? Promise.reject(new Error('disk full'))
          : execute(sql, params),
    );
    await press('arrange');
    await press('later-calendar');
    await vi.waitFor(() =>
      expect(inDocument('dashboard-failed')?.textContent).toContain(
        'disk full',
      ),
    );
    expect(shownModules()).toEqual(KEYS);
  });

  it('opens Preferences', async () => {
    await press('open-preferences');
    expect(push).toHaveBeenCalledWith('/preferences');
  });
});

// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import DashboardScreen from '../DashboardScreen';
import { render } from '../../../../test-support/render';
import { setViewportWidth } from '../../../../test-support/viewport';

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
  // 09:00 UTC on Monday 7 December 2026. Only Date is fixed, so the database's own timers still run.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T09:00:00Z'));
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
  await db.execute('DELETE FROM preferences');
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
  // The database outlives each test, so the screen first renders the previous test's Preferences row (the
  // Arabic greeting test's included): wait until the deleted row has left the language before any test reads text.
  await vi.waitFor(() =>
    expect(screen.container.querySelector('[lang]')?.getAttribute('lang')).toBe(
      'en',
    ),
  );
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await setViewportWidth(0);
  await screen.unmount();
});

describe('DashboardScreen', () => {
  it('hosts a placeholder for every enabled Module, in the default order, on the web Layout', () => {
    expect(shownModules()).toEqual(KEYS);
    expect(inDocument('module-weather')?.textContent).toContain('Weather');
    expect(inDocument('module-weather')?.textContent).toContain('Coming soon');
  });

  it('hosts the Rates feature in the Rates Module, last by default, rather than a placeholder', async () => {
    await sync(
      "INSERT INTO modules (id, module, enabled, settings, version) VALUES ('m-rates', 'rates', 1, '{}', 1)",
    );
    await vi.waitFor(() => expect(shownModules()).toEqual([...KEYS, 'rates']));
    expect(inDocument('module-rates')?.textContent).toContain('Rates');
    expect(inDocument('module-rates')?.textContent).not.toContain(
      'Coming soon',
    );
    expect(inDocument('rates-unavailable')).not.toBeNull();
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
    await press('arrange');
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

  it('shows the Modules button only while arranging', async () => {
    expect(inDocument('modules')).toBeNull();
    await press('arrange');
    expect(inDocument('modules')).not.toBeNull();
    await press('arrange');
    expect(inDocument('modules')).toBeNull();
  });

  it("keeps each Module's box to its card's height, so the resize handle sits on the card, not the row", async () => {
    await press('arrange');
    // A grid row is as tall as its tallest card; a stretched box would put a shorter card's handle below it.
    for (const key of KEYS)
      expect(inDocument(`module-${key}`)?.style.alignSelf).toBe('flex-start');
  });
});

describe('DashboardScreen greeting header', () => {
  const seed = (name: string, zone = 'UTC', language = 'en') =>
    sync(
      'INSERT INTO preferences (id, display_name, time_zone, first_day_of_week, language, version) VALUES (?, ?, ?, 1, ?, 1)',
      ['p1', name, zone, language],
    );
  const greeting = () => inDocument('greeting')?.textContent;

  it('greets the User by name, with the date, in the morning', async () => {
    await seed('Sara');
    await vi.waitFor(() => expect(greeting()).toBe('Good morning, Sara'));
    expect(inDocument('date')?.textContent).toBe('Monday, December 7, 2026');
  });

  it('greets by the hour in the User time zone: afternoon at 13:00, evening at 18:00', async () => {
    await seed('Sara', 'Asia/Dubai');
    await vi.waitFor(() => expect(greeting()).toBe('Good afternoon, Sara'));
    await sync("UPDATE preferences SET time_zone = 'Asia/Tokyo'");
    await vi.waitFor(() => expect(greeting()).toBe('Good evening, Sara'));
  });

  it('greets without a name when the display name is empty', async () => {
    await seed('  ');
    // Wait on the greeting itself: the date reads the same as the previous test's, so it can match before
    // this test's row has rendered.
    await vi.waitFor(() => expect(greeting()).toBe('Good morning'));
    expect(inDocument('date')?.textContent).toBe('Monday, December 7, 2026');
  });

  it('greets in Arabic, right to left, with an Arabic date', async () => {
    await seed('Sara', 'UTC', 'ar');
    await vi.waitFor(() => expect(greeting()).toBe('صباح الخير، Sara'));
    expect(inDocument('date')?.textContent).toBe('الاثنين، ٧ ديسمبر ٢٠٢٦');
    expect(screen.container.querySelector('[dir]')?.getAttribute('dir')).toBe(
      'rtl',
    );
  });
});

describe('DashboardScreen controls by width', () => {
  const rows = ['create-calendar', 'create-tasks', 'create-notes'];

  it('from 768 px: Arrange has its label, and Add opens a menu of three disabled rows', async () => {
    await setViewportWidth(1280);
    expect(inDocument('arrange')?.textContent).toContain('Arrange');
    expect(inDocument('add')?.textContent).toContain('Add');
    expect(inDocument('add-chooser')).toBeNull();

    await press('add');
    expect(inDocument('add-chooser')).not.toBeNull();
    expect(document.querySelector('[role="menu"]')?.textContent).toContain(
      'Create',
    );
    expect(inDocument('sheet-close')).toBeNull();
    for (const id of rows) {
      expect(inDocument(id)?.getAttribute('aria-disabled')).toBe('true');
      expect(inDocument(id)?.textContent).toContain('Coming soon');
    }
    expect(inDocument('create-calendar')?.textContent).toContain('Event');
    expect(inDocument('create-tasks')?.textContent).toContain('Task');
    expect(inDocument('create-notes')?.textContent).toContain('Note');
  });

  it('below 768 px: Arrange is an icon, and Add is a floating button that opens a sheet', async () => {
    await setViewportWidth(390);
    expect(inDocument('arrange')?.textContent).toBe('');
    expect(inDocument('arrange')?.getAttribute('aria-label')).toBe('Arrange');
    // Beside the range, with no spacer pushing it to the row end.
    expect(inDocument('range')?.nextElementSibling).toBe(inDocument('arrange'));
    expect(inDocument('add')?.textContent).toBe('');
    expect(inDocument('add')?.getAttribute('aria-label')).toBe('Add');

    await press('add');
    expect(inDocument('sheet-close')).not.toBeNull();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    for (const id of rows)
      expect(inDocument(id)?.getAttribute('aria-disabled')).toBe('true');
  });

  it('leaves a disabled Module out of the Add chooser', async () => {
    await sync("UPDATE modules SET enabled = 0 WHERE module = 'calendar'");
    await setViewportWidth(1280);
    await vi.waitFor(() => expect(shownModules()).not.toContain('calendar'));
    await press('add');
    // The menu draws once Add is measured.
    await vi.waitFor(() => expect(inDocument('create-tasks')).not.toBeNull());
    expect(inDocument('create-calendar')).toBeNull();
  });
});

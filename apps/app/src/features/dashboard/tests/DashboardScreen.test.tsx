// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { ToastProvider } from '../../../core/ui';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import DashboardScreen from '../DashboardScreen';
import { device } from '../../../../test-support/expo-location';
import { render } from '../../../../test-support/render';
import { setViewportWidth } from '../../../../test-support/viewport';

// expo-router cannot load on Node; the set-a-location card only pushes the Saved Locations screen.
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => router }));

// A write and the reactive read that follows it take longer than vi.waitFor's default second when the suite's
// workers load the machine together.
const eventually = (check: () => unknown) =>
  vi.waitFor(check, { timeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });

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
// An arranging step: open the Module's menu (drawn once its button is measured), then press the item.
const step = async (module: string, item: string) => {
  await press(`menu-${module}`);
  await eventually(() =>
    expect(inDocument(`${item}-${module}`)).not.toBeNull(),
  );
  await press(`${item}-${module}`);
};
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
        <ToastProvider>
          <Probe />
          <DashboardScreen />
        </ToastProvider>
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
  await eventually(() => expect(shownModules()).toHaveLength(5));
  // The database outlives each test, so the screen first renders the previous test's Preferences row (the
  // Arabic greeting test's included): wait until the deleted row has left the language before any test reads text.
  await eventually(() =>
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
    await step('calendar', 'later');
    await eventually(async () =>
      expect((await webItems()).slice(0, 2)).toEqual(['tasks', 'calendar']),
    );
    await eventually(() =>
      expect(shownModules().slice(0, 2)).toEqual(['tasks', 'calendar']),
    );

    await step('notes', 'hide');
    await eventually(() => expect(shownModules()).not.toContain('notes'));
    expect(inDocument('add-notes')).not.toBeNull();
    await press('add-notes');
    await eventually(() => expect(shownModules()).toContain('notes'));

    await press('reset');
    await eventually(async () =>
      expect((await layout('web')).items).toBe('[]'),
    );
    await eventually(() => expect(shownModules()).toEqual(KEYS));
    // Four writes, each bumping the local version the connector uploads as its base.
    expect((await layout('web')).version).toBe(5);
    expect(await layout('mobile')).toEqual({ items: MOBILE, version: 1 });
  });

  it('offers no move earlier on the first Module and no move later on the last', async () => {
    await press('arrange');
    const disabled = (id: string) =>
      inDocument(id)?.getAttribute('aria-disabled') === 'true';
    const opened = async (module: string) => {
      await press(`menu-${module}`);
      await eventually(() =>
        expect(inDocument(`earlier-${module}`)).not.toBeNull(),
      );
    };
    await opened('calendar');
    expect(disabled('earlier-calendar')).toBe(true);
    expect(disabled('later-calendar')).toBe(false);
    await press('menu-scrim');
    await opened('prayer_times');
    expect(disabled('earlier-prayer_times')).toBe(false);
    expect(disabled('later-prayer_times')).toBe(true);
  });

  it('keeps both of two arranging actions made before the first one shows', async () => {
    await press('arrange');
    await step('calendar', 'later');
    await step('notes', 'hide');
    await eventually(() =>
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
    await step('calendar', 'remove');
    await eventually(() => expect(shownModules()).not.toContain('calendar'));
    await press('add-calendar');
    await eventually(() =>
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
    await eventually(() =>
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
    await eventually(async () =>
      expect(
        (
          await db.get<{ enabled: number }>(
            "SELECT enabled FROM modules WHERE module = 'weather'",
          )
        ).enabled,
      ).toBe(0),
    );
    await eventually(() => expect(shownModules()).not.toContain('weather'));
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
    await step('calendar', 'later');
    await eventually(() =>
      expect(
        screen.container.querySelector('[role="alert"]')?.textContent,
      ).toContain("Couldn't save the change: disk full"),
    );
    expect(shownModules()).toEqual(KEYS);
  });

  it('shows the Modules button only while arranging', async () => {
    expect(inDocument('modules')).toBeNull();
    await press('arrange');
    expect(inDocument('modules')).not.toBeNull();
    await press('done');
    expect(inDocument('modules')).toBeNull();
  });

  it('swaps the toolbar on a phone for a badge and Done, the full hint under them and Reset below the Layout', async () => {
    expect(inDocument('reset')).toBeNull();
    expect(inDocument('arrange-mode')).toBeNull();
    await press('arrange');
    expect(inDocument('arrange-mode')?.textContent).toBe('Arrange mode');
    expect(inDocument('arrange-hint')?.textContent).toBe(
      'Web Layout. Drag a Module by its handle, or use its menu to move, resize, hide or remove it.',
    );
    expect(inDocument('reset')?.textContent).toContain('Reset to default');
    expect(
      inDocument('layout')!.compareDocumentPosition(inDocument('reset')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(inDocument('done')?.textContent).toContain('Done');
    expect(inDocument('range')).toBeNull();
    expect(inDocument('arrange')).toBeNull();
    await press('done');
    expect(inDocument('arrange-mode')).toBeNull();
    expect(inDocument('arrange')).not.toBeNull();
  });

  it('lists the hidden Modules under Not on this Layout, one row each with an Add button', async () => {
    await press('arrange');
    expect(inDocument('hidden-heading')).toBeNull();
    await step('notes', 'hide');
    await eventually(() =>
      expect(inDocument('hidden-heading')?.textContent).toBe(
        'Not on this Layout',
      ),
    );
    expect(inDocument('add-notes')?.textContent).toContain('Add Notes');
  });

  it("opens a menu titled with the Module's name that lists every step, Remove last", async () => {
    // On one column a Module cannot get wider, so the step would write nothing.
    await setViewportWidth(1280);
    await press('arrange');
    await press('menu-tasks');
    await eventually(() => expect(inDocument('remove-tasks')).not.toBeNull());
    const panel = document.querySelector('[data-testid="menu-panel"]');
    expect(panel?.getAttribute('aria-label')).toBe('Tasks');
    expect(
      [...(panel?.querySelectorAll('[data-testid$="-tasks"]') ?? [])].map(
        (el) => el.getAttribute('data-testid'),
      ),
    ).toEqual(
      [
        'earlier',
        'later',
        'wider',
        'narrower',
        'taller',
        'shorter',
        'hide',
        'remove',
      ].map((item) => `${item}-tasks`),
    );
    // Remove is the one destructive choice, so only its label takes the danger colour (DESIGN.md, Menu).
    const labelColour = (id: string) =>
      getComputedStyle(
        [...(inDocument(id)?.querySelectorAll('*') ?? [])].find(
          (el) => el.children.length === 0,
        ) as Element,
      ).color;
    expect(labelColour('remove-tasks')).not.toBe(labelColour('hide-tasks'));
    expect(inDocument('menu-tasks')?.getAttribute('aria-expanded')).toBe(
      'true',
    );
    await press('wider-tasks');
    await eventually(async () =>
      expect(
        (JSON.parse((await layout('web')).items) as { module: string }[]).some(
          (i) => i.module === 'tasks',
        ),
      ).toBe(true),
    );
  });

  it('gives a placeholder Module a Coming soon badge and a one-line description', async () => {
    expect(inDocument('module-calendar')?.textContent).toContain('Coming soon');
    expect(inDocument('module-calendar')?.textContent).toContain(
      "Today's Events from the hub and your Connected Accounts.",
    );
    expect(inDocument('module-notes')?.textContent).toContain(
      'Your pinned and most recent Notes.',
    );
    // The Tasks Module has a body, so no badge.
    expect(inDocument('module-tasks')?.textContent).not.toContain(
      'Coming soon',
    );
  });

  it('shows the Default Location by name in the Weather and Prayer Times descriptions', async () => {
    await sync(
      `INSERT INTO saved_locations (id, user_id, name, place, country, country_code, latitude, longitude, time_zone, version)
       VALUES ('home', 'u1', 'Home', 'Nasr City', 'Egypt', 'EG', 30.06, 31.33, 'Africa/Cairo', 1)`,
    );
    await sync(
      "INSERT INTO preferences (id, time_zone, default_location_id, version) VALUES ('u1', 'UTC', 'home', 1)",
    );
    await eventually(() =>
      expect(inDocument('module-weather')?.textContent).toContain(
        'Home now, and the hours ahead.',
      ),
    );
    // The Prayer Times Module has a body now: it names the Default Location and its method.
    await eventually(() =>
      expect(inDocument('module-prayer_times')?.textContent).toContain(
        'Nasr City, Egypt',
      ),
    );
    await sync('DELETE FROM saved_locations');
  });

  it('says the Weather and Prayer Times line waits for a Default Location the User has not got yet', async () => {
    await sync(
      `INSERT INTO saved_locations (id, user_id, name, place, country, country_code, latitude, longitude, time_zone, version)
       VALUES ('home', 'u1', 'Home', 'Nasr City', 'Egypt', 'EG', 30.06, 31.33, 'Africa/Cairo', 1)`,
    );
    await eventually(() =>
      expect(inDocument('module-weather')?.textContent).toContain(
        'Waiting for your Default Location.',
      ),
    );
    expect(inDocument('module-prayer_times')?.textContent).toContain(
      'Waiting for your Default Location.',
    );
    await sync('DELETE FROM saved_locations');
  });

  it('shows a banner above the grid while the first sync has not delivered the Layout', async () => {
    await sync('DELETE FROM layouts');
    await eventually(() => expect(inDocument('layout')).toBeNull());
    expect(inDocument('waiting')?.getAttribute('role')).toBe('status');
    expect(inDocument('waiting')?.textContent).toContain(
      'Waiting for the first sync...',
    );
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
    await eventually(() => expect(greeting()).toBe('Good morning, Sara'));
    expect(inDocument('date')?.textContent).toBe('Monday, December 7, 2026');
  });

  it('greets by the hour in the User time zone: afternoon at 13:00, evening at 18:00', async () => {
    await seed('Sara', 'Asia/Dubai');
    await eventually(() => expect(greeting()).toBe('Good afternoon, Sara'));
    await sync("UPDATE preferences SET time_zone = 'Asia/Tokyo'");
    await eventually(() => expect(greeting()).toBe('Good evening, Sara'));
  });

  it('greets without a name when the display name is empty', async () => {
    await seed('  ');
    // Wait on the greeting itself: the date reads the same as the previous test's, so it can match before
    // this test's row has rendered.
    await eventually(() => expect(greeting()).toBe('Good morning'));
    expect(inDocument('date')?.textContent).toBe('Monday, December 7, 2026');
  });

  it('greets in Arabic, right to left, with an Arabic date', async () => {
    await seed('Sara', 'UTC', 'ar');
    await eventually(() => expect(greeting()).toBe('صباح الخير، Sara'));
    expect(inDocument('date')?.textContent).toBe('الاثنين، ٧ ديسمبر ٢٠٢٦');
    expect(screen.container.querySelector('[dir]')?.getAttribute('dir')).toBe(
      'rtl',
    );
  });
});

describe('DashboardScreen controls by width', () => {
  const rows = ['create-calendar', 'create-tasks', 'create-notes'];

  it('from 768 px: Arrange has its label, and Add opens a menu with Task enabled and Event and Note coming soon', async () => {
    await setViewportWidth(1280);
    expect(inDocument('arrange')?.textContent).toContain('Arrange');
    expect(inDocument('add')?.textContent).toContain('Add');
    expect(inDocument('add-chooser')).toBeNull();

    await press('add');
    // The menu draws once Add is measured.
    await eventually(() => expect(inDocument('add-chooser')).not.toBeNull());
    expect(
      document.querySelector('[data-testid="menu-panel"]')?.textContent,
    ).toContain('Create');
    expect(inDocument('sheet-close')).toBeNull();
    for (const id of ['create-calendar', 'create-notes']) {
      expect(inDocument(id)?.getAttribute('aria-disabled')).toBe('true');
      expect(inDocument(id)?.textContent).toContain('Coming soon');
    }
    expect(inDocument('create-tasks')?.getAttribute('aria-disabled')).toBe(
      null,
    );
    expect(inDocument('create-calendar')?.textContent).toContain('Event');
    expect(inDocument('create-tasks')?.textContent).toContain('Task');
    expect(inDocument('create-notes')?.textContent).toContain('Note');
  });

  it('below 768 px: Arrange keeps its label, and Add is a floating button that opens a sheet', async () => {
    await setViewportWidth(390);
    expect(inDocument('arrange')?.textContent).toContain('Arrange');
    expect(inDocument('add')?.textContent).toBe('');
    expect(inDocument('add')?.getAttribute('aria-label')).toBe('Add');

    await press('add');
    expect(inDocument('sheet-close')).not.toBeNull();
    expect(document.querySelector('[data-testid="menu-panel"]')).toBeNull();
    for (const id of ['create-calendar', 'create-notes'])
      expect(inDocument(id)?.getAttribute('aria-disabled')).toBe('true');
    expect(inDocument('create-tasks')?.getAttribute('aria-disabled')).toBe(
      null,
    );
  });

  it('hides the floating Add while arranging, and brings it back on Done', async () => {
    await setViewportWidth(390);
    expect(inDocument('add')).not.toBeNull();
    await press('arrange');
    expect(inDocument('add')).toBeNull();
    await press('done');
    expect(inDocument('add')).not.toBeNull();
  });

  it('opens the Task editor for a new Task from Add > Task, in the Default Task List and due today', async () => {
    await setViewportWidth(1280);
    await sync(
      "INSERT INTO task_lists (id, name, position, version) VALUES ('l1', 'Inbox', 0, 1)",
    );
    await sync(
      "INSERT INTO preferences (id, time_zone, default_task_list_id, version) VALUES ('p1', 'UTC', 'l1', 1)",
    );
    await press('add');
    await eventually(() => expect(inDocument('create-tasks')).not.toBeNull());
    // The Default Task List arrives with the Preferences.
    await eventually(async () => {
      await press('create-tasks');
      expect(inDocument('task-editor-title')).not.toBeNull();
    });
    // The DatePicker is a button naming the day it shows.
    expect(inDocument('task-editor-due-date')?.getAttribute('aria-label')).toBe(
      'Due date: Mon 7 Dec',
    );
    expect(inDocument('subtask-new')).toBeNull();
    await sync('DELETE FROM task_lists');
  });

  it('leaves a disabled Module out of the Add chooser', async () => {
    await sync("UPDATE modules SET enabled = 0 WHERE module = 'calendar'");
    await setViewportWidth(1280);
    await eventually(() => expect(shownModules()).not.toContain('calendar'));
    await press('add');
    // The menu draws once Add is measured.
    await eventually(() => expect(inDocument('create-tasks')).not.toBeNull());
    expect(inDocument('create-calendar')).toBeNull();
  });
});

describe('DashboardScreen and Saved Locations', () => {
  const preferences = (defaultLocation: string | null) =>
    sync(
      'INSERT INTO preferences (id, time_zone, default_location_id, version) VALUES (?, ?, ?, 1)',
      ['u1', 'Africa/Cairo', defaultLocation],
    );
  const savedLocations = () =>
    sync(
      `INSERT INTO saved_locations (id, user_id, name, place, country, country_code, latitude, longitude, time_zone, version)
       VALUES ('home', 'u1', 'Home', 'Nasr City', 'Egypt', 'EG', 30.06, 31.33, 'Africa/Cairo', 1)`,
    );
  const makeHomeDefault = () =>
    sync("UPDATE preferences SET default_location_id = 'home' WHERE id = 'u1'");

  beforeEach(async () => {
    device.reset();
    await db.execute('DELETE FROM saved_locations');
  });

  it('shows the set-a-location card in the Modules that need a place until there is a Saved Location, before the Default arrives', async () => {
    await preferences(null);
    await eventually(() =>
      expect(inDocument('set-location-weather')).not.toBeNull(),
    );
    expect(inDocument('set-location-prayer_times')).not.toBeNull();
    expect(inDocument('set-location-calendar')).toBeNull();
    await press('set-location-weather-button');
    expect(router.push).toHaveBeenCalledWith('/locations');

    // Saved on this device: the backend's Default fill has not come down yet.
    await savedLocations();
    await eventually(() =>
      expect(inDocument('set-location-weather')).toBeNull(),
    );
    expect(inDocument('set-location-prayer_times')).toBeNull();
  });

  it("states in each place-using Module's settings which Saved Location it reads", async () => {
    await preferences(null);
    await press('arrange');
    await press('modules');
    await eventually(() =>
      expect(inDocument('reads-prayer_times')?.textContent).toBe(
        'Reads the Default Location, once one is set',
      ),
    );
    expect(inDocument('reads-weather')?.textContent).toBe(
      'Reads every Saved Location',
    );
    expect(inDocument('reads-calendar')).toBeNull();

    await savedLocations();
    await makeHomeDefault();
    await eventually(() =>
      expect(inDocument('reads-prayer_times')?.textContent).toBe(
        'Reads the Default Location: Home',
      ),
    );
  });

  it('BR-23: withdrawing location permission leaves every Module working on Saved Locations', async () => {
    await savedLocations();
    await preferences('home');
    // What the dashboard shows, its Modules sheet included, on Saved Locations.
    const seen = async () => {
      await eventually(() => expect(shownModules()).toHaveLength(5));
      await press('arrange');
      await press('modules');
      await eventually(() =>
        expect(inDocument('reads-prayer_times')?.textContent).toBe(
          'Reads the Default Location: Home',
        ),
      );
      return {
        modules: shownModules(),
        setLocationCards: document.querySelectorAll(
          '[data-testid^="set-location-"]',
        ).length,
        weather: inDocument('reads-weather')?.textContent,
        prayerTimes: inDocument('reads-prayer_times')?.textContent,
      };
    };

    device.granted = true;
    const granted = await seen();
    await screen.unmount();
    device.granted = false;
    screen = await render(
      <SyncProvider>
        <I18nProvider>
          <ToastProvider>
            <Probe />
            <DashboardScreen />
          </ToastProvider>
        </I18nProvider>
      </SyncProvider>,
    );
    const withdrawn = await seen();

    expect(withdrawn).toEqual(granted);
    expect(withdrawn.setLocationCards).toBe(0);
    // No Module reads the position or even the permission: only Use my position does (ADR 0003).
    expect(device.calls).toEqual([]);
  });
});

// @vitest-environment happy-dom
import { act } from 'react';
import { Alert, Dimensions, I18nManager, Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import { ToastProvider } from '../../../core/ui';
import PreferencesScreen from '../PreferencesScreen';
import { render } from '../../../../test-support/render';

const reloadAppAsync = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('expo', () => ({ reloadAppAsync }));
// expo-router cannot load on Node; the screen only goes back, to Home when there is nowhere to go back to, or on.
const router = vi.hoisted(() => ({
  canGoBack: vi.fn(() => true),
  back: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock('expo-router', () => ({ useRouter: () => router }));
// Sign-out needs a signed-in Supabase session, which these tests do not have; the rest of core/auth runs.
const signOut = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../../../core/auth', async (original) => ({
  ...(await original<typeof import('../../../core/auth')>()),
  signOut,
}));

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

const byTestId = (id: string) =>
  screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
// The Sheet is a react-native-web Modal, which renders outside the screen's container.
const inDocument = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
// The Toast is the screen's one alert; its action is the button inside it.
const toast = () =>
  screen.container.querySelector<HTMLElement>('[role="alert"]');
const toastAction = () =>
  toast()?.querySelector<HTMLElement>('[role="button"]') ?? null;
const input = (id: string) => byTestId(id) as HTMLInputElement;
const button = (name: string) =>
  [...screen.container.querySelectorAll<HTMLElement>('[role="button"]')].find(
    (el) => el.textContent === name || el.getAttribute('aria-label') === name,
  ) ?? null;
const press = (el: HTMLElement | null) =>
  act(async () => {
    el?.click();
  });
// A section in the list; on a phone its row's text runs on into the section's summary.
const openSection = (label: string) =>
  press(
    [
      ...byTestId('settings-list')!.querySelectorAll<HTMLElement>(
        '[role="button"]',
      ),
    ].find((el) => el.textContent?.startsWith(label)) ?? null,
  );
const choose = async (select: string, value: string) => {
  await press(byTestId(select));
  await press(byTestId(`${select}-option-${value}`));
};
const optionLabels = (select: string) =>
  [
    ...screen.container.querySelectorAll<HTMLElement>(
      `[data-testid^="${select}-option-"]`,
    ),
  ].map((el) => el.textContent);
// A row's Save status: Saved, or Not saved with its Try again.
const status = (row: string) =>
  byTestId(row)?.querySelector<HTMLElement>('[role="status"]')?.textContent ??
  null;
const column = async <T,>(name: string) =>
  (await db.get<Record<string, T>>(`SELECT ${name} FROM preferences`))[name];

// Types into a react-native-web TextInput the way the browser does, so React's onChange sees it.
async function typeInto(el: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  await act(async () => {
    setValue?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
// Leaving a text field is what saves it. React hears a blur as the focusout it bubbles.
const leave = (el: HTMLInputElement) =>
  act(async () => {
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  });

const mount = () =>
  render(
    <SyncProvider>
      <I18nProvider>
        <ToastProvider>
          <Probe />
          <PreferencesScreen />
        </ToastProvider>
      </I18nProvider>
    </SyncProvider>,
  );

const atWidth = (width: number) =>
  vi
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width, height: 900, scale: 1, fontScale: 1 });

beforeEach(async () => {
  // Noon in Cairo on Monday 7 December 2026, which Umm al-Qura counts as 27 Jumada II 1448. Only Date is
  // fixed, so the database's own timers still run.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00Z'));
  atWidth(1280);
  screen = await mount();
  await db.execute('DELETE FROM preferences');
  await db.execute('DELETE FROM task_lists');
  await db.execute(
    "INSERT INTO preferences (id, display_name, time_zone, first_day_of_week, version) VALUES ('p1', 'Ann', 'UTC', 1, 1)",
  );
  // Mount again on the fresh row: the first mount's reactive query can still deliver the DELETE's empty result
  // and the INSERT's row after the wait below has passed on the last test's row, and that remounts Settings
  // (keyed by the row's id) and closes whatever section the test opened.
  await screen.unmount();
  screen = await mount();
  // From 1024 px the first section, Profile, shows beside the list.
  await eventually(() => expect(input('display-name')?.value).toBe('Ann'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  router.back.mockClear();
  router.replace.mockClear();
  router.push.mockClear();
  signOut.mockClear();
  vi.useRealTimers();
  await screen.unmount();
});

// A change to the local row, as a download or another screen would make it.
const changeRow = (sql: string) =>
  act(async () => {
    await db.execute(sql);
  });

// Fails only the local write's UPDATE (the one statement `localWrite` in core/sync runs), so the screen's
// reactive query keeps reading the real store.
function failWrites(error: Error) {
  const execute = db.execute.bind(db);
  return vi
    .spyOn(db, 'execute')
    .mockImplementation((sql: string, params?: unknown[]) =>
      sql.startsWith('UPDATE') ? Promise.reject(error) : execute(sql, params),
    );
}

describe('PreferencesScreen header', () => {
  afterEach(() => router.canGoBack.mockReturnValue(true));

  it('shows the title beside an icon-only Back button', () => {
    expect(byTestId('back')?.getAttribute('aria-label')).toBe('Back');
    expect(byTestId('back')?.textContent).toBe('');
    expect(screen.container.textContent).toContain('Preferences');
  });

  it('goes back to the screen it came from', async () => {
    await press(byTestId('back'));
    expect(router.back).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('replaces itself with Home when there is nothing to go back to, so no hidden copy stays under Home', async () => {
    router.canGoBack.mockReturnValue(false);
    await press(byTestId('back'));
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('PreferencesScreen sections', () => {
  const SECTIONS = [
    'Profile',
    'Language and region',
    'Units and money',
    'Tasks',
    'AI assistance',
    'Account',
    'About',
  ];

  it('on desktop lists the seven sections beside the chosen one, Profile first', async () => {
    const list = byTestId('settings-list');
    expect(
      [...list!.querySelectorAll('[role="button"]')].map(
        (el) => el.textContent,
      ),
    ).toEqual(SECTIONS);
    expect(button('Profile')?.getAttribute('aria-current')).toBe('page');
    expect(screen.container.textContent).toContain(
      'Changes save as you make them.',
    );

    await openSection('Units and money');
    expect(byTestId('unit')).not.toBeNull();
    expect(byTestId('display-name')).toBeNull();
  });

  it("on desktop heads the chosen section's page one level under the screen's title", () => {
    const headings = [
      ...screen.container.querySelectorAll<HTMLElement>('[role="heading"]'),
    ].map((el) => [el.textContent, el.getAttribute('aria-level')]);
    expect(headings).toEqual([
      ['Preferences', '1'],
      ['Profile', '2'],
      ['You', '2'],
    ]);
  });

  it('shows the greeting Home makes with the display name', () => {
    expect(byTestId('row-display-name')?.textContent).toContain(
      'Home greets you with it: "Good morning, Ann".',
    );
  });

  it('on a phone lists the sections with a summary of each, and opens one alone with its own Back to the list', async () => {
    await screen.unmount();
    atWidth(390);
    screen = await mount();
    await eventually(() =>
      expect(byTestId('settings-list')?.textContent).toContain(
        'English · UTC · Hijri dates off',
      ),
    );
    const list = byTestId('settings-list')!.textContent;
    expect(list).toContain('ProfileAnn');
    expect(list).toContain('AI assistanceOff');
    expect(list).toContain('AboutVersion 1.0.0 · ');

    await openSection('Language and region');
    expect(byTestId('settings-list')).toBeNull();
    expect(byTestId('language')).not.toBeNull();

    // Back from a section returns to the list, not out of Preferences.
    await press(byTestId('back'));
    expect(byTestId('settings-list')).not.toBeNull();
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('PreferencesScreen saves each change as it is made', () => {
  it('saves a chosen value at once and shows Saved beside it', async () => {
    await openSection('Language and region');
    await choose('first-day', '6');

    await eventually(async () =>
      expect(await column('first_day_of_week')).toBe(6),
    );
    await eventually(() => expect(status('row-first-day')).toBe('Saved'));
    expect(byTestId('save')).toBeNull();
  });

  it('saves a text field when the User leaves it', async () => {
    await typeInto(input('display-name'), 'Alice');
    expect(await column('display_name')).toBe('Ann');

    await leave(input('display-name'));
    await eventually(async () =>
      expect(await column('display_name')).toBe('Alice'),
    );
    await eventually(() => expect(status('row-display-name')).toBe('Saved'));
  });

  // #90: a save that wrote every field from the draft sent back the time zone as it was at the first keystroke,
  // undoing the other device's change.
  it("uploads only the edited field, keeping another device's change that landed meanwhile", async () => {
    await typeInto(input('display-name'), 'Alice');
    await changeRow(
      "UPDATE preferences SET time_zone = 'Asia/Tokyo', version = 2",
    );
    // That change came down from the server: nothing of it is queued for upload.
    for (
      let tx = await db.getNextCrudTransaction();
      tx;
      tx = await db.getNextCrudTransaction()
    )
      await tx.complete();

    await leave(input('display-name'));

    await eventually(async () => expect(await column('version')).toBe(3));
    const tx = await db.getNextCrudTransaction();
    expect(tx?.crud.map((e) => e.opData)).toEqual([
      { display_name: 'Alice', version: 3 },
    ]);
    expect(await column('time_zone')).toBe('Asia/Tokyo');
  });

  it('shows a failed save in a Toast and as Not saved beside the value, until Try again saves it', async () => {
    const write = failWrites(new Error('disk full'));
    await typeInto(input('display-name'), 'Alice');
    await leave(input('display-name'));

    await eventually(() =>
      expect(toast()?.textContent).toContain(
        "Couldn't save the change: disk full",
      ),
    );
    expect(toast()?.textContent).toContain('Try again');
    expect(status('row-display-name')).toBe('Not savedTry again');
    // The value stays as the User left it, for the retry.
    expect(input('display-name').value).toBe('Alice');

    write.mockRestore();
    const retry = [
      ...byTestId('row-display-name')!.querySelectorAll<HTMLElement>(
        '[role="button"]',
      ),
    ].find((el) => el.textContent === 'Try again');
    await press(retry!);

    await eventually(async () =>
      expect(await column('display_name')).toBe('Alice'),
    );
    await eventually(() => expect(status('row-display-name')).toBe('Saved'));
  });

  it('saves a text field once when Enter and then the blur it causes both leave it', async () => {
    const execute = vi.spyOn(db, 'execute');
    const updates = () =>
      execute.mock.calls.filter(([sql]) => sql.startsWith('UPDATE')).length;
    await typeInto(input('display-name'), 'Alice');
    await act(async () => {
      input('display-name').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
    });
    await leave(input('display-name'));

    await eventually(async () =>
      expect(await column('display_name')).toBe('Alice'),
    );
    expect(updates()).toBe(1);
  });

  it('drops Not saved when the field is typed back to its saved value, and its old Try again then does nothing', async () => {
    const write = failWrites(new Error('disk full'));
    await typeInto(input('display-name'), 'Alice');
    await leave(input('display-name'));
    await eventually(() =>
      expect(status('row-display-name')).toBe('Not savedTry again'),
    );

    write.mockRestore();
    await typeInto(input('display-name'), 'Ann');
    await leave(input('display-name'));
    await eventually(() => expect(status('row-display-name')).toBeNull());

    await press(toastAction());
    expect(await column('display_name')).toBe('Ann');
    expect(input('display-name').value).toBe('Ann');
  });

  it('keeps the saved value when it is typed back while other text is still saving', async () => {
    // Holds every local write until released, so the first save is still on its way when the field is left again.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const execute = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(
      async (sql: string, params?: unknown[]) => {
        if (sql.startsWith('UPDATE')) await held;
        return execute(sql, params);
      },
    );
    await typeInto(input('display-name'), 'Alice');
    await leave(input('display-name'));
    await typeInto(input('display-name'), 'Ann');
    await leave(input('display-name'));

    release();
    await eventually(() => expect(status('row-display-name')).toBe('Saved'));
    expect(await column('display_name')).toBe('Ann');
  });

  it('retries the failed change from the Toast too', async () => {
    const write = failWrites(new Error('disk full'));
    await openSection('Units and money');
    await choose('unit', 'fahrenheit');
    await eventually(() => expect(toastAction()).not.toBeNull());

    write.mockRestore();
    await press(toastAction());
    await eventually(async () =>
      expect(await column('temperature_unit')).toBe('fahrenheit'),
    );
    await eventually(() => expect(status('row-unit')).toBe('Saved'));
  });
});

describe('PreferencesScreen Hijri Adjustment', () => {
  beforeEach(async () => {
    await changeRow('UPDATE preferences SET hijri_display = 1');
    await openSection('Language and region');
    await eventually(() => expect(byTestId('hijri-adjustment')).not.toBeNull());
  });

  it('offers two days either way, and saves the choice', async () => {
    await press(byTestId('hijri-adjustment'));
    expect(optionLabels('hijri-adjustment')).toEqual([
      '-2 days',
      '-1 day',
      'None',
      '+1 day',
      '+2 days',
    ]);
    await press(byTestId('hijri-adjustment-option-2'));
    await eventually(async () =>
      expect(await column('hijri_adjustment')).toBe(2),
    );
  });

  it('shows today gregorian then hijri, shifted by the Hijri Adjustment, under the switch', async () => {
    await changeRow(
      "UPDATE preferences SET time_zone = 'Africa/Cairo', hijri_adjustment = 1",
    );
    await eventually(() =>
      expect(byTestId('row-hijri')?.textContent).toContain(
        'Dates read gregorian, then hijri: Monday, December 7, 2026 · Jumada II 28, 1448 AH.',
      ),
    );
  });

  it('hides the Hijri Adjustment while hijri dates are off', async () => {
    await press(byTestId('hijri'));
    await eventually(() => expect(byTestId('hijri-adjustment')).toBeNull());
    await eventually(async () => expect(await column('hijri_display')).toBe(0));
  });
});

describe('PreferencesScreen Account', () => {
  beforeEach(() => openSection('Account'));

  it('shows Connected Accounts, Privacy View, Export and Account Deletion as Coming soon, with nothing to press', () => {
    for (const row of [
      'row-connected-accounts',
      'row-privacy-view',
      'row-export',
      'row-delete-account',
    ]) {
      expect(byTestId(row)?.textContent).toContain('Coming soon');
      expect(byTestId(row)?.querySelector('[role="button"]')).toBeNull();
    }
  });

  it('keeps Sign out', async () => {
    expect(byTestId('sign-out')?.textContent).toBe('Sign out');
    await press(byTestId('sign-out'));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('says in a Toast when signing out fails, as it does offline', async () => {
    signOut.mockRejectedValueOnce(new Error('offline'));
    await press(byTestId('sign-out'));
    await eventually(() =>
      expect(toast()?.textContent).toContain("Couldn't sign out: offline"),
    );
  });
});

describe('PreferencesScreen About', () => {
  it('shows the app version and the sync status', async () => {
    await openSection('About');
    expect(byTestId('row-version')?.textContent).toContain('1.0.0');
    expect(byTestId('row-sync')?.textContent).toMatch(
      /Sync(connected|connecting|offline|uploading)/,
    );
  });
});

describe('PreferencesScreen AI assistance', () => {
  const aiSwitch = () => byTestId('ai-switch');
  const aiEnabled = () => column<number | null>('ai_enabled');
  // happy-dom runs no CSS animation, so the Modal's closing slide never ends: end it the way the browser would.
  async function disclosureClosed() {
    for (let el = inDocument('ai-disclosure'); el; el = el.parentElement)
      await act(async () => {
        // React listens at the root, so the event bubbles; the Modal acts only on its own element's.
        el?.dispatchEvent(new Event('animationend', { bubbles: true }));
      });
    return inDocument('ai-disclosure') === null;
  }

  beforeEach(async () => {
    await openSection('AI assistance');
    await eventually(() =>
      expect(aiSwitch()?.getAttribute('aria-checked')).toBe('false'),
    );
  });

  it('shows AI off for a row that has never set it, and what turning it on does', () => {
    expect(byTestId('row-ai')?.textContent).toContain(
      'Off. Every Module still works without it.',
    );
    expect(screen.container.textContent).toContain(
      'Nothing leaves your account until you agree.',
    );
  });

  it('shows the disclosure before turning AI on, and saves nothing until it is accepted', async () => {
    await press(aiSwitch());

    const disclosure = inDocument('ai-disclosure');
    expect(disclosure?.textContent).toContain('Anthropic');
    expect(disclosure?.textContent).toContain('90 days');
    expect(await aiEnabled()).toBeNull();

    await press(inDocument('ai-turn-on'));

    await eventually(async () => expect(await aiEnabled()).toBe(1));
    await eventually(() =>
      expect(aiSwitch()?.getAttribute('aria-checked')).toBe('true'),
    );
    expect(await disclosureClosed()).toBe(true);
    await eventually(() => expect(status('row-ai')).toBe('Saved'));
  });

  it('leaves AI off when the disclosure is closed', async () => {
    await press(aiSwitch());
    await press(inDocument('sheet-close'));

    expect(await disclosureClosed()).toBe(true);
    expect(await aiEnabled()).toBeNull();
    expect(aiSwitch()?.getAttribute('aria-checked')).toBe('false');
  });

  it('turns AI off at once, with no disclosure', async () => {
    await changeRow('UPDATE preferences SET ai_enabled = 1');
    await eventually(() =>
      expect(aiSwitch()?.getAttribute('aria-checked')).toBe('true'),
    );

    await press(aiSwitch());

    expect(inDocument('ai-disclosure')).toBeNull();
    await eventually(async () => expect(await aiEnabled()).toBe(0));
  });

  it('shows a failed switch save as Not saved, with the Toast', async () => {
    failWrites(new Error('disk full'));
    await press(aiSwitch());
    await press(inDocument('ai-turn-on'));

    await eventually(() => expect(status('row-ai')).toBe('Not savedTry again'));
    expect(toast()?.textContent).toContain(
      "Couldn't save the change: disk full",
    );
  });
});

describe('PreferencesScreen Default Task List', () => {
  beforeEach(() => openSection('Tasks'));

  it('lists the Task Lists and saves the chosen one', async () => {
    await changeRow(
      "INSERT INTO task_lists (id, name, position, version) VALUES ('l1', 'Inbox', 0, 1), ('l2', 'Work', 1, 1)",
    );
    await eventually(() =>
      expect(byTestId('default-task-list')).not.toBeNull(),
    );
    await choose('default-task-list', 'l2');

    await eventually(async () =>
      expect(await column('default_task_list_id')).toBe('l2'),
    );
  });

  it('with no Task List yet says so, and opens Tasks to make one', async () => {
    // The Task Lists query answers after the page first renders.
    await eventually(() =>
      expect(byTestId('no-task-lists')?.textContent).toContain(
        'No Task Lists yet',
      ),
    );
    await press(button('Open Tasks'));
    expect(router.push).toHaveBeenCalledWith('/tasks');
  });
});

describe('PreferencesScreen language and dates', () => {
  beforeEach(async () => {
    await changeRow(
      "UPDATE preferences SET time_zone = 'Africa/Cairo', updated_at = '2026-12-01T08:00:00.000Z'",
    );
    await openSection('Language and region');
    await eventually(() =>
      expect(input('time-zone').value).toBe('Africa/Cairo'),
    );
  });

  it('shows every string in Arabic, with Arabic digits, when the language Preference is Arabic', async () => {
    // Hijri dates on, so today's date under the switch puts digits on the page.
    await changeRow(
      "UPDATE preferences SET language = 'ar', hijri_display = 1",
    );
    await eventually(() =>
      expect(screen.container.textContent).toContain('التفضيلات'),
    );
    // Text inputs hold the User's own values, which stay as typed; everything the screen writes is Arabic.
    expect(screen.container.textContent).not.toMatch(/[A-Za-z0-9]/);
    expect(byTestId('row-hijri')?.textContent).toMatch(/[٠-٩]/);
  });

  it('writes the app version in Arabic digits, in the phone list and on About', async () => {
    await changeRow("UPDATE preferences SET language = 'ar'");
    await screen.unmount();
    atWidth(390);
    screen = await mount();
    await eventually(() =>
      expect(byTestId('settings-list')?.textContent).toContain('الإصدار ١.٠.٠'),
    );
    // The list also shows the User's own values (the name, the zone's place), which stay as stored.
    expect(byTestId('settings-list')?.textContent).not.toMatch(/[0-9]/);

    await openSection('حول');
    expect(byTestId('row-version')?.textContent).toContain('١.٠.٠');
    expect(screen.container.textContent).not.toMatch(/[A-Za-z0-9]/);
  });

  it('switches the web to Arabic as it is chosen, right to left, with no reload', async () => {
    await choose('language', 'ar');
    await eventually(async () => expect(await column('language')).toBe('ar'));
    await eventually(() =>
      expect(screen.container.querySelector('[dir]')?.getAttribute('dir')).toBe(
        'rtl',
      ),
    );
    expect(reloadAppAsync).not.toHaveBeenCalled();
  });

  it('BR-01: re-renders dates for a new time zone without changing any stored instant', async () => {
    await changeRow('UPDATE preferences SET hijri_display = 1');
    await typeInto(input('time-zone'), 'Pacific/Kiritimati');
    await leave(input('time-zone'));
    // Noon in Cairo is already Tuesday at UTC+14.
    await eventually(() =>
      expect(byTestId('row-hijri')?.textContent).toContain(
        'Tuesday, December 8, 2026',
      ),
    );
    const [row] = await db.getAll<{ time_zone: string; updated_at: string }>(
      'SELECT time_zone, updated_at FROM preferences',
    );
    expect(row).toEqual({
      time_zone: 'Pacific/Kiritimati',
      updated_at: '2026-12-01T08:00:00.000Z',
    });
  });

  it('shows the Default Location and opens the Saved Locations from it', async () => {
    await eventually(() =>
      expect(byTestId('saved-locations')?.textContent).toContain(
        'No Default Location yet',
      ),
    );
    await changeRow('DELETE FROM saved_locations');
    await changeRow(
      `INSERT INTO saved_locations (id, user_id, name, place, latitude, longitude, time_zone, version)
       VALUES ('home', 'p1', 'Home', 'Nasr City', 30.06, 31.33, 'Africa/Cairo', 1)`,
    );
    await changeRow("UPDATE preferences SET default_location_id = 'home'");
    await eventually(() =>
      expect(byTestId('saved-locations')?.textContent).toContain(
        'Default Location: Home',
      ),
    );
    await press(byTestId('saved-locations'));
    expect(router.push).toHaveBeenCalledWith('/locations');
  });
});

describe('PreferencesScreen language switch on mobile', () => {
  const os = Platform.OS;
  beforeEach(async () => {
    // A device that started left to right, remounted so the provider reads the platform afresh.
    Platform.OS = 'android';
    await screen.unmount();
    screen = await mount();
    await eventually(() => expect(input('display-name')?.value).toBe('Ann'));
    await openSection('Language and region');
    // Presses the dialog's last button, Reload.
    vi.spyOn(Alert, 'alert').mockImplementation((_title, _body, buttons) =>
      buttons?.at(-1)?.onPress?.(),
    );
    // An empty upload queue. Without it the language switch's wait for uploads would never end here, since only
    // Date is faked and its deadline never passes; core/i18n's own test covers that wait.
    vi.spyOn(db, 'getUploadQueueStats').mockResolvedValue({
      count: 0,
    } as Awaited<ReturnType<typeof db.getUploadQueueStats>>);
  });
  afterEach(() => {
    Platform.OS = os;
    reloadAppAsync.mockClear();
  });

  it('offers Arabic, saved on another device, until this device has reloaded into it', async () => {
    const forceRTL = vi.spyOn(I18nManager, 'forceRTL');
    await changeRow("UPDATE preferences SET language = 'ar'");
    await eventually(() => expect(forceRTL).toHaveBeenCalledWith(true));
    // The screen stays in the language it started in, and the picker says so rather than the saved one.
    expect(byTestId('language')?.textContent).toContain('English');

    await choose('language', 'ar');
    await eventually(() => expect(reloadAppAsync).toHaveBeenCalledOnce());
  });

  it('keeps English on this device over Arabic saved on another, from the next start', async () => {
    const forceRTL = vi.spyOn(I18nManager, 'forceRTL');
    await changeRow("UPDATE preferences SET language = 'ar'");
    await eventually(() => expect(forceRTL).toHaveBeenLastCalledWith(true));

    await choose('language', 'en');
    await eventually(() => expect(forceRTL).toHaveBeenLastCalledWith(false));
    expect(reloadAppAsync).not.toHaveBeenCalled();
  });

  it('does not reload when the save fails, and keeps the choice for a retry', async () => {
    failWrites(new Error('disk full'));
    await choose('language', 'ar');
    await eventually(() =>
      expect(status('row-language')).toBe('Not savedTry again'),
    );
    expect(reloadAppAsync).not.toHaveBeenCalled();
    expect(byTestId('language')?.textContent).toContain('العربية');
  });
});

// @vitest-environment happy-dom
import { act } from 'react';
import { Alert, I18nManager, Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import PreferencesScreen from '../PreferencesScreen';
import { render } from '../../../../test-support/render';

const reloadAppAsync = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('expo', () => ({ reloadAppAsync }));
// expo-router cannot load on Node; the screen only goes back, or to Home when there is nowhere to go back to.
const router = vi.hoisted(() => ({
  canGoBack: vi.fn(() => true),
  back: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}));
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

const byTestId = (id: string) =>
  screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const nameInput = () =>
  screen.container.querySelector<HTMLInputElement>('input') as HTMLInputElement;
const zoneInput = () =>
  screen.container.querySelector<HTMLInputElement>(
    'input[aria-label="Time zone"]',
  ) as HTMLInputElement;

const typeName = (value: string) => typeInto(nameInput(), value);

// Types into a react-native-web TextInput the way the browser does, so React's onChange sees it.
async function typeInto(input: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  await act(async () => {
    setValue?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const mount = () =>
  render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        <PreferencesScreen />
      </I18nProvider>
    </SyncProvider>,
  );

const pressSave = () =>
  act(async () => {
    byTestId('save')?.click();
  });

beforeEach(async () => {
  // Noon in Cairo on Monday 7 December 2026, which Umm al-Qura counts as 27 Jumada II 1448. Only Date is
  // fixed, so the database's own timers still run.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00Z'));
  screen = await mount();
  await db.execute('DELETE FROM preferences');
  await db.execute(
    "INSERT INTO preferences (id, display_name, time_zone, first_day_of_week, version) VALUES ('p1', 'Ann', 'UTC', 1, 1)",
  );
  await eventually(() => expect(nameInput()?.value).toBe('Ann'));
  // The fresh row has AI unset: wait until the switch stops showing the last test's row.
  await eventually(() =>
    expect(byTestId('ai-switch')?.getAttribute('aria-checked')).toBe('false'),
  );
});

afterEach(async () => {
  vi.restoreAllMocks();
  router.back.mockClear();
  router.replace.mockClear();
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

// The Sheet is a react-native-web Modal, which renders outside the screen's container.
const inDocument = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const press = (el: HTMLElement | null) =>
  act(async () => {
    el?.click();
  });
const aiEnabled = async () =>
  (
    await db.get<{ ai_enabled: number | null }>(
      'SELECT ai_enabled FROM preferences',
    )
  ).ai_enabled;
const aiSwitch = () => byTestId('ai-switch');

// happy-dom runs no CSS animation, so the Modal's closing slide never ends: end it the way the browser would.
async function disclosureClosed() {
  for (let el = inDocument('ai-disclosure'); el; el = el.parentElement)
    await act(async () => {
      // React listens at the root, so the event bubbles; the Modal acts only on its own element's.
      el?.dispatchEvent(new Event('animationend', { bubbles: true }));
    });
  return inDocument('ai-disclosure') === null;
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

describe('PreferencesScreen AI switch', () => {
  it('shows AI off for a row that has never set it', () => {
    expect(aiSwitch()?.getAttribute('aria-checked')).toBe('false');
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
  });

  it('leaves AI off when the disclosure is closed', async () => {
    await press(aiSwitch());
    await press(inDocument('sheet-close'));

    expect(await disclosureClosed()).toBe(true);
    expect(await aiEnabled()).toBeNull();
    expect(aiSwitch()?.getAttribute('aria-checked')).toBe('false');
  });

  it('turns AI off at once, with no disclosure', async () => {
    await db.execute('UPDATE preferences SET ai_enabled = 1');
    await eventually(() =>
      expect(aiSwitch()?.getAttribute('aria-checked')).toBe('true'),
    );

    await press(aiSwitch());

    expect(inDocument('ai-disclosure')).toBeNull();
    await eventually(async () => expect(await aiEnabled()).toBe(0));
  });

  it('shows a failed switch save', async () => {
    failWrites(new Error('disk full'));
    await press(aiSwitch());
    await press(inDocument('ai-turn-on'));

    await eventually(() =>
      expect(byTestId('ai-error')?.textContent).toBe(
        "Couldn't change AI assistance: disk full",
      ),
    );
  });
});

describe('PreferencesScreen save', () => {
  it('shows a failed save and keeps the draft for a retry', async () => {
    failWrites(new Error('disk full'));
    await typeName('Alice');
    await pressSave();

    await eventually(() =>
      expect(byTestId('save-error')?.textContent).toBe(
        "Couldn't save: disk full",
      ),
    );
    expect(nameInput().value).toBe('Alice');
  });

  it('clears the message when a later save succeeds', async () => {
    const write = failWrites(new Error('disk full'));
    await typeName('Alice');
    await pressSave();
    await eventually(() => expect(byTestId('save-error')).not.toBeNull());

    write.mockRestore();
    await pressSave();

    await eventually(() => expect(byTestId('save-error')).toBeNull());
    await eventually(() =>
      expect(byTestId('version')?.textContent).toBe('version 2'),
    );
    expect(nameInput().value).toBe('Alice');
  });

  // #90: a save that wrote every field from the draft sent back the time zone as it was at the first keystroke,
  // undoing the other device's change.
  it("uploads only the edited field, keeping another device's change that landed meanwhile", async () => {
    await typeName('Alice');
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
    await eventually(() =>
      expect(byTestId('version')?.textContent).toBe('version 2'),
    );

    await pressSave();

    await eventually(() =>
      expect(byTestId('version')?.textContent).toBe('version 3'),
    );
    const tx = await db.getNextCrudTransaction();
    expect(tx?.crud.map((e) => e.opData)).toEqual([
      { display_name: 'Alice', version: 3 },
    ]);
    expect(zoneInput().value).toBe('Asia/Tokyo');
  });
});

describe('PreferencesScreen Default Task List', () => {
  it('lists the Task Lists and saves the chosen one', async () => {
    await changeRow(
      "INSERT INTO task_lists (id, name, position, version) VALUES ('l1', 'Inbox', 0, 1), ('l2', 'Work', 1, 1)",
    );
    await eventually(() =>
      expect(byTestId('default-task-list')).not.toBeNull(),
    );
    await act(async () => byTestId('default-task-list')?.click());
    await eventually(() =>
      expect(byTestId('default-task-list-option-l2')).not.toBeNull(),
    );
    await act(async () => byTestId('default-task-list-option-l2')?.click());
    await pressSave();

    await eventually(async () =>
      expect(
        (
          await db.get<{ default_task_list_id: string | null }>(
            'SELECT default_task_list_id FROM preferences',
          )
        ).default_task_list_id,
      ).toBe('l2'),
    );
    await changeRow('DELETE FROM task_lists');
  });
});

describe('PreferencesScreen Base currency', () => {
  it('offers the currencies the rate table lists, by name and code, and saves the chosen one', async () => {
    await changeRow(
      `INSERT INTO rate_snapshots (id, day, base, rates, retrieved_at, stale_after) VALUES ('r1', '2026-12-07', 'USD', '{"USD":1,"EGP":50,"EUR":0.9}', '2026-12-07T06:00:00.000Z', '2026-12-08T08:00:00.000Z')`,
    );
    await eventually(() => expect(byTestId('base-currency')).not.toBeNull());
    await act(async () => byTestId('base-currency')?.click());
    await eventually(() =>
      expect(inDocument('base-currency-option-EGP')?.textContent).toContain(
        'Egyptian pound (EGP)',
      ),
    );
    await act(async () => inDocument('base-currency-option-EGP')?.click());
    // The field is full width, so it shows the name, as the Approved page draws it, not the bare code.
    await eventually(() =>
      expect(byTestId('base-currency')?.textContent).toContain(
        'Egyptian pound (EGP)',
      ),
    );
    await pressSave();

    await eventually(async () =>
      expect(
        (
          await db.get<{ base_currency: string | null }>(
            'SELECT base_currency FROM preferences',
          )
        ).base_currency,
      ).toBe('EGP'),
    );
    await changeRow('DELETE FROM rate_snapshots');
  });
});

describe('PreferencesScreen language and dates', () => {
  beforeEach(async () => {
    await changeRow(
      "UPDATE preferences SET time_zone = 'Africa/Cairo', updated_at = '2026-12-01T08:00:00.000Z'",
    );
    await eventually(() => expect(zoneInput().value).toBe('Africa/Cairo'));
    // I18nProvider reads the row through its own query, which can land after the form's.
    await eventually(() =>
      expect(today()).toBe('Today: Monday, December 7, 2026, 12:00 PM'),
    );
  });

  const today = () => byTestId('today')?.textContent;

  it('shows every string in Arabic, with Arabic digits, when the language Preference is Arabic', async () => {
    await changeRow("UPDATE preferences SET language = 'ar'");
    await eventually(() =>
      expect(screen.container.textContent).toContain('التفضيلات'),
    );
    expect(today()).toBe('اليوم: الاثنين، ٧ ديسمبر ٢٠٢٦، ١٢:٠٠ م');
    expect(byTestId('version')?.textContent).toBe('الإصدار ١');
    // Text inputs hold the User's own values, which stay as typed; everything the screen writes is Arabic.
    expect(screen.container.textContent).not.toMatch(/[A-Za-z0-9]/);
  });

  it('switches the web to Arabic on Save, right to left, with no reload', async () => {
    await act(async () => byTestId('language')?.click());
    await act(async () => byTestId('language-option-ar')?.click());
    await pressSave();
    await eventually(() =>
      expect(byTestId('version')?.textContent).toBe('الإصدار ٢'),
    );
    expect(screen.container.querySelector('[dir]')?.getAttribute('dir')).toBe(
      'rtl',
    );
  });

  it('shows the hijri date beside the gregorian one when hijri display is on, shifted by the Hijri Adjustment', async () => {
    await changeRow(
      'UPDATE preferences SET hijri_display = 1, hijri_adjustment = 1',
    );
    await eventually(() =>
      expect(today()).toBe(
        'Today: Monday, December 7, 2026 · Jumada II 28, 1448 AH, 12:00 PM',
      ),
    );
  });

  it('BR-01: re-renders times for a new time zone without changing any stored instant', async () => {
    await typeInto(zoneInput(), 'Asia/Dubai');
    await pressSave();
    await eventually(() =>
      expect(today()).toBe('Today: Monday, December 7, 2026, 2:00 PM'),
    );
    const [row] = await db.getAll<{ time_zone: string; updated_at: string }>(
      'SELECT time_zone, updated_at FROM preferences',
    );
    expect(row).toEqual({
      time_zone: 'Asia/Dubai',
      updated_at: '2026-12-01T08:00:00.000Z',
    });
  });
});

describe('PreferencesScreen language switch on mobile', () => {
  const os = Platform.OS;
  beforeEach(async () => {
    // A device that started left to right, remounted so the provider reads the platform afresh.
    Platform.OS = 'android';
    await screen.unmount();
    screen = await mount();
    await eventually(() => expect(nameInput()?.value).toBe('Ann'));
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

  const chooseArabic = async () => {
    await act(async () => byTestId('language')?.click());
    await act(async () => byTestId('language-option-ar')?.click());
  };

  it('offers Arabic, saved on another device, until this device has reloaded into it', async () => {
    const forceRTL = vi.spyOn(I18nManager, 'forceRTL');
    await changeRow("UPDATE preferences SET language = 'ar'");
    await eventually(() => expect(forceRTL).toHaveBeenCalledWith(true));
    // The screen stays in the language it started in, and the picker says so rather than the saved one.
    expect(byTestId('language')?.textContent).toContain('English');

    await chooseArabic();
    await pressSave();
    await eventually(() => expect(reloadAppAsync).toHaveBeenCalledOnce());
  });

  it('keeps English on this device over Arabic saved on another, from the next start', async () => {
    const forceRTL = vi.spyOn(I18nManager, 'forceRTL');
    await changeRow("UPDATE preferences SET language = 'ar'");
    await eventually(() => expect(forceRTL).toHaveBeenLastCalledWith(true));

    await act(async () => byTestId('language')?.click());
    await act(async () => byTestId('language-option-en')?.click());
    await pressSave();
    await eventually(() => expect(forceRTL).toHaveBeenLastCalledWith(false));
    expect(reloadAppAsync).not.toHaveBeenCalled();
  });

  it('does not reload when the save fails, and keeps the choice for a retry', async () => {
    failWrites(new Error('disk full'));
    await chooseArabic();
    await pressSave();
    await eventually(() => expect(byTestId('save-error')).not.toBeNull());
    expect(reloadAppAsync).not.toHaveBeenCalled();
    expect(byTestId('language')?.textContent).toContain('العربية');
  });
});

describe('PreferencesScreen Default Location', () => {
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
    await act(async () => byTestId('saved-locations')?.click());
    expect(router.push).toHaveBeenCalledWith('/locations');
  });
});

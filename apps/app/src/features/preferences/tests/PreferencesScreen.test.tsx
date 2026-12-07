// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import PreferencesScreen from '../PreferencesScreen';
import { render } from './render';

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

// Types into a react-native-web TextInput the way the browser does, so React's onChange sees it.
async function typeName(value: string) {
  const input = nameInput();
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  await act(async () => {
    setValue?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const pressSave = () =>
  act(async () => {
    byTestId('save')?.click();
  });

beforeEach(async () => {
  screen = await render(
    <SyncProvider>
      <Probe />
      <PreferencesScreen />
    </SyncProvider>,
  );
  await db.execute('DELETE FROM preferences');
  await db.execute(
    "INSERT INTO preferences (id, display_name, time_zone, first_day_of_week, version) VALUES ('p1', 'Ann', 'UTC', 1, 1)",
  );
  await vi.waitFor(() => expect(nameInput()?.value).toBe('Ann'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await screen.unmount();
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

    await vi.waitFor(async () => expect(await aiEnabled()).toBe(1));
    await vi.waitFor(() =>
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
    await vi.waitFor(() =>
      expect(aiSwitch()?.getAttribute('aria-checked')).toBe('true'),
    );

    await press(aiSwitch());

    expect(inDocument('ai-disclosure')).toBeNull();
    await vi.waitFor(async () => expect(await aiEnabled()).toBe(0));
  });

  it('shows a failed switch save', async () => {
    failWrites(new Error('disk full'));
    await press(aiSwitch());
    await press(inDocument('ai-turn-on'));

    await vi.waitFor(() =>
      expect(byTestId('ai-error')?.textContent).toBe('disk full'),
    );
  });
});

describe('PreferencesScreen save', () => {
  it('shows a failed save and keeps the draft for a retry', async () => {
    failWrites(new Error('disk full'));
    await typeName('Alice');
    await pressSave();

    await vi.waitFor(() =>
      expect(byTestId('save-error')?.textContent).toBe('disk full'),
    );
    expect(nameInput().value).toBe('Alice');
  });

  it('clears the message when a later save succeeds', async () => {
    const write = failWrites(new Error('disk full'));
    await typeName('Alice');
    await pressSave();
    await vi.waitFor(() => expect(byTestId('save-error')).not.toBeNull());

    write.mockRestore();
    await pressSave();

    await vi.waitFor(() => expect(byTestId('save-error')).toBeNull());
    await vi.waitFor(() =>
      expect(byTestId('version')?.textContent).toBe('version 2'),
    );
    expect(nameInput().value).toBe('Alice');
  });
});

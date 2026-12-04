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

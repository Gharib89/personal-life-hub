// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import TasksScreen from '../TasksScreen';
import { render } from '../../../../test-support/render';

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>>;

function Probe() {
  db = useDatabase();
  return null;
}

// The Task editor is a Sheet, a react-native-web Modal, which renders outside the screen's container.
const byTestId = (id: string) => {
  const selector = `[data-testid="${id}"]`;
  return (
    screen.container.querySelector<HTMLElement>(selector) ??
    document.querySelector<HTMLElement>(selector)
  );
};
const press = (id: string) =>
  act(async () => {
    byTestId(id)?.click();
  });

// Types into a react-native-web TextInput the way the browser does, so React's onChange sees it.
async function typeInto(id: string, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  await act(async () => {
    const input = byTestId(id) as HTMLInputElement;
    setValue?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

// A write and the reactive read that follows it take longer than vi.waitFor's default second when the suite's
// workers load the machine together.
const eventually = (check: () => unknown) =>
  vi.waitFor(check, { timeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });

const quickAdd = async (title: string) => {
  await typeInto('task-quick-add', title);
  await press('task-quick-add-submit');
};

const tasksOf = () =>
  db.getAll<{
    title: string;
    task_list_id: string;
    due_date: string | null;
    completed_at: string | null;
  }>('SELECT title, task_list_id, due_date, completed_at FROM tasks');

beforeEach(async () => {
  // Noon in Cairo on Monday 7 December 2026. Only Date is fixed, so the database's own timers still run.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00Z'));
  screen = await render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        <TasksScreen />
      </I18nProvider>
    </SyncProvider>,
  );
  for (const table of ['subtasks', 'tasks', 'task_lists', 'preferences'])
    await db.execute(`DELETE FROM ${table}`);
  await db.execute(
    "INSERT INTO task_lists (id, name, position, version) VALUES ('l1', 'Inbox', 0, 1), ('l2', 'Work', 1, 1)",
  );
  await db.execute(
    "INSERT INTO preferences (id, time_zone, default_task_list_id, version) VALUES ('p1', 'UTC', 'l2', 1)",
  );
  await eventually(() =>
    expect(byTestId('task-list-chip-Work')).not.toBeNull(),
  );
});

afterEach(async () => {
  vi.useRealTimers();
  await screen.unmount();
});

describe('TasksScreen', () => {
  it('quick add in Today creates a Task in the Default Task List, due on the User day, and shows it', async () => {
    await quickAdd('Buy milk');

    await eventually(() =>
      expect(byTestId('task-row-Buy milk')).not.toBeNull(),
    );
    expect(await tasksOf()).toEqual([
      {
        title: 'Buy milk',
        task_list_id: 'l2',
        due_date: '2026-12-07',
        completed_at: null,
      },
    ]);
    expect((byTestId('task-quick-add') as HTMLInputElement).value).toBe('');
  });

  it('completing a Task moves it to the Completed view, and unticking it there brings it back to Today', async () => {
    await quickAdd('Buy milk');
    await eventually(() =>
      expect(byTestId('task-checkbox-Buy milk')).not.toBeNull(),
    );

    await press('task-checkbox-Buy milk');
    await eventually(() => expect(byTestId('task-row-Buy milk')).toBeNull());
    await press('tasks-view-completed');
    await eventually(() =>
      expect(byTestId('task-row-Buy milk')).not.toBeNull(),
    );
    expect((await tasksOf())[0].completed_at).not.toBeNull();

    await press('task-checkbox-Buy milk');
    await eventually(() => expect(byTestId('task-row-Buy milk')).toBeNull());
    await press('tasks-view-today');
    await eventually(() =>
      expect(byTestId('task-row-Buy milk')).not.toBeNull(),
    );
  });

  it('a Task List chip shows that list open Tasks only, and quick add there files into it', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, version) VALUES ('a', 'l1', 'In inbox', 1), ('b', 'l2', 'In work', 1)",
    );
    await press('task-list-chip-Inbox');

    await eventually(() =>
      expect(byTestId('task-row-In inbox')).not.toBeNull(),
    );
    expect(byTestId('task-row-In work')).toBeNull();

    await quickAdd('Sort mail');
    await eventually(() =>
      expect(byTestId('task-row-Sort mail')).not.toBeNull(),
    );
    const added = (await tasksOf()).find((t) => t.title === 'Sort mail');
    expect(added).toMatchObject({ task_list_id: 'l1', due_date: null });
  });

  it('falls back to Today when the selected Task List leaves the device', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l2', 'Due today', '2026-12-07', 1)",
    );
    await press('task-list-chip-Inbox');
    await eventually(() => expect(byTestId('task-row-Due today')).toBeNull());

    // A sync checkpoint drops a rejected or removed Task List's row.
    await db.execute("DELETE FROM task_lists WHERE id = 'l1'");

    await eventually(() =>
      expect(byTestId('task-row-Due today')).not.toBeNull(),
    );
  });

  it('saves an edited Task and ticks a Subtask from the editor', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l1', 'Plan', '2026-12-07', 1)",
    );
    await eventually(() => expect(byTestId('task-row-Plan')).not.toBeNull());
    await press('task-row-Plan');
    await eventually(() =>
      expect(byTestId('task-editor-title')).not.toBeNull(),
    );

    await typeInto('subtask-new', 'Draft');
    await press('subtask-add');
    await eventually(() =>
      expect(byTestId('subtask-checkbox-Draft')).not.toBeNull(),
    );
    await press('subtask-checkbox-Draft');
    await eventually(async () =>
      expect(
        (await db.get<{ completed: number }>('SELECT completed FROM subtasks'))
          .completed,
      ).toBe(1),
    );

    await typeInto('task-editor-title', 'Plan the week');
    await press('task-editor-save');
    await eventually(async () =>
      expect(
        (await db.get<{ title: string }>('SELECT title FROM tasks')).title,
      ).toBe('Plan the week'),
    );
  });

  it('creates a Task List, and moves the selected one earlier', async () => {
    await typeInto('task-list-new', 'Home');
    await press('task-list-new-submit');
    await eventually(() =>
      expect(byTestId('task-list-chip-Home')).not.toBeNull(),
    );

    await press('task-list-chip-Work');
    await press('task-list-move-earlier');
    await eventually(async () =>
      expect(
        (
          await db.getAll<{ name: string }>(
            'SELECT name FROM task_lists ORDER BY position',
          )
        ).map((l) => l.name),
      ).toEqual(['Work', 'Inbox', 'Home']),
    );
  });
});

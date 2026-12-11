// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import { ToastProvider } from '../../../core/ui';
import TasksScreen from '../TasksScreen';
import { render } from '../../../../test-support/render';
import { setViewportWidth } from '../../../../test-support/viewport';

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>>;

function Probe() {
  db = useDatabase();
  return null;
}

const mount = () =>
  render(
    <SyncProvider>
      <I18nProvider>
        <ToastProvider>
          <Probe />
          <TasksScreen />
        </ToastProvider>
      </I18nProvider>
    </SyncProvider>,
  );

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
// A button by its visible text, for the ones that carry no testID (the SaveStatus's Try again).
const pressText = (text: string) =>
  act(async () => {
    [...document.querySelectorAll<HTMLElement>('[role="button"]')]
      .find((el) => el.textContent === text)
      ?.click();
  });
// Whether any element's text is exactly `text`, in the screen or in a Modal.
const shows = (text: string) =>
  [
    ...screen.container.querySelectorAll('*'),
    ...document.querySelectorAll('*'),
  ].some((el) => el.textContent === text);
// Presses Enter in a react-native-web TextInput, which answers with onSubmitEditing.
const enter = (id: string) =>
  act(async () => {
    byTestId(id)?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    );
  });

// Makes every write to a Task fail with "disk full" until the returned spy is restored; other SQL runs as usual.
function failUpdates() {
  const execute = db.execute.bind(db);
  return vi
    .spyOn(db, 'execute')
    .mockImplementation(((sql: string, params?: unknown[]) =>
      sql.startsWith('UPDATE tasks')
        ? Promise.reject(new Error('disk full'))
        : execute(sql, params)) as typeof db.execute);
}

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

const addDisabled = () =>
  byTestId('task-quick-add-add')?.getAttribute('aria-disabled') === 'true';

// Add stays disabled until the screen knows where the Task goes, the Default Task List included.
const quickAdd = async (title: string) => {
  await typeInto('task-quick-add', title);
  await eventually(() => expect(addDisabled()).toBe(false));
  await press('task-quick-add-add');
};

// Below 1024 px the views and Task Lists sit in the switcher's Sheet, which choosing one closes.
const choose = async (id: string) => {
  if (!byTestId(id)) await press('tasks-switcher');
  await eventually(() => expect(byTestId(id)).not.toBeNull());
  await press(id);
};
// A Menu draws its rows once it has measured its trigger, a moment after it opens.
const pressShown = async (id: string) => {
  await eventually(() => expect(byTestId(id)).not.toBeNull());
  await press(id);
};
// A row's meta line as one string.
const rowText = (title: string) => byTestId(`task-row-${title}`)?.textContent;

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
  screen = await mount();
  for (const table of ['subtasks', 'tasks', 'task_lists', 'preferences'])
    await db.execute(`DELETE FROM ${table}`);
  await db.execute(
    "INSERT INTO task_lists (id, name, position, version) VALUES ('l1', 'Inbox', 0, 1), ('l2', 'Work', 1, 1)",
  );
  await db.execute(
    "INSERT INTO preferences (id, time_zone, default_task_list_id, version) VALUES ('p1', 'UTC', 'l2', 1)",
  );
  await eventually(() => expect(byTestId('tasks-waiting')).toBeNull());
  // The database outlives each test, so the screen first renders the previous test's Tasks: wait until the
  // delete has reached it, or a test can press a row of the same title that no longer exists.
  await eventually(() =>
    expect(
      screen.container.querySelector('[data-testid^="task-row-"]'),
    ).toBeNull(),
  );
});

afterEach(async () => {
  vi.restoreAllMocks();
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

  it('quick add in Today waits for the Preferences, so a Task never lands in the first list by mistake', async () => {
    await db.execute('DELETE FROM preferences');
    await typeInto('task-quick-add', 'Buy milk');
    // Without the Preferences the Default Task List is unknown, so Add stays closed rather than guess.
    await eventually(() => expect(addDisabled()).toBe(true));

    await db.execute(
      "INSERT INTO preferences (id, time_zone, default_task_list_id, version) VALUES ('p1', 'UTC', 'l2', 1)",
    );
    await eventually(() => expect(addDisabled()).toBe(false));
    await press('task-quick-add-add');
    await eventually(async () =>
      expect((await tasksOf())[0]?.task_list_id).toBe('l2'),
    );
  });

  it('completing a Task moves it to the Completed view, and unticking it there brings it back to Today', async () => {
    await quickAdd('Buy milk');
    await eventually(() =>
      expect(byTestId('task-checkbox-Buy milk')).not.toBeNull(),
    );

    await press('task-checkbox-Buy milk');
    await eventually(() => expect(byTestId('task-row-Buy milk')).toBeNull());
    await choose('tasks-view-completed');
    await eventually(() =>
      expect(byTestId('task-row-Buy milk')).not.toBeNull(),
    );
    expect((await tasksOf())[0].completed_at).not.toBeNull();

    await press('task-checkbox-Buy milk');
    await eventually(() => expect(byTestId('task-row-Buy milk')).toBeNull());
    await choose('tasks-view-today');
    await eventually(() =>
      expect(byTestId('task-row-Buy milk')).not.toBeNull(),
    );
  });

  it('a Task List shows that list open Tasks only, and quick add there files into it', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, version) VALUES ('a', 'l1', 'In inbox', 1), ('b', 'l2', 'In work', 1)",
    );
    await choose('task-list-item-Inbox');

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

  it("moves a Task from Today to Overdue when the User's day ends while the screen stays open", async () => {
    // Remount to catch the screen's minute tick, then run only it: a sync timer firing would re-render anyway.
    await screen.unmount();
    const ticks: (() => void)[] = [];
    const setInterval = globalThis.setInterval;
    vi.spyOn(globalThis, 'setInterval').mockImplementation(((
      fn: () => void,
      ms?: number,
    ) => {
      if (ms === 60_000) ticks.push(fn);
      return setInterval(fn, ms);
    }) as typeof globalThis.setInterval);
    vi.setSystemTime(new Date('2026-12-07T23:59:30Z'));
    screen = await mount();
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l2', 'Due today', '2026-12-07', 1)",
    );
    await eventually(() =>
      expect(byTestId('task-row-Due today')).not.toBeNull(),
    );

    vi.setSystemTime(new Date('2026-12-08T00:00:30Z'));
    expect(ticks.length).toBeGreaterThan(0);
    await act(async () => ticks.forEach((tick) => tick()));

    await eventually(() => expect(byTestId('task-row-Due today')).toBeNull());
    await choose('tasks-view-overdue');
    await eventually(() =>
      expect(byTestId('task-row-Due today')).not.toBeNull(),
    );
  });

  it('falls back to Today when the selected Task List leaves the device', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l2', 'Due today', '2026-12-07', 1)",
    );
    await choose('task-list-item-Inbox');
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
    await enter('subtask-new');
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

  it('removes a Subtask from the editor with its Remove button', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l1', 'Plan', '2026-12-07', 1)",
    );
    await db.execute(
      "INSERT INTO subtasks (id, task_id, title, position, completed, version) VALUES ('s1', 'a', 'Draft', 0, 0, 1), ('s2', 'a', 'Send', 1, 0, 1)",
    );
    await eventually(() => expect(byTestId('task-row-Plan')).not.toBeNull());
    await press('task-row-Plan');
    await eventually(() =>
      expect(byTestId('subtask-remove-Draft')).not.toBeNull(),
    );
    expect(byTestId('subtask-remove-Draft')?.getAttribute('aria-label')).toBe(
      'Remove Draft',
    );

    await press('subtask-remove-Draft');
    await eventually(() =>
      expect(byTestId('subtask-checkbox-Draft')).toBeNull(),
    );
    expect(await db.getAll('SELECT title FROM subtasks')).toEqual([
      { title: 'Send' },
    ]);
    expect(byTestId('subtask-checkbox-Send')).not.toBeNull();
  });

  const openPlan = async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l1', 'Plan', '2026-12-07', 1)",
    );
    await eventually(() => expect(byTestId('task-row-Plan')).not.toBeNull());
    await press('task-row-Plan');
    await eventually(() =>
      expect(byTestId('task-editor-title')).not.toBeNull(),
    );
  };

  it('writes a due date chosen in the date picker', async () => {
    await openPlan();

    await press('task-editor-due-date');
    await press('task-editor-due-date-day-2026-12-10');
    await press('task-editor-due-date-done');
    await eventually(() =>
      expect(byTestId('task-editor-due-date')?.getAttribute('aria-label')).toBe(
        'Due date: Thu 10 Dec',
      ),
    );
    await press('task-editor-save');

    await eventually(async () =>
      expect(
        (await db.get<{ due_date: string }>('SELECT due_date FROM tasks'))
          .due_date,
      ).toBe('2026-12-10'),
    );
  });

  it('shows a repeat interval that is not a whole number from 1 as the Every field error', async () => {
    await openPlan();

    await press('task-editor-repeat');
    await press('task-editor-repeat-option-daily');
    await typeInto('task-editor-interval', '0');
    await press('task-editor-save');

    await eventually(() =>
      expect(shows('The repeat interval is a whole number from 1.')).toBe(true),
    );
    expect(byTestId('task-editor-title')).not.toBeNull();
    expect(
      (await db.get<{ version: number }>('SELECT version FROM tasks')).version,
    ).toBe(1);
  });

  it('keeps the editor open when the save fails, saying Not saved, and saves on Try again', async () => {
    await openPlan();
    const failing = failUpdates();

    await typeInto('task-editor-title', 'Plan the week');
    await press('task-editor-save');

    await eventually(() => expect(shows('Not saved')).toBe(true));
    await eventually(() =>
      expect(shows("Couldn't save: disk full")).toBe(true),
    );
    expect(byTestId('task-editor-title')).not.toBeNull();

    failing.mockRestore();
    await pressText('Try again');
    await eventually(() => expect(byTestId('task-editor-title')).toBeNull());
    expect(
      (await db.get<{ title: string }>('SELECT title FROM tasks')).title,
    ).toBe('Plan the week');
  });

  it("shows a failed save's Toast inside the full-height sheet's Modal, above it", async () => {
    await openPlan();
    const failing = failUpdates();

    await press('task-editor-save');

    // The Modal draws in a portal outside the screen, so a Toast from the root's provider would sit under it.
    const alert = () =>
      [
        ...screen.container.querySelectorAll('[role="alert"]'),
        ...document.querySelectorAll('[role="alert"]'),
      ][0];
    await eventually(() => expect(alert()).toBeDefined());
    expect(screen.container.contains(alert())).toBe(false);
    failing.mockRestore();
  });

  it("drops a failed save's Try again once a later Save succeeds", async () => {
    await setViewportWidth(1024);
    try {
      await openPlan();
      const failing = failUpdates();
      await typeInto('task-editor-title', 'Plan the week');
      await press('task-editor-save');
      await eventually(() =>
        expect(shows("Couldn't save: disk full")).toBe(true),
      );

      failing.mockRestore();
      await typeInto('task-editor-title', 'Plan the month');
      await press('task-editor-save');
      await eventually(() => expect(byTestId('task-editor-title')).toBeNull());
      // The docked editor's Toast outlives it; its Try again must not write the older draft.
      expect(shows('Try again')).toBe(true);
      const writes = vi.spyOn(db, 'execute');
      // The root provider's Toast is in the screen's container, which pressText does not search.
      await act(async () => {
        [...screen.container.querySelectorAll<HTMLElement>('[role="button"]')]
          .find((el) => el.textContent === 'Try again')
          ?.click();
      });
      await new Promise((done) => setTimeout(done, 50));
      expect(
        writes.mock.calls.filter(([sql]) => sql.startsWith('UPDATE tasks')),
      ).toEqual([]);
      writes.mockRestore();
    } finally {
      await setViewportWidth(0);
    }
  });

  it('draws the editor in place, beside the list and outside a Modal, from 1024 px', async () => {
    await setViewportWidth(1024);
    try {
      await openPlan();
      const panel = screen.container.querySelector('[role="dialog"]');
      expect(panel?.getAttribute('aria-label')).toBe('Edit Task');
      expect(panel?.contains(byTestId('task-editor-title'))).toBe(true);
      expect(document.querySelector('[aria-modal]')).toBeNull();
      // The list stays beside it, usable.
      expect(byTestId('task-row-Plan')).not.toBeNull();
    } finally {
      await setViewportWidth(0);
    }
  });

  it('creates a Task List from its Dialog, and renames and moves the selected one from its options', async () => {
    await choose('task-list-new');
    await eventually(() => expect(byTestId('task-list-name')).not.toBeNull());
    await typeInto('task-list-name', 'Home');
    await press('task-list-name-save');
    await eventually(() => expect(byTestId('task-list-name')).toBeNull());
    await choose('task-list-item-Home');
    await eventually(() => expect(shows('Home')).toBe(true));

    await choose('task-list-item-Work');
    await press('task-list-options');
    await pressShown('task-list-move-earlier');
    await eventually(async () =>
      expect(
        (
          await db.getAll<{ name: string }>(
            'SELECT name FROM task_lists ORDER BY position',
          )
        ).map((l) => l.name),
      ).toEqual(['Work', 'Inbox', 'Home']),
    );

    await press('task-list-options');
    await pressShown('task-list-rename');
    await eventually(() =>
      expect((byTestId('task-list-name') as HTMLInputElement).value).toBe(
        'Work',
      ),
    );
    await typeInto('task-list-name', 'Office');
    await press('task-list-name-save');
    await eventually(async () =>
      expect(
        (
          await db.getAll<{ name: string }>(
            "SELECT name FROM task_lists WHERE id = 'l2'",
          )
        )[0]?.name,
      ).toBe('Office'),
    );
  });

  it('shows a Normal priority with no badge, and a High or Low one with its badge', async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, priority, version) VALUES ('a', 'l2', 'Plain', '2026-12-07', 'normal', 1), ('b', 'l2', 'Urgent', '2026-12-07', 'high', 1), ('c', 'l2', 'Someday', '2026-12-07', 'low', 1)",
    );
    await eventually(() => expect(byTestId('task-row-Someday')).not.toBeNull());

    expect(byTestId('task-priority-Plain')).toBeNull();
    expect(byTestId('task-priority-Urgent')?.textContent).toBe('High');
    expect(byTestId('task-priority-Someday')?.textContent).toBe('Low');
  });

  it("shows a row's time alone on the view's day, its date otherwise, an overdue date as overdue, and its Task List outside that list", async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, due_time, recurrence, version) VALUES ('a', 'l1', 'Pay rent', '2026-12-07', '14:30', NULL, 1), ('b', 'l1', 'Water plants', '2026-12-10', NULL, '{\"freq\":\"weekly\",\"interval\":1,\"end\":{\"type\":\"never\"}}', 1), ('c', 'l1', 'Reply to supplier', '2026-12-05', NULL, NULL, 1)",
    );
    await db.execute(
      "INSERT INTO subtasks (id, task_id, title, completed, position, version) VALUES ('s1', 'a', 'Find the slip', 1, 0, 1), ('s2', 'a', 'Transfer', 0, 1, 1)",
    );
    await eventually(() =>
      expect(rowText('Pay rent')).toContain('1/2 Subtasks'),
    );
    // Today: the time alone, and the Task List the Task is in.
    expect(rowText('Pay rent')).toContain('14:30');
    expect(rowText('Pay rent')).not.toContain('Dec');
    expect(rowText('Pay rent')).toContain('Inbox');

    // In the Task List, each date that is not today shows, and the list's own name does not.
    await choose('task-list-item-Inbox');
    await eventually(() =>
      expect(byTestId('task-row-Water plants')).not.toBeNull(),
    );
    expect(rowText('Water plants')).toContain('Thu 10 Dec');
    expect(rowText('Water plants')).toContain('Weekly');
    expect(rowText('Water plants')).not.toContain('Inbox');
    expect(byTestId('task-overdue-Reply to supplier')?.textContent).toBe(
      'Sat 5 Dec',
    );
    expect(byTestId('task-overdue-Water plants')).toBeNull();
  });

  it("counts each view's and each Task List's open Tasks in the switcher, and marks the Default Task List", async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, due_date, version) VALUES ('a', 'l1', 'One', '2026-12-07', 1), ('b', 'l1', 'Two', '2026-12-01', 1), ('c', 'l2', 'Three', NULL, 1)",
    );
    await eventually(() => expect(byTestId('task-row-One')).not.toBeNull());
    await press('tasks-switcher');
    await eventually(() =>
      expect(byTestId('tasks-view-today')?.textContent).toBe('Today1'),
    );
    expect(byTestId('tasks-view-overdue')?.textContent).toBe('Overdue1');
    expect(byTestId('task-list-item-Inbox')?.textContent).toBe('Inbox2');
    expect(byTestId('task-list-item-Work')?.textContent).toBe('WorkDefault1');
  });

  it("keeps a Task List view's completed Tasks folded until Show completed opens them", async () => {
    await db.execute(
      "INSERT INTO tasks (id, task_list_id, title, completed_at, version) VALUES ('a', 'l1', 'Open one', NULL, 1), ('b', 'l1', 'Done one', '2026-12-06T10:00:00Z', 1)",
    );
    await choose('task-list-item-Inbox');
    await eventually(() =>
      expect(byTestId('task-row-Open one')).not.toBeNull(),
    );
    expect(byTestId('task-row-Done one')).toBeNull();

    await press('tasks-show-completed');
    await eventually(() =>
      expect(byTestId('task-row-Done one')).not.toBeNull(),
    );
  });

  it('shows the views and Task Lists beside the list from 1024 px, with no switcher', async () => {
    await setViewportWidth(1024);
    try {
      await eventually(() =>
        expect(byTestId('task-list-item-Work')).not.toBeNull(),
      );
      expect(byTestId('tasks-switcher')).toBeNull();
      expect(screen.container.contains(byTestId('tasks-view-today'))).toBe(
        true,
      );
    } finally {
      await setViewportWidth(0);
    }
  });

  it('waits for the first sync before it shows a view', async () => {
    await db.execute('DELETE FROM task_lists');
    await eventually(() => expect(byTestId('tasks-waiting')).not.toBeNull());
  });
});

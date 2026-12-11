// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import { ToastProvider } from '../../../core/ui';
import { TasksModule, TasksModuleHead } from '../index';
import { render } from '../../../../test-support/render';

// expo-router cannot load on Node; All Tasks only pushes the Tasks screen.
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => router }));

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
          <TasksModuleHead />
          <TasksModule />
        </ToastProvider>
      </I18nProvider>
    </SyncProvider>,
  );

// The Task editor is a Sheet, a react-native-web Modal, which renders outside the module's container.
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

const eventually = (check: () => unknown) =>
  vi.waitFor(check, { timeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });

const sync = (sql: string, params: unknown[] = []) =>
  act(async () => {
    await db.execute(sql, params);
  });
const task = (
  id: string,
  title: string,
  due: string | null,
  extra = '',
  extraValue: unknown[] = [],
) =>
  sync(
    `INSERT INTO tasks (id, task_list_id, title, due_date, priority, version${extra ? `, ${extra}` : ''})
     VALUES (?, 'l1', ?, ?, 'normal', 1${extraValue.map(() => ', ?').join('')})`,
    [id, title, due, ...extraValue],
  );

beforeEach(async () => {
  // 10:00 UTC on Monday 7 December 2026. Only Date is fixed, so the database's own timers still run.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T10:00:00Z'));
  router.push.mockClear();
  screen = await mount();
  for (const table of ['subtasks', 'tasks', 'task_lists', 'preferences'])
    await db.execute(`DELETE FROM ${table}`);
  await db.execute(
    "INSERT INTO task_lists (id, name, position, version) VALUES ('l1', 'Inbox', 0, 1)",
  );
  await db.execute(
    "INSERT INTO preferences (id, time_zone, default_task_list_id, version) VALUES ('p1', 'UTC', 'l1', 1)",
  );
  // The database outlives each test: wait until the previous test's Tasks have left the module.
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

describe('TasksModule', () => {
  it("lists today's open Tasks with how many are due, and leaves out other days and completed ones", async () => {
    await task('t1', 'Pay rent', '2026-12-07');
    await task('t2', 'Call Sara', '2026-12-07');
    await task('t3', 'Tomorrow thing', '2026-12-08');
    await task('t4', 'Finished', '2026-12-07', 'completed_at', [
      '2026-12-07T08:00:00Z',
    ]);
    // The rows arrive with the watch query, which can draw one before the other. The head runs its own
    // query, so its count can land after the body's rows.
    await eventually(() => {
      expect(byTestId('task-row-Pay rent')).not.toBeNull();
      expect(byTestId('task-row-Call Sara')).not.toBeNull();
      expect(byTestId('tasks-due-count')?.textContent).toBe('2 due today');
    });
    expect(byTestId('task-row-Tomorrow thing')).toBeNull();
    expect(byTestId('task-row-Finished')).toBeNull();
  });

  it('shows the time, the repeat, the Subtasks done and a priority badge on a Task row', async () => {
    await task('t1', 'Standup', '2026-12-07');
    await sync(
      `UPDATE tasks SET due_time = '09:30:00', priority = 'high',
       recurrence = '{"freq":"daily","interval":1,"end":{"type":"never"}}' WHERE id = 't1'`,
    );
    await sync(
      "INSERT INTO subtasks (id, task_id, title, completed, position, version) VALUES ('s1', 't1', 'a', 1, 0, 1), ('s2', 't1', 'b', 0, 1, 1)",
    );
    await eventually(() =>
      expect(byTestId('task-row-Standup')?.textContent).toContain(
        '1/2 Subtasks',
      ),
    );
    const text = byTestId('task-row-Standup')?.textContent ?? '';
    expect(text).toContain('09:30');
    expect(text).toContain('Daily');
    expect(byTestId('task-priority-Standup')?.textContent).toBe('High');
  });

  it('completes a Task from its tick box, which takes it off the list', async () => {
    await task('t1', 'Pay rent', '2026-12-07');
    await eventually(() =>
      expect(byTestId('task-checkbox-Pay rent')).not.toBeNull(),
    );
    expect(byTestId('task-checkbox-Pay rent')?.getAttribute('aria-label')).toBe(
      'Done: Pay rent',
    );
    await press('task-checkbox-Pay rent');
    await eventually(async () =>
      expect(
        (
          await db.get<{ completed_at: string | null }>(
            "SELECT completed_at FROM tasks WHERE id = 't1'",
          )
        ).completed_at,
      ).not.toBeNull(),
    );
    await eventually(() => expect(byTestId('task-row-Pay rent')).toBeNull());
  });

  it('opens the Task editor on a row', async () => {
    await task('t1', 'Pay rent', '2026-12-07');
    await eventually(() =>
      expect(byTestId('task-row-Pay rent')).not.toBeNull(),
    );
    await press('task-row-Pay rent');
    expect(
      (byTestId('task-editor-title') as HTMLInputElement | null)?.value,
    ).toBe('Pay rent');
  });

  it('outlines a Task row focused from the keyboard (DESIGN.md, Controls)', async () => {
    await task('t1', 'Pay rent', '2026-12-07');
    await eventually(() =>
      expect(byTestId('task-row-Pay rent')).not.toBeNull(),
    );
    // Attached for the test, since an element outside the document cannot take focus.
    document.body.appendChild(screen.container);
    try {
      const row = byTestId('task-row-Pay rent') as HTMLElement;
      await act(async () => row.focus());
      expect(row.style.outlineWidth).toBe('2px');
    } finally {
      screen.container.remove();
    }
  });

  it('opens the Tasks screen from All Tasks', async () => {
    await press('tasks-all');
    expect(router.push).toHaveBeenCalledWith('/tasks');
  });

  it('shows an empty state when nothing is due, and Add a Task creates one due today in the Default Task List', async () => {
    await eventually(() => {
      expect(byTestId('tasks-empty')).not.toBeNull();
      expect(byTestId('tasks-due-count')?.textContent).toBe('0 due today');
    });
    expect(byTestId('tasks-empty')?.textContent).toContain('Nothing due today');

    await press('tasks-empty-add');
    expect(byTestId('task-editor-due-date')).not.toBeNull();
    // The DatePicker is a button naming the day it shows.
    expect(byTestId('task-editor-due-date')?.getAttribute('aria-label')).toBe(
      'Due date: Mon 7 Dec',
    );
    // A new Task has no Subtasks yet.
    expect(byTestId('subtask-new')).toBeNull();
    await typeInto('task-editor-title', 'Buy milk');
    await press('task-editor-save');
    await eventually(async () =>
      expect(
        await db.getAll(
          "SELECT title, task_list_id, due_date FROM tasks WHERE title = 'Buy milk'",
        ),
      ).toEqual([
        { title: 'Buy milk', task_list_id: 'l1', due_date: '2026-12-07' },
      ]),
    );
    await eventually(() =>
      expect(byTestId('task-row-Buy milk')).not.toBeNull(),
    );
  });

  it('waits for the first sync while no Task List has arrived', async () => {
    await sync('DELETE FROM task_lists');
    await eventually(() => expect(byTestId('tasks-waiting')).not.toBeNull());
    expect(byTestId('tasks-waiting')?.textContent).toContain(
      'Waiting for the first sync...',
    );
  });
});

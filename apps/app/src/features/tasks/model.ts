import { localDay } from '../../core/i18n';
import type { Format, TranslationKey } from '../../core/i18n';
import type {
  SubtaskRecord,
  TaskListRecord,
  TaskRecord,
} from '../../core/sync';

export type { SubtaskRecord, TaskListRecord, TaskRecord };

/** The Preferences columns Tasks reads. */
export type PreferencesRow = {
  id: string;
  time_zone: string | null;
  default_task_list_id: string | null;
};

/** The date the User's wall clock reads in `timeZone` at `now`, as YYYY-MM-DD. */
export const localDate = localDay;

export type TaskViews = {
  today: TaskRecord[];
  overdue: TaskRecord[];
  completed: TaskRecord[];
  open: TaskRecord[];
};

/**
 * The Task views for the User's `today` (YYYY-MM-DD). A completed Task is only in `completed` (BR-04): it
 * never goes back to another view. Open Tasks run by due date, then due time, each missing one last, then by
 * title: the local query returns rows in no fixed order, and the order is read from the Task alone so it does
 * not change as a Task syncs.
 */
export function taskViews(tasks: TaskRecord[], today: string): TaskViews {
  const open = tasks
    .filter((t) => !t.completed_at)
    .sort(
      (a, b) =>
        lastIfMissing(a.due_date, b.due_date) ||
        lastIfMissing(a.due_time, b.due_time) ||
        lastIfMissing(a.title, b.title) ||
        lastIfMissing(a.id, b.id),
    );
  return {
    today: open.filter((t) => t.due_date === today),
    overdue: open.filter((t) => t.due_date && t.due_date < today),
    completed: tasks
      .filter((t) => t.completed_at)
      .sort((a, b) =>
        (b.completed_at as string).localeCompare(a.completed_at as string),
      ),
    open,
  };
}

/** Orders two optional texts by code unit, a missing one after a present one. */
function lastIfMissing(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? -1 : 1;
}

/** The Tasks of `tasks` in the Task List `listId`. */
export function inTaskList(tasks: TaskRecord[], listId: string): TaskRecord[] {
  return tasks.filter((t) => t.task_list_id === listId);
}

/** The position that puts a new Task List after every one in `lists`. */
export function nextListPosition(lists: TaskListRecord[]): number {
  return Math.max(-1, ...lists.map((l) => l.position ?? 0)) + 1;
}

/** The Tasks screen's views, in the order its switcher lists them. */
export const TASK_VIEWS = ['today', 'overdue', 'completed'] as const;
export type TaskView = (typeof TASK_VIEWS)[number];

/** The translation key naming each view. */
export const VIEW_KEY: Record<TaskView, TranslationKey> = {
  today: 'tasks.viewToday',
  overdue: 'tasks.viewOverdue',
  completed: 'tasks.viewCompleted',
};

export type RuleFreq = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

/** The recurrence JSON text for a repeat every `interval` `freq`s that never ends; null for none. */
export function ruleFor(freq: RuleFreq, interval: number): string | null {
  if (freq === 'none') return null;
  return JSON.stringify({ freq, interval, end: { type: 'never' } });
}

/** The interval of a stored recurrence; 1 when there is no rule or it does not read. */
export function ruleInterval(recurrence: string | null): number {
  try {
    const { interval } = JSON.parse(recurrence ?? '') as { interval?: unknown };
    return typeof interval === 'number' && interval >= 1 ? interval : 1;
  } catch {
    return 1;
  }
}

/**
 * The position writes that move the Task List `id` by `delta` places (-1 earlier, 1 later) in `lists`, which
 * are in display order. Every list that changes place gets its index as its position, so lists that shared a
 * position are told apart. Empty when `id` is already at that end.
 */
export function moveList(
  lists: TaskListRecord[],
  id: string,
  delta: -1 | 1,
): { id: string; position: number }[] {
  const from = lists.findIndex((l) => l.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= lists.length) return [];
  const order = [...lists];
  [order[from], order[to]] = [order[to], order[from]];
  return order.flatMap((l, position) =>
    l.position === position ? [] : [{ id: l.id, position }],
  );
}

/** The frequency of a stored recurrence; none when there is no rule or it does not read. */
export function ruleFreq(recurrence: string | null): RuleFreq {
  if (!recurrence) return 'none';
  try {
    const { freq } = JSON.parse(recurrence) as { freq?: string };
    return freq === 'daily' ||
      freq === 'weekly' ||
      freq === 'monthly' ||
      freq === 'yearly'
      ? freq
      : 'none';
  } catch {
    return 'none';
  }
}

export const PRIORITIES = ['low', 'normal', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

/** The translation key naming each priority. */
export const PRIORITY_KEY: Record<Priority, TranslationKey> = {
  low: 'tasks.priorityLow',
  normal: 'tasks.priorityNormal',
  high: 'tasks.priorityHigh',
};

/** The translation key naming each repeat frequency. */
export const FREQ_KEY: Record<RuleFreq, TranslationKey> = {
  none: 'tasks.repeatNone',
  daily: 'tasks.repeatDaily',
  weekly: 'tasks.repeatWeekly',
  monthly: 'tasks.repeatMonthly',
  yearly: 'tasks.repeatYearly',
};

/** A Task's due time as the User's digits read it, or '' without one. It names no instant, so no zone applies. */
export function wallClock(dueTime: string | null, format: Format): string {
  const [hours, minutes] = (dueTime ?? '').split(':').map(Number);
  const pad = (n: number) => format.number(n, { minimumIntegerDigits: 2 });
  return dueTime && !Number.isNaN(hours) && !Number.isNaN(minutes)
    ? `${pad(hours as number)}:${pad(minutes as number)}`
    : '';
}

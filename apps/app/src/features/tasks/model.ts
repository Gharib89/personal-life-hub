import { localDay } from '../../core/i18n';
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
 * never goes back to another view.
 */
export function taskViews(tasks: TaskRecord[], today: string): TaskViews {
  const open = tasks
    .filter((t) => !t.completed_at)
    .sort((a, b) => {
      if (a.due_date === b.due_date) return 0;
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date < b.due_date ? -1 : 1;
    });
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

export type RuleFreq = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

/** The recurrence JSON text for a repeat every `interval` `freq`s that never ends; null for none. */
export function ruleFor(freq: RuleFreq, interval: number): string | null {
  if (freq === 'none') return null;
  return JSON.stringify({ freq, interval, end: { type: 'never' } });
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

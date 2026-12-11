import { deviceTimeZone, useMinuteClock } from '../../../core/i18n';
import { useDatabase, useSyncedQuery } from '../../../core/sync';
import * as repo from '../data/tasksRepository';
import type { TaskFields } from '../data/tasksRepository';
import { localDate, taskViews } from '../model';
import type {
  PreferencesRow,
  SubtaskRecord,
  TaskListRecord,
  TaskRecord,
  TaskViews,
} from '../model';

/**
 * The User's Task Lists, Tasks and Subtasks, the Task views for the User's `today` (YYYY-MM-DD, in their
 * Preferences time zone, else the device's), the Default Task List (the Preference, else the first list; none
 * until the Preferences have loaded), and
 * the writes bound to the database.
 */
export function useTasks() {
  const db = useDatabase();
  const lists = useSyncedQuery<TaskListRecord>(repo.taskListsQuery);
  const tasks = useSyncedQuery<TaskRecord>(repo.tasksQuery);
  const subtasks = useSyncedQuery<SubtaskRecord>(repo.subtasksQuery);
  const prefs = useSyncedQuery<PreferencesRow>(repo.taskPreferencesQuery)[0];

  // Today and Overdue roll at the User's midnight with no sync.
  const now = useMinuteClock();
  const today = localDate(prefs?.time_zone || deviceTimeZone(), now);
  const views: TaskViews = taskViews(tasks, today);
  const preferred = lists.find((l) => l.id === prefs?.default_task_list_id);

  return {
    lists,
    tasks,
    today,
    subtasksFor: (taskId: string) =>
      subtasks.filter((s) => s.task_id === taskId),
    views,
    // None until the Preferences have arrived: falling back to the first Task List before then would file a
    // quick-added Task in a list that is not the Default.
    defaultListId: prefs ? (preferred ?? lists[0])?.id : undefined,
    createTaskList: (name: string, position: number) =>
      repo.createTaskList(db, name, position),
    renameTaskList: (id: string, name: string) =>
      repo.renameTaskList(db, id, name),
    moveTaskList: (id: string, position: number) =>
      repo.moveTaskList(db, id, position),
    createTask: (listId: string, fields: TaskFields) =>
      repo.createTask(db, listId, fields),
    updateTask: (id: string, fields: TaskFields) =>
      repo.updateTask(db, id, fields),
    completeTask: (id: string) => repo.completeTask(db, id, new Date()),
    uncompleteTask: (id: string) => repo.uncompleteTask(db, id),
    moveTask: (id: string, listId: string) => repo.moveTask(db, id, listId),
    createSubtask: (taskId: string, title: string, position: number) =>
      repo.createSubtask(db, taskId, title, position),
    setSubtaskCompleted: (id: string, done: boolean) =>
      repo.setSubtaskCompleted(db, id, done),
    deleteSubtask: (id: string) => repo.deleteSubtask(db, id),
  };
}

/** What `useTasks` returns, for the components a screen hands it to. */
export type Tasks = ReturnType<typeof useTasks>;

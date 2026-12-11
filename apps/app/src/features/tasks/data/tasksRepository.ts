import type { AbstractPowerSyncDatabase } from '@powersync/common';
import {
  localCreate,
  localDelete,
  localWrite,
  newId,
} from '../../../core/sync';

export const taskListsQuery =
  'SELECT * FROM task_lists ORDER BY position, name';
export const tasksQuery = 'SELECT * FROM tasks';
export const subtasksQuery = 'SELECT * FROM subtasks ORDER BY position';
/** The User's zone and Default Task List, from their one Preferences row. */
export const taskPreferencesQuery =
  'SELECT id, time_zone, default_task_list_id FROM preferences LIMIT 1';

/** What the User sets on a Task; due_date is YYYY-MM-DD, due_time HH:MM, recurrence the rule's JSON text. */
export type TaskFields = {
  title?: string;
  notes?: string;
  due_date?: string | null;
  due_time?: string | null;
  priority?: 'low' | 'normal' | 'high';
  recurrence?: string | null;
};

export async function createTaskList(
  db: AbstractPowerSyncDatabase,
  name: string,
  position: number,
): Promise<string> {
  const id = await newId(db);
  await localCreate(db, 'task_lists', id, { name, position });
  return id;
}

export const renameTaskList = (
  db: AbstractPowerSyncDatabase,
  id: string,
  name: string,
): Promise<void> => localWrite(db, 'task_lists', id, { name });

export const moveTaskList = (
  db: AbstractPowerSyncDatabase,
  id: string,
  position: number,
): Promise<void> => localWrite(db, 'task_lists', id, { position });

export async function createTask(
  db: AbstractPowerSyncDatabase,
  listId: string,
  fields: TaskFields,
): Promise<string> {
  const id = await newId(db);
  await localCreate(db, 'tasks', id, { ...fields, task_list_id: listId });
  return id;
}

export const updateTask = (
  db: AbstractPowerSyncDatabase,
  id: string,
  fields: TaskFields,
): Promise<void> => localWrite(db, 'tasks', id, fields);

export const completeTask = (
  db: AbstractPowerSyncDatabase,
  id: string,
  now: Date,
): Promise<void> =>
  localWrite(db, 'tasks', id, { completed_at: now.toISOString() });

export const uncompleteTask = (
  db: AbstractPowerSyncDatabase,
  id: string,
): Promise<void> => localWrite(db, 'tasks', id, { completed_at: null });

export const moveTask = (
  db: AbstractPowerSyncDatabase,
  id: string,
  listId: string,
): Promise<void> => localWrite(db, 'tasks', id, { task_list_id: listId });

export async function createSubtask(
  db: AbstractPowerSyncDatabase,
  taskId: string,
  title: string,
  position: number,
): Promise<string> {
  const id = await newId(db);
  await localCreate(db, 'subtasks', id, {
    task_id: taskId,
    title,
    position,
    completed: 0,
  });
  return id;
}

export const setSubtaskCompleted = (
  db: AbstractPowerSyncDatabase,
  id: string,
  done: boolean,
): Promise<void> => localWrite(db, 'subtasks', id, { completed: done ? 1 : 0 });

export const deleteSubtask = (
  db: AbstractPowerSyncDatabase,
  id: string,
): Promise<void> => localDelete(db, 'subtasks', id);

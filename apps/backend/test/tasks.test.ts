import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
beforeAll(async () => {
  s = await createStack();
});
afterAll(async () => {
  await s.close();
});

type User = { sub: string; token: string };

async function newUser(): Promise<User> {
  const sub = randomUUID();
  const token = await s.token(sub);
  await s.call('POST', '/v1/account', {}, token);
  return { sub, token };
}

function send(u: User, change: object) {
  return s.call('POST', '/v1/changes', change, u.token);
}

async function put(u: User, table: string, data: object, id = randomUUID()) {
  const res = await send(u, { table, op: 'PUT', id, data });
  return { res, id };
}

const patch = (
  u: User,
  table: string,
  id: string,
  data: object,
  baseVersion = 1,
) => send(u, { table, op: 'PATCH', id, data, baseVersion });

const row = async (table: string, id: string) =>
  (await s.pool.query(`select * from ${table} where id = $1`, [id])).rows[0];

const tasksOf = async (sub: string) =>
  (
    await s.pool.query(
      `select id, title, to_char(due_date, 'YYYY-MM-DD') as due, completed_at, recurrence
       from tasks where user_id = $1 order by due_date, created_at`,
      [sub],
    )
  ).rows;

async function newList(u: User, name = 'Home') {
  const { res, id } = await put(u, 'task_lists', { name, position: 1 });
  expect(res.status).toBe(200);
  return id;
}

describe('Task Lists', () => {
  it('creates a Task List the device named, owned by the User, at version 1', async () => {
    const u = await newUser();
    s.clock.set(new Date('2026-12-08T09:00:00Z'));
    const { res, id } = await put(u, 'task_lists', {
      name: ' Home ',
      position: 2,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: 'applied', version: 1 });
    expect(await row('task_lists', id)).toMatchObject({
      user_id: u.sub,
      name: 'Home',
      source: 'local',
      position: 2,
      version: 1,
    });
  });

  it('renames and reorders a Task List', async () => {
    const u = await newUser();
    const id = await newList(u);
    const res = await patch(u, 'task_lists', id, {
      name: 'House',
      position: 0,
    });
    expect(await res.json()).toEqual({ outcome: 'applied', version: 2 });
    expect(await row('task_lists', id)).toMatchObject({
      name: 'House',
      position: 0,
    });
  });

  it('answers a create sent again after it was applied as applied, creating nothing more', async () => {
    const u = await newUser();
    const id = randomUUID();
    const change = {
      table: 'task_lists',
      op: 'PUT',
      id,
      data: { name: 'Home' },
      changeId: 'device-1:7',
    };
    expect((await send(u, change)).status).toBe(200);
    const again = await send(u, change);
    expect(await again.json()).toEqual({ outcome: 'applied', version: 1 });
    const other = await send(u, { ...change, changeId: 'device-1:8' });
    expect(await other.json()).toEqual({
      outcome: 'rejected',
      reason: 'already_exists',
    });
  });

  it('rejects a create that leaves out a required field or names an unknown one', async () => {
    const u = await newUser();
    expect(
      await (await put(u, 'task_lists', { position: 1 })).res.json(),
    ).toEqual({ outcome: 'rejected', reason: 'missing_field' });
    expect(
      await (
        await put(u, 'task_lists', { name: 'Home', source: 'microsoft' })
      ).res.json(),
    ).toEqual({ outcome: 'rejected', reason: 'unknown_field' });
  });
});

describe('Tasks', () => {
  it('creates a Task with every field on one of the User’s Task Lists', async () => {
    const u = await newUser();
    const list = await newList(u);
    const { res, id } = await put(u, 'tasks', {
      task_list_id: list,
      title: 'Pay rent',
      notes: 'Transfer before noon',
      due_date: '2026-12-10',
      due_time: '09:30',
      priority: 'high',
      recurrence: JSON.stringify({
        freq: 'monthly',
        interval: 1,
        end: { type: 'never' },
      }),
    });

    expect(res.status).toBe(200);
    const task = await row('tasks', id);
    expect(task).toMatchObject({
      user_id: u.sub,
      task_list_id: list,
      title: 'Pay rent',
      notes: 'Transfer before noon',
      due_time: '09:30:00',
      priority: 'high',
      recurrence: { freq: 'monthly', interval: 1, end: { type: 'never' } },
      completed_at: null,
    });
  });

  it('refuses a Task on another User’s Task List, or one that does not exist', async () => {
    const u = await newUser();
    const stranger = await newUser();
    const theirs = await newList(stranger);
    for (const task_list_id of [theirs, randomUUID()])
      expect(
        await (await put(u, 'tasks', { task_list_id, title: 'X' })).res.json(),
      ).toEqual({ outcome: 'rejected', reason: 'invalid_task_list' });
  });

  it('rejects a due time with no due date as a broken rule, not a fault', async () => {
    const u = await newUser();
    const list = await newList(u);
    const { res } = await put(u, 'tasks', {
      task_list_id: list,
      title: 'X',
      due_time: '09:00',
    });
    expect(await res.json()).toEqual({
      outcome: 'rejected',
      reason: 'breaks_rule',
    });
  });

  it('moves a Task to another of the User’s Task Lists', async () => {
    const u = await newUser();
    const home = await newList(u, 'Home');
    const work = await newList(u, 'Work');
    const { id } = await put(u, 'tasks', { task_list_id: home, title: 'X' });
    expect((await patch(u, 'tasks', id, { task_list_id: work })).status).toBe(
      200,
    );
    expect((await row('tasks', id)).task_list_id).toBe(work);
  });

  it('BR-04: a completed Task stays a Task, and uncompleting it brings it back', async () => {
    const u = await newUser();
    const list = await newList(u);
    const { id } = await put(u, 'tasks', { task_list_id: list, title: 'X' });

    await patch(u, 'tasks', id, { completed_at: '2026-12-08T10:00:00.000Z' });
    expect((await row('tasks', id)).completed_at.toISOString()).toBe(
      '2026-12-08T10:00:00.000Z',
    );
    await patch(u, 'tasks', id, { completed_at: null }, 2);
    expect((await row('tasks', id)).completed_at).toBeNull();
  });

  it('BR-04: completing a Recurring Task leaves it completed and creates exactly one next Task with the same Subtasks uncompleted', async () => {
    const u = await newUser();
    const list = await newList(u);
    const { id } = await put(u, 'tasks', {
      task_list_id: list,
      title: 'Water plants',
      due_date: '2026-12-08',
      due_time: '08:00',
      priority: 'low',
      recurrence: {
        freq: 'weekly',
        interval: 1,
        end: { type: 'count', count: 3 },
      },
    });
    for (const [title, position] of [
      ['Balcony', 0],
      ['Kitchen', 1],
    ] as const) {
      const sub = await put(u, 'subtasks', { task_id: id, title, position });
      expect(sub.res.status).toBe(200);
      await patch(u, 'subtasks', sub.id, { completed: 1 });
    }

    const res = await patch(u, 'tasks', id, {
      completed_at: '2026-12-08T10:00:00.000Z',
    });
    expect(res.status).toBe(200);

    const [done, next, ...rest] = await tasksOf(u.sub);
    expect(rest).toEqual([]);
    expect(done).toMatchObject({ id, due: '2026-12-08' });
    expect(done.completed_at).not.toBeNull();
    expect(next).toMatchObject({
      title: 'Water plants',
      due: '2026-12-15',
      completed_at: null,
      recurrence: {
        freq: 'weekly',
        interval: 1,
        end: { type: 'count', count: 2 },
      },
    });
    expect(await row('tasks', next.id)).toMatchObject({
      task_list_id: list,
      due_time: '08:00:00',
      priority: 'low',
      version: 1,
    });
    const subtasks = (
      await s.pool.query(
        'select title, completed from subtasks where task_id = $1 order by position',
        [next.id],
      )
    ).rows;
    expect(subtasks).toEqual([
      { title: 'Balcony', completed: false },
      { title: 'Kitchen', completed: false },
    ]);

    // Uncompleting and completing it again creates no second Task.
    await patch(u, 'tasks', id, { completed_at: null }, 2);
    await patch(u, 'tasks', id, { completed_at: '2026-12-08T11:00:00Z' }, 3);
    expect(await tasksOf(u.sub)).toHaveLength(2);
  });

  it('creates no next Task once the rule has ended', async () => {
    const u = await newUser();
    const list = await newList(u);
    const { id } = await put(u, 'tasks', {
      task_list_id: list,
      title: 'Last one',
      due_date: '2026-12-08',
      recurrence: {
        freq: 'daily',
        interval: 1,
        end: { type: 'count', count: 1 },
      },
    });
    await patch(u, 'tasks', id, { completed_at: '2026-12-08T10:00:00Z' });
    expect(await tasksOf(u.sub)).toHaveLength(1);
  });
});

describe('Subtasks', () => {
  it('refuses a Subtask of another User’s Task', async () => {
    const u = await newUser();
    const stranger = await newUser();
    const { id: theirs } = await put(stranger, 'tasks', {
      task_list_id: await newList(stranger),
      title: 'X',
    });
    expect(
      await (
        await put(u, 'subtasks', { task_id: theirs, title: 'Y' })
      ).res.json(),
    ).toEqual({ outcome: 'rejected', reason: 'invalid_task' });
  });

  async function newSubtask(u: User) {
    const { id: task } = await put(u, 'tasks', {
      task_list_id: await newList(u),
      title: 'Plan',
    });
    const { res, id } = await put(u, 'subtasks', { task_id: task, title: 'Y' });
    expect(res.status).toBe(200);
    return { task, id };
  }

  const remove = (u: User, table: string, id: string, baseVersion = 1) =>
    send(u, { table, op: 'DELETE', id, data: {}, baseVersion });

  it('removes the User’s own Subtask', async () => {
    const u = await newUser();
    const { id } = await newSubtask(u);
    const res = await remove(u, 'subtasks', id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: 'applied', version: 2 });
    expect(await row('subtasks', id)).toBeUndefined();
  });

  it('answers a removal sent again after it was applied as applied', async () => {
    const u = await newUser();
    const { id } = await newSubtask(u);
    const change = {
      table: 'subtasks',
      op: 'DELETE',
      id,
      data: {},
      baseVersion: 1,
      changeId: `device:${randomUUID()}`,
    };
    expect((await send(u, change)).status).toBe(200);
    expect(await (await send(u, change)).json()).toEqual({
      outcome: 'applied',
      version: 2,
    });
  });

  it('refuses to remove another User’s Subtask', async () => {
    const u = await newUser();
    const stranger = await newUser();
    const { id } = await newSubtask(stranger);
    expect(await (await remove(u, 'subtasks', id)).json()).toEqual({
      outcome: 'rejected',
      reason: 'not_your_row',
    });
    expect(await row('subtasks', id)).toBeDefined();
  });

  it('answers a removal made against an older version as a Sync Conflict', async () => {
    const u = await newUser();
    const { id } = await newSubtask(u);
    expect((await patch(u, 'subtasks', id, { completed: 1 })).status).toBe(200);
    const res = await remove(u, 'subtasks', id, 1);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      outcome: 'sync_conflict',
      currentVersion: 2,
    });
    expect(await row('subtasks', id)).toBeDefined();
  });

  it('refuses a removal on a table that has not opted in to deletes', async () => {
    const u = await newUser();
    const { task } = await newSubtask(u);
    expect(await (await remove(u, 'tasks', task)).json()).toEqual({
      outcome: 'rejected',
      reason: 'unsupported_op',
    });
    expect(await row('tasks', task)).toBeDefined();
  });
});

describe('Default Task List', () => {
  it('starts as the Local Task List provisioning creates', async () => {
    const u = await newUser();
    const prefs = await row('preferences', u.sub);
    const local = (
      await s.pool.query('select id from task_lists where user_id = $1', [
        u.sub,
      ])
    ).rows;
    expect(local).toHaveLength(1);
    expect(prefs.default_task_list_id).toBe(local[0].id);
  });

  it('is set to another of the User’s Task Lists, never a stranger’s', async () => {
    const u = await newUser();
    const stranger = await newUser();
    const home = await newList(u);
    const res = await patch(u, 'preferences', u.sub, {
      default_task_list_id: home,
    });
    expect(res.status).toBe(200);
    expect((await row('preferences', u.sub)).default_task_list_id).toBe(home);

    const theirs = await newList(stranger);
    expect(
      await (
        await patch(
          u,
          'preferences',
          u.sub,
          { default_task_list_id: theirs },
          2,
        )
      ).json(),
    ).toEqual({ outcome: 'rejected', reason: 'invalid_task_list' });
  });
});

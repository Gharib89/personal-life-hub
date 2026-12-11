import { describe, expect, it } from 'vitest';
import {
  localDate,
  moveList,
  ruleFor,
  ruleFreq,
  ruleInterval,
  taskViews,
} from '../model';
import type { TaskListRecord, TaskRecord } from '../model';

const task = (over: Partial<TaskRecord>): TaskRecord =>
  ({
    id: 't',
    title: 't',
    due_date: null,
    completed_at: null,
    ...over,
  }) as TaskRecord;

describe('localDate', () => {
  it('reads the wall clock of the zone', () => {
    const now = new Date('2026-12-03T23:30:00Z');
    expect(localDate('UTC', now)).toBe('2026-12-03');
    expect(localDate('Africa/Cairo', now)).toBe('2026-12-04');
  });

  it('falls back to UTC for an unknown zone', () => {
    expect(localDate('Mars/Base', new Date('2026-12-03T23:30:00Z'))).toBe(
      '2026-12-03',
    );
  });
});

describe('taskViews', () => {
  it('puts a Task due on the User day in today and an earlier one in overdue, by the User time zone', () => {
    const now = new Date('2026-12-03T23:30:00Z');
    const tasks = [
      task({ id: 'a', due_date: '2026-12-04' }),
      task({ id: 'b', due_date: '2026-12-03' }),
    ];
    const views = taskViews(tasks, localDate('Africa/Cairo', now));
    expect(views.today.map((x) => x.id)).toEqual(['a']);
    expect(views.overdue.map((x) => x.id)).toEqual(['b']);
  });

  it('BR-04: a completed Task stays in the completed view and leaves the others', () => {
    const done = task({
      id: 'c',
      due_date: '2026-12-04',
      completed_at: '2026-12-04T08:00:00.000Z',
    });
    const views = taskViews([done], '2026-12-04');
    expect(views.completed).toEqual([done]);
    expect(views.today).toEqual([]);
    expect(views.overdue).toEqual([]);
    expect(views.open).toEqual([]);
  });

  it('orders completed newest first, and open by due date with undated last', () => {
    const views = taskViews(
      [
        task({ id: 'u' }),
        task({ id: 'late', due_date: '2026-12-09' }),
        task({ id: 'soon', due_date: '2026-12-05' }),
        task({ id: 'c1', completed_at: '2026-12-01T00:00:00.000Z' }),
        task({ id: 'c2', completed_at: '2026-12-02T00:00:00.000Z' }),
      ],
      '2026-12-04',
    );
    expect(views.open.map((x) => x.id)).toEqual(['soon', 'late', 'u']);
    expect(views.completed.map((x) => x.id)).toEqual(['c2', 'c1']);
  });

  it('orders Tasks due the same day by due time, untimed last, then by title, whatever order they arrive in', () => {
    const day = '2026-12-04';
    const rows = [
      task({ id: 'w', title: 'Water the plants', due_date: day }),
      task({ id: 'l', title: 'Lunch', due_date: day, due_time: '13:00:00' }),
      task({ id: 'b', title: 'Buy bread', due_date: day }),
      task({ id: 'p', title: 'Pay', due_date: day, due_time: '09:30:00' }),
    ];
    for (const order of [rows, [...rows].reverse()]) {
      expect(taskViews(order, day).today.map((x) => x.id)).toEqual([
        'p',
        'l',
        'b',
        'w',
      ]);
    }
  });
});

describe('recurrence rule text', () => {
  it('writes no rule for none', () => {
    expect(ruleFor('none', 1)).toBeNull();
  });

  it('writes a rule that never ends and reads its frequency back', () => {
    const text = ruleFor('weekly', 2);
    expect(JSON.parse(text as string)).toEqual({
      freq: 'weekly',
      interval: 2,
      end: { type: 'never' },
    });
    expect(ruleFreq(text)).toBe('weekly');
  });

  it('reads none from no rule or text it cannot parse', () => {
    expect(ruleFreq(null)).toBe('none');
    expect(ruleFreq('not json')).toBe('none');
  });

  it('reads the interval back, and 1 when there is none', () => {
    expect(ruleInterval(ruleFor('daily', 3))).toBe(3);
    expect(ruleInterval(null)).toBe(1);
    expect(ruleInterval('not json')).toBe(1);
  });
});

describe('moveList', () => {
  const list = (id: string, position: number | null) =>
    ({ id, position }) as TaskListRecord;

  it('swaps a list with its neighbour', () => {
    const lists = [list('a', 0), list('b', 1), list('c', 2)];
    expect(moveList(lists, 'c', -1)).toEqual([
      { id: 'c', position: 1 },
      { id: 'b', position: 2 },
    ]);
  });

  it('tells apart lists that shared a position', () => {
    expect(moveList([list('a', 0), list('b', 0)], 'b', -1)).toEqual([
      { id: 'a', position: 1 },
    ]);
    expect(moveList([list('a', null), list('b', null)], 'a', 1)).toEqual([
      { id: 'b', position: 0 },
      { id: 'a', position: 1 },
    ]);
  });

  it('writes nothing at either end', () => {
    const lists = [list('a', 0), list('b', 1)];
    expect(moveList(lists, 'a', -1)).toEqual([]);
    expect(moveList(lists, 'b', 1)).toEqual([]);
  });
});

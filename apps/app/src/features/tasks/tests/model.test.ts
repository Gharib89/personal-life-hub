import { describe, expect, it } from 'vitest';
import { localDate, ruleFor, ruleFreq, taskViews } from '../model';
import type { TaskRecord } from '../model';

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
});

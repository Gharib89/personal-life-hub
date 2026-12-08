import { describe, expect, it } from 'vitest';
import { nextRecurrence, type Recurrence } from '../src/recurrence.ts';
import { validRecurrence } from '../src/validation.ts';

const never = { type: 'never' } as const;

describe('nextRecurrence', () => {
  it('steps a daily rule by its interval', () => {
    expect(
      nextRecurrence({ freq: 'daily', interval: 3, end: never }, '2026-12-30'),
    ).toEqual({
      dueDate: '2027-01-02',
      rule: { freq: 'daily', interval: 3, end: never },
    });
  });

  it('takes the next chosen weekday, then skips to the week the interval names', () => {
    // 2026-12-07 is a Monday; Monday and Thursday every second week.
    const rule = {
      freq: 'weekly',
      interval: 2,
      weekdays: [1, 4],
      end: never,
    } as const;
    expect(nextRecurrence(rule, '2026-12-07')?.dueDate).toBe('2026-12-10');
    expect(nextRecurrence(rule, '2026-12-10')?.dueDate).toBe('2026-12-21');
  });

  it("repeats a weekly rule with no weekdays on the due date's own weekday", () => {
    expect(
      nextRecurrence({ freq: 'weekly', interval: 1, end: never }, '2026-12-09')
        ?.dueDate,
    ).toBe('2026-12-16');
  });

  it('skips a month that lacks the date, as both providers do', () => {
    expect(
      nextRecurrence({ freq: 'monthly', interval: 1, end: never }, '2027-01-31')
        ?.dueDate,
    ).toBe('2027-03-31');
  });

  it('keeps the nth weekday of the month, the last one for a fifth', () => {
    // 2026-12-08 is the second Tuesday of December; 2026-12-29 the fifth.
    const rule = {
      freq: 'monthly',
      interval: 1,
      monthlyBy: 'weekday',
      end: never,
    } as const;
    expect(nextRecurrence(rule, '2026-12-08')?.dueDate).toBe('2027-01-12');
    expect(nextRecurrence(rule, '2026-12-29')?.dueDate).toBe('2027-01-26');
  });

  it('keeps the last weekday across rolls, though a successor falls on a fourth', () => {
    const rule = {
      freq: 'monthly',
      interval: 1,
      monthlyBy: 'weekday',
      end: never,
    } as const;
    // Each Task's rule is the one the previous roll returned, as rollRecurringTask copies it.
    const dates: string[] = [];
    let step = { dueDate: '2026-12-29', rule: rule as Recurrence };
    for (let i = 0; i < 3; i++) {
      step = nextRecurrence(step.rule, step.dueDate)!;
      dates.push(step.dueDate);
    }
    expect(dates).toEqual(['2027-01-26', '2027-02-23', '2027-03-30']);
    // The carried rule comes back in the next Task's edits, so the write API accepts it.
    expect(validRecurrence(step.rule)).toEqual(step.rule);
  });

  it('skips to the next leap year for 29 February', () => {
    expect(
      nextRecurrence({ freq: 'yearly', interval: 1, end: never }, '2028-02-29')
        ?.dueDate,
    ).toBe('2032-02-29');
  });

  it('ends at the until date', () => {
    const rule = {
      freq: 'daily',
      interval: 1,
      end: { type: 'until', date: '2026-12-10' },
    } as const;
    expect(nextRecurrence(rule, '2026-12-09')?.dueDate).toBe('2026-12-10');
    expect(nextRecurrence(rule, '2026-12-10')).toBeNull();
  });

  it('counts down the occurrences left, ending at the last', () => {
    const rule = {
      freq: 'daily',
      interval: 1,
      end: { type: 'count', count: 2 },
    } as const;
    expect(nextRecurrence(rule, '2026-12-09')).toEqual({
      dueDate: '2026-12-10',
      rule: { ...rule, end: { type: 'count', count: 1 } },
    });
    expect(
      nextRecurrence(
        { ...rule, end: { type: 'count', count: 1 } },
        '2026-12-10',
      ),
    ).toBeNull();
  });
});

describe('validRecurrence', () => {
  it('accepts a rule of the shared pattern set, as JSON text too', () => {
    const rule = { freq: 'weekly', interval: 1, weekdays: [0, 6], end: never };
    expect(validRecurrence(rule)).toEqual(rule);
    expect(validRecurrence(JSON.stringify(rule))).toEqual(rule);
  });

  it.each([
    ['an unknown frequency', { freq: 'hourly', interval: 1, end: never }],
    ['a zero interval', { freq: 'daily', interval: 0, end: never }],
    [
      'weekdays on a daily rule',
      { freq: 'daily', interval: 1, weekdays: [1], end: never },
    ],
    [
      'a weekday out of range',
      { freq: 'weekly', interval: 1, weekdays: [7], end: never },
    ],
    [
      'a count below one',
      { freq: 'daily', interval: 1, end: { type: 'count', count: 0 } },
    ],
    [
      'an until that is no date',
      {
        freq: 'daily',
        interval: 1,
        end: { type: 'until', date: '2026-02-30' },
      },
    ],
    ['an unknown key', { freq: 'daily', interval: 1, end: never, byHour: 3 }],
    ['unreadable JSON', '{freq'],
    ['no rule at all', null],
  ])('refuses %s', (_, rule) => {
    expect(validRecurrence(rule)).toBeNull();
  });
});

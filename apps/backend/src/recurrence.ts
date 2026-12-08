// The shared recurrence pattern set (ADR 0008): daily, weekly on chosen days, monthly by date or by
// nth weekday, yearly, each at any interval and ending by date, by count or never. Dates are calendar
// dates (YYYY-MM-DD) with no zone: a rule steps days, not instants.

export type RecurrenceEnd =
  | { type: 'never' }
  | { type: 'until'; date: string }
  // The occurrences left, this one included.
  | { type: 'count'; count: number };

export type Recurrence = {
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  // Weekly only: 0 = Sunday ... 6 = Saturday. Absent, the due date's own weekday.
  weekdays?: readonly number[];
  // Monthly only: the due date's day of the month (default), its nth weekday (a fifth means the last), or
  // the month's last such weekday. A roll from a fifth weekday carries 'lastWeekday', since its successor
  // can fall on a fourth, which would otherwise become the rule's ordinal.
  monthlyBy?: 'date' | 'weekday' | 'lastWeekday';
  end: RecurrenceEnd;
};

const DAY = 86_400_000;
const toDays = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;
const fromDays = (days: number) =>
  new Date(days * DAY).toISOString().slice(0, 10);
const weekday = (days: number) => new Date(days * DAY).getUTCDay();
const daysInMonth = (year: number, month0: number) =>
  new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
const ymd = (date: string) =>
  date.split('-').map(Number) as [number, number, number];
const dayOf = (year: number, month0: number, day: number) =>
  Date.UTC(year, month0, day) / DAY;

// A month or year that lacks the date is skipped, as Microsoft and Google both do (RFC 5545).
function stepMonths(rule: Recurrence, date: string, months: number): number {
  const [year, month, day] = ymd(date);
  const nth = Math.ceil(day / 7);
  const wd = weekday(toDays(date));
  for (let k = 1; ; k++) {
    const m = month - 1 + months * k;
    const y = year + Math.floor(m / 12);
    const m0 = ((m % 12) + 12) % 12;
    if (
      rule.freq === 'monthly' &&
      rule.monthlyBy &&
      rule.monthlyBy !== 'date'
    ) {
      // The nth such weekday; a fifth one means the month's last.
      const first = ((wd - weekday(dayOf(y, m0, 1)) + 7) % 7) + 1;
      let d = first + ((rule.monthlyBy === 'lastWeekday' ? 5 : nth) - 1) * 7;
      if (d > daysInMonth(y, m0)) d -= 7;
      return dayOf(y, m0, d);
    }
    if (day <= daysInMonth(y, m0)) return dayOf(y, m0, day);
  }
}

function nextDay(rule: Recurrence, date: string): number {
  const from = toDays(date);
  switch (rule.freq) {
    case 'daily':
      return from + rule.interval;
    case 'weekly': {
      const days = rule.weekdays ?? [weekday(from)];
      // Weeks start on Monday; only every interval-th week from the due date's week counts.
      const weekStart = from - ((weekday(from) + 6) % 7);
      for (let d = from + 1; ; d++) {
        const week = Math.floor((d - weekStart) / 7);
        if (week % rule.interval === 0 && days.includes(weekday(d))) return d;
      }
    }
    case 'monthly':
      return stepMonths(rule, date, rule.interval);
    case 'yearly':
      return stepMonths(rule, date, 12 * rule.interval);
  }
}

/**
 * The next due date after `dueDate` under `rule`, and the rule the next Task carries (a count rule
 * counts one down), or null when the rule has ended.
 */
export function nextRecurrence(
  rule: Recurrence,
  dueDate: string,
): { dueDate: string; rule: Recurrence } | null {
  if (rule.end.type === 'count' && rule.end.count <= 1) return null;
  const next = fromDays(nextDay(rule, dueDate));
  if (rule.end.type === 'until' && next > rule.end.date) return null;
  const fifth =
    rule.monthlyBy === 'weekday' && Math.ceil(ymd(dueDate)[2] / 7) === 5;
  return {
    dueDate: next,
    rule: {
      ...rule,
      ...(fifth ? { monthlyBy: 'lastWeekday' as const } : {}),
      ...(rule.end.type === 'count'
        ? { end: { type: 'count' as const, count: rule.end.count - 1 } }
        : {}),
    },
  };
}

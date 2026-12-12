/** The languages the app has translation files for. */
export type Language = 'en' | 'ar';

/** The Preferences that decide how dates, times and numbers read. */
export type LocaleSettings = {
  language: Language;
  /** An IANA zone; one the runtime does not know renders in UTC. */
  timeZone: string;
  hijri: boolean;
  /** Whole days, -2 to +2 (GLOSSARY: Hijri Adjustment). */
  hijriAdjustment: number;
  /** The day a week starts on, 0 Sunday to 6 Saturday, as `first_day_of_week` counts. */
  firstDay: number;
};

export type Format = {
  /** The gregorian date in the User's zone, then the hijri date when hijri display is on. */
  date(instant: Date): string;
  /** A calendar day given as YYYY-MM-DD, such as a due date: the same day in every zone, hijri as `date`. */
  day(isoDate: string): string;
  time(instant: Date): string;
  /** The hour of the User's day, 0 to 23, in the User's zone. */
  hour(instant: Date): number;
  number(n: number, options?: Intl.NumberFormatOptions): string;
  /** 0 is Sunday, as `first_day_of_week` counts. */
  weekday(day: number): string;
  /** A weekday's name short enough for a calendar's column head: two letters in English, one in Arabic. */
  weekdayShort(day: number): string;
  /** A calendar day given as YYYY-MM-DD, short, such as Wed 9 Dec. */
  dayShort(isoDate: string): string;
  /** A calendar day given as YYYY-MM-DD, as a row of a month's table names it: the short weekday and the day, such as Tue 1. */
  weekdayDay(isoDate: string): string;
  /** The month and year of a calendar day given as YYYY-MM-DD, such as December 2026. */
  monthYear(isoDate: string): string;
  /** A time of day given as 24-hour HH:MM, in the language's digits. */
  clock(hhmm: string): string;
  /**
   * The 24-hour HH:MM wall time of `instant` in `timeZone`, in the language's digits: the zone is the caller's,
   * not the User's, as a prayer time reads on the Default Location's clock. A zone the runtime does not know
   * reads as UTC.
   */
  clockAt(instant: Date, timeZone: string): string;
  /**
   * The day and month of the Umm al-Qura date of a calendar day given as YYYY-MM-DD, such as 21 Jumada II,
   * moved by the Hijri Adjustment, whether or not hijri display is on.
   */
  hijriDay(isoDate: string): string;
  /**
   * The Umm al-Qura months, with the year, that the gregorian days from `firstIso` to `lastIso` (YYYY-MM-DD)
   * fall in, moved by the Hijri Adjustment: Jumada II – Rajab 1448, one month alone as Rajab 1448, and each
   * month with its own year across a hijri year end.
   */
  hijriSpan(firstIso: string, lastIso: string): string;
  /** The User's calendar day `instant` falls on, in their zone, as YYYY-MM-DD. */
  isoDay(instant: Date): string;
  /** A currency's name, such as US dollar, from its ISO 4217 code; the code itself where the runtime has no name. */
  currency(code: string): string;
};

// Arabic pins Arabic-Indic digits: CLDR's default numbering for plain `ar` has moved to Latin digits, and the
// web's ICU and Hermes's need not agree on which they ship. Unicode extension tags rather than the newer
// `calendar` and `numberingSystem` options, which older Intl implementations ignore.
const tags: Record<Language, { plain: string; hijri: string }> = {
  en: { plain: 'en', hijri: 'en-u-ca-islamic-umalqura' },
  ar: { plain: 'ar-u-nu-arab', hijri: 'ar-u-ca-islamic-umalqura-nu-arab' },
};

const DAY = { year: 'numeric', month: 'numeric', day: 'numeric' } as const;

function knownZone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions()
      .timeZone;
  } catch {
    return 'UTC';
  }
}

/** The calendar day `instant` falls on in `timeZone`, as YYYY-MM-DD; a zone the runtime does not know reads as UTC. */
export function localDay(timeZone: string, instant: Date): string {
  // The en-CA locale writes a numeric date as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA-u-ca-gregory-nu-latn', {
    ...DAY,
    month: '2-digit',
    day: '2-digit',
    timeZone: knownZone(timeZone),
  }).format(instant);
}

const hijriMonthNumber = new Intl.DateTimeFormat(
  'en-u-ca-islamic-umalqura-nu-latn',
  { month: 'numeric', timeZone: 'UTC' },
);

/** The Umm al-Qura month, 1 to 12, of a calendar day given as YYYY-MM-DD, moved by the Hijri Adjustment as `day` moves it. */
export function hijriMonth(isoDate: string, adjustment: number): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  return Number(
    hijriMonthNumber.format(Date.UTC(year, month - 1, day + adjustment, 12)),
  );
}

/** Formatters for `settings`. Each renders an instant as it is; none changes or stores one (BR-01). */
export function localeFormat(settings: LocaleSettings): Format {
  const tag = tags[settings.language];
  const timeZone = knownZone(settings.timeZone);
  const gregorian = new Intl.DateTimeFormat(tag.plain, {
    dateStyle: 'full',
    timeZone,
  });
  const time = new Intl.DateTimeFormat(tag.plain, {
    timeStyle: 'short',
    timeZone,
  });
  const wallHour = new Intl.DateTimeFormat('en-u-nu-latn', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone,
  });
  const wallDay = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', {
    ...DAY,
    timeZone,
  });
  // The hijri date of the User's day: that day's gregorian date, moved by the adjustment in whole days and
  // converted at noon UTC, so neither the zone's offset nor a summer-time change can move it to another day.
  const hijri = new Intl.DateTimeFormat(tag.hijri, {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
  const hijriDay = (year: number, month: number, day: number) =>
    hijri.format(Date.UTC(year, month - 1, day + settings.hijriAdjustment, 12));
  const hijriDate = (instant: Date) => {
    const part = (type: string) =>
      Number(
        wallDay.formatToParts(instant).find((p) => p.type === type)?.value,
      );
    return hijriDay(part('year'), part('month'), part('day'));
  };
  const gregorianDay = new Intl.DateTimeFormat(tag.plain, {
    dateStyle: 'full',
    timeZone: 'UTC',
  });
  const calendarDay = (isoDate: string) => {
    const [year, month, day] = isoDate.split('-').map(Number);
    const text = gregorianDay.format(Date.UTC(year, month - 1, day, 12));
    return settings.hijri ? `${text} · ${hijriDay(year, month, day)}` : text;
  };
  const weekday = new Intl.DateTimeFormat(tag.plain, {
    weekday: 'long',
    timeZone: 'UTC',
  });
  // Arabic's narrow names are its one-letter calendar heads; English's narrow ones repeat letters (S, S), so
  // English takes the short name's first two.
  const weekdayHead = new Intl.DateTimeFormat(tag.plain, {
    weekday: settings.language === 'ar' ? 'narrow' : 'short',
    timeZone: 'UTC',
  });
  const shortDay = new Intl.DateTimeFormat(tag.plain, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const month = new Intl.DateTimeFormat(tag.plain, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const twoDigits = new Intl.NumberFormat(tag.plain, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  const utcNoon = (isoDate: string) => {
    const [year, mon, day] = isoDate.split('-').map(Number);
    return Date.UTC(year, mon - 1, day, 12);
  };
  // One formatter per zone: a month of prayer times asks for hundreds of times on one zone.
  const wallClocks = new Map<string, Intl.DateTimeFormat>();
  const wallClock = (zone: string) => {
    const known = knownZone(zone);
    let formatter = wallClocks.get(known);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('en-u-nu-latn', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: known,
      });
      wallClocks.set(known, formatter);
    }
    return formatter;
  };
  const hijriParts = new Intl.DateTimeFormat(tag.hijri, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  // The hijri date's parts, moved by the adjustment in whole days and converted at noon UTC, as `hijriDay` above.
  const hijriOf = (isoDate: string) => {
    const parts = hijriParts.formatToParts(
      utcNoon(isoDate) + settings.hijriAdjustment * 86_400_000,
    );
    const part = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? '';
    return { day: part('day'), month: part('month'), year: part('year') };
  };
  return {
    date: (instant) =>
      settings.hijri
        ? `${gregorian.format(instant)} · ${hijriDate(instant)}`
        : gregorian.format(instant),
    day: calendarDay,
    time: (instant) => time.format(instant),
    // Some ICU builds write midnight as 24 even under h23.
    hour: (instant) => Number(wallHour.format(instant)) % 24,
    number: (n, options) => new Intl.NumberFormat(tag.plain, options).format(n),
    // 1 January 2023 was a Sunday.
    weekday: (day) => weekday.format(Date.UTC(2023, 0, 1 + day)),
    weekdayShort: (day) => {
      const name = weekdayHead.format(Date.UTC(2023, 0, 1 + day));
      return settings.language === 'ar' ? name : name.slice(0, 2);
    },
    // Weekday, day, month in that order in both languages, without the comma either locale puts after the weekday.
    dayShort: (isoDate) => {
      const parts = shortDay.formatToParts(utcNoon(isoDate));
      const part = (type: string) =>
        parts.find((p) => p.type === type)?.value ?? '';
      return `${part('weekday')} ${part('day')} ${part('month')}`;
    },
    weekdayDay: (isoDate) => {
      const parts = shortDay.formatToParts(utcNoon(isoDate));
      const part = (type: string) =>
        parts.find((p) => p.type === type)?.value ?? '';
      return `${part('weekday')} ${part('day')}`;
    },
    monthYear: (isoDate) => month.format(utcNoon(isoDate)),
    clock: (hhmm) =>
      hhmm
        .split(':')
        .map((n) => twoDigits.format(Number(n)))
        .join(':'),
    // Some ICU builds write midnight as 24 even under h23, as `hour` guards.
    clockAt: (instant, zone) => {
      const parts = wallClock(zone).formatToParts(instant);
      const part = (type: string) =>
        parts.find((p) => p.type === type)?.value ?? '0';
      return [Number(part('hour')) % 24, Number(part('minute'))]
        .map((n) => twoDigits.format(n))
        .join(':');
    },
    hijriDay: (isoDate) => {
      const { day, month } = hijriOf(isoDate);
      return `${day} ${month}`;
    },
    hijriSpan: (firstIso, lastIso) => {
      const first = hijriOf(firstIso);
      const last = hijriOf(lastIso);
      if (first.month === last.month && first.year === last.year)
        return `${first.month} ${first.year}`;
      return first.year === last.year
        ? `${first.month} – ${last.month} ${last.year}`
        : `${first.month} ${first.year} – ${last.month} ${last.year}`;
    },
    isoDay: (instant) => localDay(timeZone, instant),
    currency: (code) => currencyName(tag.plain, code),
  };
}

// The name as a formatted amount of one writes it, which ICU puts in the singular and in sentence case
// ("US dollar", as DESIGN's Base currency reads), where Intl.DisplayNames writes title case and Hermes lacks it.
function currencyName(locale: string, code: string): string {
  try {
    return (
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code,
        currencyDisplay: 'name',
        maximumFractionDigits: 0,
      })
        .formatToParts(1)
        .find((p) => p.type === 'currency')?.value ?? code
    );
  } catch {
    return code;
  }
}

import { describe, expect, it } from 'vitest';
import { localeFormat } from '../index';
import type { LocaleSettings } from '../index';

const cairo: LocaleSettings = {
  language: 'en',
  timeZone: 'Africa/Cairo',
  hijri: false,
  hijriAdjustment: 0,
  firstDay: 6,
};
// Noon in Cairo on Monday 7 December 2026, which Umm al-Qura counts as 27 Jumada II 1448.
const noon = new Date('2026-12-07T10:00:00Z');

describe('times and the time zone', () => {
  it('BR-01: renders a stored instant in the User time zone; a new zone changes the rendering, never the instant', () => {
    const stored = new Date(noon.getTime());
    expect(localeFormat(cairo).time(stored)).toBe('12:00 PM');
    expect(
      localeFormat({ ...cairo, timeZone: 'Asia/Dubai' }).time(stored),
    ).toBe('2:00 PM');
    expect(stored.toISOString()).toBe('2026-12-07T10:00:00.000Z');
  });

  it('gives the hour of the User day in the User zone, midnight as 0', () => {
    expect(localeFormat(cairo).hour(noon)).toBe(12);
    expect(localeFormat({ ...cairo, timeZone: 'Asia/Dubai' }).hour(noon)).toBe(
      14,
    );
    expect(localeFormat(cairo).hour(new Date('2026-12-07T22:30:00Z'))).toBe(0);
    expect(localeFormat({ ...cairo, language: 'ar' }).hour(noon)).toBe(12);
  });

  it('dates an instant by the User day, not the UTC one', () => {
    const lateEvening = new Date('2026-12-07T23:30:00Z');
    expect(localeFormat(cairo).date(lateEvening)).toBe(
      'Tuesday, December 8, 2026',
    );
  });

  it('writes a calendar day as that day in every zone, even one past UTC+12', () => {
    expect(
      localeFormat({ ...cairo, timeZone: 'Pacific/Kiritimati' }).day(
        '2026-12-07',
      ),
    ).toBe('Monday, December 7, 2026');
    expect(
      localeFormat({ ...cairo, timeZone: 'Pacific/Kiritimati', hijri: true })
        .day('2026-12-07')
        .startsWith('Monday, December 7, 2026 · '),
    ).toBe(true);
  });

  it('falls back to UTC for a zone the runtime does not know, rather than failing to render', () => {
    expect(
      localeFormat({ ...cairo, timeZone: 'Mars/Olympus' }).time(noon),
    ).toBe('10:00 AM');
  });
});

describe('hijri dates', () => {
  it('shows only the gregorian date while hijri display is off', () => {
    expect(localeFormat(cairo).date(noon)).toBe('Monday, December 7, 2026');
  });

  it('adds the Umm al-Qura date when hijri display is on', () => {
    expect(localeFormat({ ...cairo, hijri: true }).date(noon)).toBe(
      'Monday, December 7, 2026 · Jumada II 27, 1448 AH',
    );
  });

  it.each([
    [1, 'Jumada II 28, 1448 AH'],
    [-2, 'Jumada II 25, 1448 AH'],
    [2, 'Jumada II 29, 1448 AH'],
  ])(
    'shifts the hijri date by a Hijri Adjustment of %i days',
    (days, hijri) => {
      const format = localeFormat({
        ...cairo,
        hijri: true,
        hijriAdjustment: days,
      });
      expect(format.date(noon)).toBe(`Monday, December 7, 2026 · ${hijri}`);
    },
  );

  it('converts the User day, so late evening in Cairo is the next hijri day too', () => {
    const format = localeFormat({ ...cairo, hijri: true });
    expect(format.date(new Date('2026-12-07T23:30:00Z'))).toBe(
      'Tuesday, December 8, 2026 · Jumada II 28, 1448 AH',
    );
  });
});

describe('the chosen language', () => {
  const arabic = localeFormat({ ...cairo, language: 'ar', hijri: true });

  it('formats dates and times in Arabic with Arabic-Indic digits', () => {
    expect(arabic.date(noon)).toBe(
      'الاثنين، ٧ ديسمبر ٢٠٢٦ · ٢٧ جمادى الآخرة ١٤٤٨ هـ',
    );
    expect(arabic.time(noon)).toBe('١٢:٠٠ م');
  });

  it('formats numbers for the language', () => {
    expect(localeFormat(cairo).number(1234.5)).toBe('1,234.5');
    expect(arabic.number(1234.5)).toBe('١٬٢٣٤٫٥');
    expect(arabic.number(-2, { signDisplay: 'exceptZero' })).toBe('؜-٢');
  });

  it('names weekdays from 0, Sunday, in the language', () => {
    expect(localeFormat(cairo).weekday(6)).toBe('Saturday');
    expect(arabic.weekday(0)).toBe('الأحد');
  });

  it('writes what a date picker shows: a short day, a month, short weekdays and a clock time', () => {
    const english = localeFormat(cairo);
    expect(english.dayShort('2026-12-09')).toBe('Wed 9 Dec');
    expect(english.weekdayDay('2026-12-01')).toBe('Tue 1');
    expect(arabic.weekdayDay('2026-12-01')).toBe('الثلاثاء ١');
    expect(english.monthYear('2026-12-09')).toBe('December 2026');
    expect(english.weekdayShort(6)).toBe('Sa');
    expect(english.clock('07:00')).toBe('07:00');
    expect(arabic.dayShort('2026-12-09')).toBe('الأربعاء ٩ ديسمبر');
    expect(arabic.monthYear('2026-12-09')).toBe('ديسمبر ٢٠٢٦');
    expect(arabic.weekdayShort(6)).toBe('س');
    expect(arabic.clock('14:30')).toBe('١٤:٣٠');
  });

  it("writes a time on a given zone's clock, in 24 hours and the language's digits, not the User's zone", () => {
    const english = localeFormat(cairo);
    const at = new Date('2026-12-10T12:37:00Z');
    expect(english.clockAt(at, 'Africa/Cairo')).toBe('14:37');
    expect(english.clockAt(at, 'America/New_York')).toBe('07:37');
    expect(
      english.clockAt(new Date('2026-12-10T22:05:00Z'), 'Africa/Cairo'),
    ).toBe('00:05');
    expect(english.clockAt(at, 'Mars/Olympus')).toBe('12:37');
    expect(arabic.clockAt(at, 'Africa/Cairo')).toBe('١٤:٣٧');
  });

  it('writes the day and hijri month of a calendar day, moved by the Hijri Adjustment, whatever the hijri display Preference', () => {
    const english = localeFormat(cairo);
    expect(english.hijriDay('2026-12-01')).toBe('21 Jumada II');
    expect(english.hijriDay('2026-12-10')).toBe('1 Rajab');
    expect(english.hijriDay('2026-12-31')).toBe('22 Rajab');
    expect(
      localeFormat({ ...cairo, hijriAdjustment: 1 }).hijriDay('2026-12-10'),
    ).toBe('2 Rajab');
    expect(arabic.hijriDay('2026-12-01')).toBe('٢١ جمادى الآخرة');
  });

  it('writes the hijri months a gregorian month spans, with the year', () => {
    const english = localeFormat(cairo);
    expect(english.hijriSpan('2026-12-01', '2026-12-31')).toBe(
      'Jumada II – Rajab 1448',
    );
    expect(english.hijriSpan('2026-12-10', '2026-12-31')).toBe('Rajab 1448');
    // The hijri year turns inside June 2027, so each month keeps its own year.
    expect(english.hijriSpan('2027-06-01', '2027-06-30')).toBe(
      'Dhuʻl-Hijjah 1448 – Muharram 1449',
    );
    expect(arabic.hijriSpan('2026-12-01', '2026-12-31')).toBe(
      'جمادى الآخرة – رجب ١٤٤٨',
    );
  });

  it("gives the User's day for an instant, in their zone", () => {
    // 22:30 UTC on 7 December is already 8 December in Cairo.
    const late = new Date('2026-12-07T22:30:00Z');
    expect(localeFormat(cairo).isoDay(late)).toBe('2026-12-08');
    expect(localeFormat({ ...cairo, timeZone: 'UTC' }).isoDay(late)).toBe(
      '2026-12-07',
    );
  });

  it('names a currency in the language, and gives back a code it does not know', () => {
    expect(localeFormat(cairo).currency('USD')).toBe('US dollar');
    expect(localeFormat(cairo).currency('EGP')).toBe('Egyptian pound');
    expect(arabic.currency('EGP')).toBe('جنيه مصري');
    expect(localeFormat(cairo).currency('ZZQ')).toBe('ZZQ');
  });
});

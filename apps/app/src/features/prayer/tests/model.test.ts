import { describe, expect, it } from 'vitest';
import {
  countdown,
  methodFor,
  nextPrayer,
  prayerDay,
  prayerMonth,
} from '../model';
import type { Prayer, PrayerPlace } from '../model';

const place = (
  latitude: number,
  longitude: number,
  time_zone: string,
  country_code: string | null,
): PrayerPlace => ({ latitude, longitude, time_zone, country_code });

// The wall-clock time `instant` reads in `timeZone`, as HH:MM.
const wall = (instant: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant);

const minutes = (hhmm: string) =>
  Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

const ORDER: Prayer[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

// AlAdhan's timings (api.aladhan.com/v1/timings, school 0), fetched on 2026-12-10 for each country's method.
// Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha. Its rounding differs from adhan's by up to two minutes.
const ORACLE: {
  city: string;
  at: PrayerPlace;
  date: string;
  method: string;
  times: string[];
  // Where the hub's method knowingly departs from AlAdhan's, in minutes.
  offsets?: Partial<Record<Prayer, number>>;
}[] = [
  {
    city: 'Riyadh',
    at: place(24.7136, 46.6753, 'Asia/Riyadh', 'SA'),
    date: '2026-12-10',
    method: 'umm_al_qura',
    times: ['05:03', '06:27', '11:46', '14:46', '17:05', '18:35'],
  },
  // A Ramadan day: Isha is 120 minutes after Maghrib, not 90.
  {
    city: 'Riyadh in Ramadan',
    at: place(24.7136, 46.6753, 'Asia/Riyadh', 'SA'),
    date: '2027-02-20',
    method: 'umm_al_qura',
    times: ['05:05', '06:24', '12:07', '15:23', '17:50', '19:50'],
  },
  // adhan's Dubai carries the offsets of the UAE's published times, which AlAdhan's experimental Dubai lacks.
  {
    city: 'Dubai',
    at: place(25.2048, 55.2708, 'Asia/Dubai', 'AE'),
    date: '2026-12-10',
    method: 'dubai',
    times: ['05:31', '06:53', '12:15', '15:10', '17:33', '18:52'],
    offsets: { sunrise: -3, asr: 3 },
  },
  {
    city: 'Kuwait City',
    at: place(29.3759, 47.9774, 'Asia/Kuwait', 'KW'),
    date: '2026-12-10',
    method: 'kuwait',
    times: ['05:07', '06:31', '11:41', '14:32', '16:50', '18:12'],
  },
  {
    city: 'Doha',
    at: place(25.2854, 51.531, 'Asia/Qatar', 'QA'),
    date: '2026-12-10',
    method: 'qatar',
    times: ['04:47', '06:08', '11:27', '14:25', '16:45', '18:15'],
  },
  {
    city: 'Cairo',
    at: place(30.0444, 31.2357, 'Africa/Cairo', 'EG'),
    date: '2026-12-10',
    method: 'egyptian',
    times: ['05:08', '06:40', '11:48', '14:37', '16:56', '18:18'],
  },
  // Summer time in Egypt: the times read an hour later on the wall clock.
  {
    city: 'Cairo in summer',
    at: place(30.0444, 31.2357, 'Africa/Cairo', 'EG'),
    date: '2026-06-10',
    method: 'egyptian',
    times: ['04:08', '05:53', '12:55', '16:30', '19:56', '21:29'],
  },
  {
    city: 'Amman',
    at: place(31.9539, 35.9106, 'Asia/Amman', 'JO'),
    date: '2026-12-10',
    method: 'jordan',
    times: ['05:59', '07:26', '12:29', '15:14', '17:37', '18:59'],
  },
  {
    city: 'Manama',
    at: place(26.2285, 50.586, 'Asia/Bahrain', 'BH'),
    date: '2026-12-10',
    method: 'gulf',
    times: ['04:45', '06:14', '11:30', '14:27', '16:46', '18:16'],
  },
  {
    city: 'Rabat',
    at: place(34.0209, -6.8416, 'Africa/Casablanca', 'MA'),
    date: '2026-12-10',
    method: 'morocco',
    times: ['05:48', '07:22', '12:25', '15:01', '17:23', '18:43'],
  },
  {
    city: 'Algiers',
    at: place(36.7538, 3.0588, 'Africa/Algiers', 'DZ'),
    date: '2026-12-10',
    method: 'algeria',
    times: ['06:17', '07:49', '12:41', '15:14', '17:32', '18:59'],
  },
  {
    city: 'Tunis',
    at: place(36.8065, 10.1815, 'Africa/Tunis', 'TN'),
    date: '2026-12-10',
    method: 'tunisia',
    times: ['05:48', '07:21', '12:12', '14:45', '17:03', '18:36'],
  },
  {
    city: 'Karachi',
    at: place(24.8607, 67.0011, 'Asia/Karachi', 'PK'),
    date: '2026-12-10',
    method: 'karachi',
    times: ['05:44', '07:06', '12:25', '15:24', '17:44', '19:05'],
  },
  {
    city: 'Istanbul',
    at: place(41.0082, 28.9784, 'Europe/Istanbul', 'TR'),
    date: '2026-12-10',
    method: 'turkey',
    times: ['06:39', '08:11', '13:02', '15:22', '17:43', '19:09'],
  },
  {
    city: 'New York',
    at: place(40.7128, -74.006, 'America/New_York', 'US'),
    date: '2026-12-10',
    method: 'isna',
    times: ['05:47', '07:09', '11:49', '14:11', '16:29', '17:50'],
  },
  {
    city: 'London',
    at: place(51.5074, -0.1278, 'Europe/London', 'GB'),
    date: '2026-12-10',
    method: 'mwl',
    times: ['05:51', '07:55', '11:53', '13:36', '15:51', '17:48'],
  },
];

describe('prayer times against AlAdhan', () => {
  it.each(ORACLE)(
    "computes $city's times with its country's method",
    ({ at, date, method, times, offsets }) => {
      const day = prayerDay(at, date, 0);
      expect(day.method).toBe(method);
      ORDER.forEach((prayer, i) => {
        const ours = minutes(wall(day.times[prayer], at.time_zone ?? 'UTC'));
        const theirs = minutes(times[i]) + (offsets?.[prayer] ?? 0);
        expect(Math.abs(ours - theirs), prayer).toBeLessThanOrEqual(2);
      });
    },
  );
});

describe('the Calculation Method', () => {
  it.each([
    ['SA', 'umm_al_qura'],
    ['AE', 'dubai'],
    ['KW', 'kuwait'],
    ['QA', 'qatar'],
    ['EG', 'egyptian'],
    ['JO', 'jordan'],
    ['BH', 'gulf'],
    ['OM', 'gulf'],
    ['MA', 'morocco'],
    ['DZ', 'algeria'],
    ['TN', 'tunisia'],
    ['PK', 'karachi'],
    ['TR', 'turkey'],
    ['US', 'isna'],
    ['CA', 'isna'],
    ['NO', 'mwl'],
    [null, 'mwl'],
  ])('follows the country %s to %s', (country, method) => {
    expect(methodFor(country)).toBe(method);
  });

  it('changes with the Default Location: a move from Cairo to Riyadh changes the method and the times', () => {
    const cairo = prayerDay(
      place(30.0444, 31.2357, 'Africa/Cairo', 'EG'),
      '2026-12-10',
      0,
    );
    const riyadh = prayerDay(
      place(24.7136, 46.6753, 'Asia/Riyadh', 'SA'),
      '2026-12-10',
      0,
    );
    expect([cairo.method, riyadh.method]).toEqual(['egyptian', 'umm_al_qura']);
    // Umm al-Qura's Isha is a fixed 90 minutes after Maghrib.
    expect((+riyadh.times.isha - +riyadh.times.maghrib) / 60_000).toBe(90);
  });
});

const CAIRO = place(30.0444, 31.2357, 'Africa/Cairo', 'EG');
const RIYADH = place(24.7136, 46.6753, 'Asia/Riyadh', 'SA');
const OSLO = place(59.9139, 10.7522, 'Europe/Oslo', 'NO');

describe('the high-latitude rule', () => {
  it('shows only on a day it changed a time, naming the times it changed', () => {
    expect(prayerDay(CAIRO, '2026-12-10', 0).rule).toBeNull();
    const june = prayerDay(OSLO, '2026-06-10', 0);
    expect(june.rule).toEqual({
      name: 'seventh_of_the_night',
      changed: ['fajr', 'isha'],
    });
    expect(wall(june.times.fajr, 'Europe/Oslo')).toBe('03:11');
    expect(wall(june.times.isha, 'Europe/Oslo')).toBe('23:22');
  });
});

describe("the Default Location's clock", () => {
  it("computes the same instants whatever the device's zone", () => {
    const before = process.env.TZ;
    try {
      process.env.TZ = 'UTC';
      const utc = prayerDay(CAIRO, '2026-12-10', 0);
      process.env.TZ = 'Pacific/Kiritimati';
      const far = prayerDay(CAIRO, '2026-12-10', 0);
      process.env.TZ = 'America/Los_Angeles';
      const west = prayerDay(CAIRO, '2026-12-10', 0);
      expect(far.times).toEqual(utc.times);
      expect(west.times).toEqual(utc.times);
      expect(wall(utc.times.fajr, 'Africa/Cairo')).toBe('05:08');
    } finally {
      process.env.TZ = before;
    }
  });

  it("takes today from the Default Location's clock, not the device's", () => {
    // 22:30 UTC on 10 December is already 01:30 on 11 December in Riyadh.
    const next = nextPrayer(RIYADH, new Date('2026-12-10T22:30:00Z'), 0);
    expect(next.today.date).toBe('2026-12-11');
    expect(next).toMatchObject({ prayer: 'fajr', tomorrow: false });
  });

  it("reads each day's times on the zone's own clock across a summer-time change", () => {
    // Egypt's summer time ends at the end of Thursday 29 October 2026.
    const [last, first] = prayerMonth(CAIRO, '2026-10', 0).slice(28, 30);
    expect([last.date, first.date]).toEqual(['2026-10-29', '2026-10-30']);
    const shift =
      minutes(wall(first.times.fajr, 'Africa/Cairo')) -
      minutes(wall(last.times.fajr, 'Africa/Cairo'));
    // An hour earlier on the wall clock, less the minute dawn moves later in a day.
    expect(shift).toBeGreaterThanOrEqual(-60);
    expect(shift).toBeLessThanOrEqual(-58);
  });
});

describe('the month', () => {
  it('has every day of the month', () => {
    const december = prayerMonth(CAIRO, '2026-12', 0);
    expect(december).toHaveLength(31);
    expect(december[30].date).toBe('2026-12-31');
    expect(prayerMonth(CAIRO, '2027-02', 0)).toHaveLength(28);
  });

  it("follows the Hijri Adjustment into and out of Ramadan's longer Isha", () => {
    // 7 February 2027 is 29 Sha'ban 1448 under Umm al-Qura; a day's adjustment makes it 1 Ramadan.
    const gap = (adjustment: number) => {
      const day = prayerDay(RIYADH, '2027-02-07', adjustment);
      return (+day.times.isha - +day.times.maghrib) / 60_000;
    };
    expect(gap(0)).toBe(90);
    expect(gap(1)).toBe(120);
  });
});

describe('the next prayer', () => {
  it('is the first of the five still to come today', () => {
    const now = new Date('2026-12-10T11:25:00Z'); // 13:25 in Cairo
    const next = nextPrayer(CAIRO, now, 0);
    expect(next).toMatchObject({ prayer: 'asr', tomorrow: false });
    expect(wall(next.at, 'Africa/Cairo')).toBe('14:37');
    expect(countdown(now, next.at)).toEqual({ hours: 1, minutes: 12 });
  });

  it("is tomorrow's Fajr after Isha", () => {
    const now = new Date('2026-12-10T20:10:00Z'); // 22:10 in Cairo
    const next = nextPrayer(CAIRO, now, 0);
    expect(next).toMatchObject({ prayer: 'fajr', tomorrow: true });
    expect(next.today.date).toBe('2026-12-10');
    expect(next.day.date).toBe('2026-12-11');
    expect(wall(next.at, 'Africa/Cairo')).toBe('05:08');
    expect(countdown(now, next.at)).toEqual({ hours: 6, minutes: 58 });
  });

  it('never counts Sunrise as a prayer', () => {
    const now = new Date('2026-12-10T03:30:00Z'); // 05:30 in Cairo, after Fajr, before Sunrise
    expect(nextPrayer(CAIRO, now, 0).prayer).toBe('dhuhr');
  });
});

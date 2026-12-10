import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  PrayerTimes,
} from 'adhan';
import { hijriMonth, localDay } from '../../core/i18n';
import type { SavedLocationRecord } from '../../core/sync';
import type { ModuleSize } from '../../core/ui';

/**
 * The Prayer Times Module's sizes in grid units (ADR 0015): its head, one row of five times and the basis line fit
 * two rows, the size the Approved page draws it at.
 */
export const PRAYER_SIZES: { minSize: ModuleSize; defaultSize: ModuleSize } = {
  minSize: { span: 1, rows: 2 },
  defaultSize: { span: 2, rows: 2 },
};

/** The day's times in order; Sunrise is not a prayer, but the day's list and the month's columns show it. */
export type Prayer = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export const DAY_TIMES: Prayer[] = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];
/** The five prayers, which the next-prayer countdown and the Dashboard's Module count. */
export const PRAYERS: Prayer[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** The Calculation Methods the hub uses, one per country (ADR 0021). */
export type Method =
  | 'umm_al_qura'
  | 'dubai'
  | 'kuwait'
  | 'qatar'
  | 'egyptian'
  | 'jordan'
  | 'gulf'
  | 'morocco'
  | 'algeria'
  | 'tunisia'
  | 'karachi'
  | 'turkey'
  | 'isna'
  | 'mwl';

/** What the times are computed from: the Default Location's position, clock and country. */
export type PrayerPlace = Pick<
  SavedLocationRecord,
  'latitude' | 'longitude' | 'time_zone' | 'country_code'
>;

/** The rule that moves Fajr or Isha when the sky stays too light for their angle, as adhan recommends by latitude. */
export type LatitudeRule = 'seventh_of_the_night' | 'middle_of_the_night';

export type PrayerDay = {
  /** The Default Location's calendar day, YYYY-MM-DD. */
  date: string;
  times: Record<Prayer, Date>;
  method: Method;
  /** The rule, only on a day it changed a time, with the times it changed. */
  rule: { name: LatitudeRule; changed: Prayer[] } | null;
};

const COUNTRY_METHODS: Record<string, Method> = {
  SA: 'umm_al_qura',
  AE: 'dubai',
  KW: 'kuwait',
  QA: 'qatar',
  EG: 'egyptian',
  JO: 'jordan',
  BH: 'gulf',
  OM: 'gulf',
  MA: 'morocco',
  DZ: 'algeria',
  TN: 'tunisia',
  PK: 'karachi',
  TR: 'turkey',
  US: 'isna',
  CA: 'isna',
};

/** The Default Location's country's Calculation Method; Muslim World League for every other country, or none. */
export const methodFor = (countryCode: string | null): Method =>
  (countryCode && COUNTRY_METHODS[countryCode.toUpperCase()]) || 'mwl';

// Angles and offsets for the methods adhan has no preset for, as AlAdhan's /v1/methods gives them.
const custom =
  (
    fajr: number,
    isha: number,
    ishaInterval = 0,
    offsets: Partial<Record<'dhuhr' | 'maghrib', number>> = {},
  ) =>
  () => {
    const params = new CalculationParameters('Other', fajr, isha, ishaInterval);
    Object.assign(params.methodAdjustments, offsets);
    return params;
  };

const PARAMETERS: Record<Method, () => CalculationParameters> = {
  umm_al_qura: CalculationMethod.UmmAlQura,
  dubai: CalculationMethod.Dubai,
  kuwait: CalculationMethod.Kuwait,
  qatar: CalculationMethod.Qatar,
  egyptian: CalculationMethod.Egyptian,
  jordan: custom(18, 18, 0, { maghrib: 5 }),
  gulf: custom(19.5, 0, 90),
  morocco: custom(19, 17, 0, { dhuhr: 5, maghrib: 5 }),
  algeria: custom(18, 17),
  tunisia: custom(18, 18),
  karachi: CalculationMethod.Karachi,
  turkey: CalculationMethod.Turkey,
  isna: CalculationMethod.NorthAmerica,
  mwl: CalculationMethod.MuslimWorldLeague,
};

const RAMADAN = 9;

const times = (pt: PrayerTimes): Record<Prayer, Date> => ({
  fajr: pt.fajr,
  sunrise: pt.sunrise,
  dhuhr: pt.dhuhr,
  asr: pt.asr,
  maghrib: pt.maghrib,
  isha: pt.isha,
});

/**
 * The times of `date`, a YYYY-MM-DD day on the Default Location's clock, with its country's method and the
 * standard Asr. On Umm al-Qura, Isha in Ramadan is 120 minutes after Maghrib, which adhan leaves to its caller;
 * Ramadan is read from the Umm al-Qura calendar moved by the User's Hijri Adjustment, as every hijri date shows.
 */
export function prayerDay(
  place: PrayerPlace,
  date: string,
  hijriAdjustment: number,
): PrayerDay {
  const method = methodFor(place.country_code);
  const params = PARAMETERS[method]();
  if (method === 'umm_al_qura' && hijriMonth(date, hijriAdjustment) === RAMADAN)
    params.ishaInterval = 120;
  const coordinates = new Coordinates(
    place.latitude ?? 0,
    place.longitude ?? 0,
  );
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  // adhan reads only the year, month and day of the Date it is given, in the runtime's zone, so a local
  // midnight names the day whatever zone the device is in.
  const [year, month, day] = date.split('-').map(Number);
  const on = new Date(year, month - 1, day);
  const ruled = times(new PrayerTimes(coordinates, on, params));
  // The same day with the rule's night portion made endless, so it never wins: the times the angles alone give.
  const unruled = Object.assign(
    Object.create(params) as CalculationParameters,
    {
      nightPortions: () => ({ fajr: Infinity, isha: Infinity }),
    },
  );
  const angles = times(new PrayerTimes(coordinates, on, unruled));
  const changed = (['fajr', 'isha'] as const).filter(
    (p) => +angles[p] !== +ruled[p],
  );
  return {
    date,
    times: ruled,
    method,
    rule: changed.length
      ? {
          name:
            params.highLatitudeRule === HighLatitudeRule.SeventhOfTheNight
              ? 'seventh_of_the_night'
              : 'middle_of_the_night',
          changed,
        }
      : null,
  };
}

/** The calendar day after `date`, both YYYY-MM-DD. */
const nextDay = (date: string): string => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

/** The month `delta` months from `month`, both YYYY-MM. */
export const addMonths = (month: string, delta: number): string => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};

/** Every day of `month`, YYYY-MM, on the Default Location's clock. */
export function prayerMonth(
  place: PrayerPlace,
  month: string,
  hijriAdjustment: number,
): PrayerDay[] {
  const [y, m] = month.split('-').map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length }, (_, i) =>
    prayerDay(
      place,
      `${month}-${String(i + 1).padStart(2, '0')}`,
      hijriAdjustment,
    ),
  );
}

export type NextPrayer = {
  prayer: Prayer;
  at: Date;
  /** Whether it falls on the Default Location's next day: tomorrow's Fajr, after Isha. */
  tomorrow: boolean;
  /** Today on the Default Location's clock. */
  today: PrayerDay;
  /** The day the next prayer falls on: today, or tomorrow after Isha. */
  day: PrayerDay;
};

/** The next of the five prayers after `now`, on the Default Location's clock. */
export function nextPrayer(
  place: PrayerPlace,
  now: Date,
  hijriAdjustment: number,
): NextPrayer {
  const today = prayerDay(
    place,
    localDay(place.time_zone ?? 'UTC', now),
    hijriAdjustment,
  );
  const prayer = PRAYERS.find((p) => today.times[p] > now);
  if (prayer)
    return {
      prayer,
      at: today.times[prayer],
      tomorrow: false,
      today,
      day: today,
    };
  const tomorrow = prayerDay(place, nextDay(today.date), hijriAdjustment);
  return {
    prayer: 'fajr',
    at: tomorrow.times.fajr,
    tomorrow: true,
    today,
    day: tomorrow,
  };
}

/** Whole hours and minutes from `now` until `at`, rounded up to the minute, as a countdown shows them. */
export function countdown(
  now: Date,
  at: Date,
): { hours: number; minutes: number } {
  const total = Math.max(0, Math.ceil((+at - +now) / 60_000));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

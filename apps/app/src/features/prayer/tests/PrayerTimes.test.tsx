// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import {
  PrayerTimesModule,
  PrayerTimesModuleHead,
  PrayerTimesScreen,
} from '..';
import { render } from '../../../../test-support/render';
import { setViewportWidth } from '../../../../test-support/viewport';

// expo-router cannot load on Node; the screen and the Module head only push or leave.
const router = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  canGoBack: () => false,
}));
vi.mock('expo-router', () => ({ useRouter: () => router }));

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>> | undefined;

function Probe() {
  db = useDatabase();
  return null;
}

const eventually = (check: () => unknown) =>
  vi.waitFor(check, { timeout: 5_000 });
vi.setConfig({ testTimeout: 20_000 });

const byTestId = (id: string) =>
  screen?.container.querySelector<HTMLElement>(`[data-testid="${id}"]`) ?? null;
const text = () => screen?.container.textContent ?? '';
const textOf = (id: string) => byTestId(id)?.textContent;
const press = (id: string) =>
  act(async () => {
    byTestId(id)?.click();
  });

type Place = {
  id: string;
  place: string;
  country: string;
  code: string;
  latitude: number;
  longitude: number;
  zone: string;
};
const CAIRO: Place = {
  id: 'cairo',
  place: 'Cairo',
  country: 'Egypt',
  code: 'EG',
  latitude: 30.0444,
  longitude: 31.2357,
  zone: 'Africa/Cairo',
};
const RIYADH: Place = {
  id: 'riyadh',
  place: 'Riyadh',
  country: 'Saudi Arabia',
  code: 'SA',
  latitude: 24.7136,
  longitude: 46.6753,
  zone: 'Asia/Riyadh',
};
const OSLO: Place = {
  id: 'oslo',
  place: 'Oslo',
  country: 'Norway',
  code: 'NO',
  latitude: 59.9139,
  longitude: 10.7522,
  zone: 'Europe/Oslo',
};

// 11:25 UTC on 10 December 2026: 13:25 in Cairo, 06:25 in New York, the User's zone.
const NOON = '2026-12-10T11:25:00Z';

/**
 * Mounts `element` with the clock pinned to `at`, then gives the User `place` as their Default Location, the
 * New York zone and `language`; `place` null leaves them with no Saved Location. The database outlives each test,
 * so each seeds from empty.
 */
async function open(
  element: ReactElement,
  {
    at = NOON,
    place = CAIRO as Place | null,
    language = 'en',
    width = 1280,
  } = {},
) {
  await screen?.unmount();
  vi.setSystemTime(new Date(at));
  await setViewportWidth(width);
  screen = await render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        {element}
      </I18nProvider>
    </SyncProvider>,
  );
  await act(async () => {
    await db.execute('DELETE FROM saved_locations');
    await db.execute('DELETE FROM preferences');
    if (place)
      await db.execute(
        `INSERT INTO saved_locations (id, user_id, name, place, country, country_code, latitude, longitude, time_zone, version)
         VALUES (?, 'u1', ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          place.id,
          place.place,
          place.place,
          place.country,
          place.code,
          place.latitude,
          place.longitude,
          place.zone,
        ],
      );
    await db.execute(
      'INSERT INTO preferences (id, time_zone, default_location_id, language, version) VALUES (?, ?, ?, ?, 1)',
      ['u1', 'America/New_York', place?.id ?? null, language],
    );
  });
  // The screen mounts before the rows change, so it can first show the previous Location: wait for this one.
  await eventually(() =>
    place
      ? expect(textOf('prayer-basis')).toContain(place.place)
      : expect(byTestId('set-location-prayer')).not.toBeNull(),
  );
  // The language row arrives with the Preferences, after the first render.
  await eventually(() =>
    expect(
      screen?.container.querySelector('[lang]')?.getAttribute('lang'),
    ).toBe(language),
  );
}

const showModule = (options?: Parameters<typeof open>[1]) =>
  open(
    <>
      <PrayerTimesModuleHead />
      <PrayerTimesModule />
    </>,
    options,
  );
const page = (options?: Parameters<typeof open>[1]) =>
  open(<PrayerTimesScreen />, options);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  router.push.mockClear();
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await setViewportWidth(0);
  await screen?.unmount();
  screen = undefined;
});

describe('the Prayer Times Module', () => {
  it('BR-15: the basis always shows the Default Location and the Calculation Method', async () => {
    await showModule();
    expect(textOf('prayer-basis')).toContain('Cairo, Egypt');
    expect(textOf('prayer-basis')).toContain(
      'Egyptian General Authority of Survey',
    );
  });

  it('BR-15: the method follows the Default Location country, with no method or school setting anywhere', async () => {
    await showModule({ place: RIYADH });
    expect(textOf('prayer-basis')).toContain('Riyadh, Saudi Arabia');
    expect(textOf('prayer-basis')).toContain('Umm al-Qura University, Makkah');
    expect(textOf('prayer-basis')).not.toContain('Egyptian');
  });

  it('BR-13: computed times show their basis in place of a retrieval time', async () => {
    await showModule();
    expect(byTestId('prayer-basis')).not.toBeNull();
    expect(text()).not.toMatch(/retrieved|updated|stale/i);
  });

  it('shows the five prayers, with no Sunrise, and the next one emphasised', async () => {
    await showModule();
    for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
      expect(byTestId(`prayer-cell-${p}`)).not.toBeNull();
    expect(byTestId('prayer-cell-sunrise')).toBeNull();
    expect(text()).not.toContain('Sunrise');
    expect(byTestId('prayer-cell-asr')?.textContent).toBe('Asr14:37');
    // The next prayer is the only cell with a fill.
    expect(byTestId('prayer-cell-asr')?.style.backgroundColor).not.toBe(
      byTestId('prayer-cell-dhuhr')?.style.backgroundColor,
    );
  });

  it('shows times on the Default Location clock, not the User zone', async () => {
    // The User's zone is New York, where this Asr is 07:37.
    await showModule();
    expect(textOf('prayer-time-asr')).toBe('14:37');
    expect(text()).not.toContain('07:37');
  });

  it('shows the high-latitude line only when the rule changed a time', async () => {
    await showModule({ place: OSLO, at: '2026-06-10T19:10:00Z' });
    expect(textOf('prayer-rule')).toBe(
      'Fajr and Isha by the seventh-of-the-night rule',
    );

    await showModule();
    expect(byTestId('prayer-rule')).toBeNull();
  });

  it("after Isha names the rule of tomorrow's Fajr, not today's", async () => {
    // In Oslo the rule moves only Fajr on Nov 12, and Fajr and Isha on Nov 13.
    await showModule({ place: OSLO, at: '2026-11-12T21:00:00Z' });
    expect(textOf('prayer-rule')).toBe(
      'Fajr and Isha by the seventh-of-the-night rule',
    );
    // The line describes tomorrow, so every cell shows tomorrow's time, as the screen's list does.
    const isha = textOf('prayer-time-isha');
    await page({ place: OSLO, at: '2026-11-12T21:00:00Z' });
    expect(textOf('prayer-row-isha')).toContain(isha);
    await page({ place: OSLO, at: '2026-11-12T12:00:00Z' });
    expect(textOf('prayer-row-isha')).not.toContain(isha);
  });

  it('counts down in the head to the next prayer, and to tomorrow Fajr after Isha', async () => {
    await showModule();
    await eventually(() =>
      expect(textOf('prayer-countdown')).toBe('Asr in 1 h 12 min'),
    );

    await showModule({ at: '2026-12-10T20:10:00Z' });
    await eventually(() =>
      expect(textOf('prayer-countdown')).toBe('Fajr tomorrow in 6 h 58 min'),
    );
  });

  it('links the head to the Prayer Times screen', async () => {
    await showModule();
    expect(textOf('prayer-month-link')).toBe('Month');
    await press('prayer-month-link');
    expect(router.push).toHaveBeenCalledWith('/prayer');
  });

  it('writes the prayers and the times in Arabic, with Arabic-Indic digits', async () => {
    await showModule({ language: 'ar' });
    expect(textOf('prayer-cell-asr')).toBe('العصر١٤:٣٧');
    await eventually(() =>
      expect(textOf('prayer-countdown')).toBe('العصر بعد ١ س و١٢ د'),
    );
    expect(textOf('prayer-basis')).toContain('الهيئة المصرية العامة للمساحة');
  });
});

describe('the Prayer Times screen on a wide window', () => {
  it('BR-15: the basis always shows the Default Location and the Calculation Method', async () => {
    await page();
    expect(textOf('prayer-basis')).toContain('Cairo, Egypt');
    expect(textOf('prayer-basis')).toContain(
      'Egyptian General Authority of Survey',
    );

    await page({ place: RIYADH });
    expect(textOf('prayer-basis')).toContain('Umm al-Qura University, Makkah');
  });

  it('BR-13: computed times show their basis in place of a retrieval time', async () => {
    await page();
    expect(byTestId('prayer-basis')).not.toBeNull();
    expect(text()).not.toMatch(/retrieved|updated|stale/i);
  });

  it('shows the date on the Default Location calendar, the next prayer and its countdown', async () => {
    await page();
    expect(textOf('prayer-date')).toBe('Thursday, December 10, 2026');
    expect(textOf('prayer-next-name')).toBe('Asr');
    expect(textOf('prayer-next-time')).toBe('14:37');
    expect(textOf('prayer-next-in')).toBe('in 1 h 12 min');
  });

  it('shows times on the Default Location clock, not the User zone', async () => {
    await page();
    expect(textOf('prayer-next-time')).toBe('14:37');
    expect(textOf('prayer-row-asr')).toContain('14:37');
    expect(text()).not.toContain('07:37');
  });

  it('lists the six times, past ones and Sunrise muted, with a Next badge on the next prayer only', async () => {
    await page();
    expect(
      ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p) =>
        byTestId(`prayer-row-${p}`)?.textContent?.replace(/[^A-Za-z]/g, ''),
      ),
    ).toEqual(['Fajr', 'Sunrise', 'Dhuhr', 'AsrNext', 'Maghrib', 'Isha']);
    expect(
      screen?.container.querySelectorAll('[data-testid="prayer-next-badge"]'),
    ).toHaveLength(1);
  });

  it("after Isha lists tomorrow's six times, none passed, with Fajr as Next", async () => {
    await page({ at: '2026-12-10T20:10:00Z' });
    expect(textOf('prayer-rows-card')).toMatch(/^Tomorrow/);
    expect(textOf('prayer-rows-day')).toBe('Friday, December 11, 2026');
    expect(
      ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p) =>
        byTestId(`prayer-row-${p}`)?.textContent?.replace(/[^A-Za-z]/g, ''),
      ),
    ).toEqual(['FajrNext', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
    expect(textOf('prayer-row-fajr')).toContain(textOf('prayer-next-time'));
  });

  it('shows the high-latitude line only when the rule changed a time', async () => {
    await page({ place: OSLO, at: '2026-06-10T19:10:00Z' });
    expect(textOf('prayer-rule')).toBe(
      'Fajr and Isha by the seventh-of-the-night rule',
    );

    await page();
    expect(byTestId('prayer-rule')).toBeNull();
  });

  it("after Isha names the rule of tomorrow's listed times, not today's", async () => {
    // In Oslo the rule moves only Fajr on Nov 12, and Fajr and Isha on Nov 13.
    await page({ place: OSLO, at: '2026-11-12T21:00:00Z' });
    expect(textOf('prayer-rule')).toBe(
      'Fajr and Isha by the seventh-of-the-night rule',
    );
  });

  it('shows the month: every day with its hijri date, any month by the arrows, and Today back', async () => {
    await page();
    expect(textOf('prayer-month-title')).toBe('December 2026');
    expect(textOf('prayer-month-hijri')).toBe('Jumada II – Rajab 1448');
    expect(
      screen?.container.querySelectorAll('[data-testid^="prayer-day-"]'),
    ).toHaveLength(31);
    expect(textOf('prayer-day-2026-12-10')).toContain('Today');
    expect(textOf('prayer-day-2026-12-09')).not.toContain('Today');
    expect(textOf('prayer-day-2026-12-01')).toContain('Tue 1');
    expect(textOf('prayer-day-2026-12-01')).toContain('21 Jumada II');
    expect(byTestId('prayer-month-table')?.getAttribute('aria-label')).toBe(
      'Prayer times, December 2026',
    );

    await press('prayer-month-next');
    expect(textOf('prayer-month-title')).toBe('January 2027');
    expect(byTestId('prayer-day-2027-01-31')).not.toBeNull();
    await press('prayer-month-previous');
    await press('prayer-month-previous');
    expect(textOf('prayer-month-title')).toBe('November 2026');
    expect(byTestId('prayer-day-2026-11-30')).not.toBeNull();

    await press('prayer-month-today');
    expect(textOf('prayer-month-title')).toBe('December 2026');
  });

  it('gives the month table a header cell per column and every row a cell per header', async () => {
    await page();
    const table = byTestId('prayer-month-table');
    expect(table?.querySelectorAll('[role="columnheader"]')).toHaveLength(8);
    const rows = table?.querySelectorAll('[data-testid^="prayer-day-"]') ?? [];
    expect(rows).toHaveLength(31);
    rows.forEach((row) =>
      expect(row.querySelectorAll('[role="cell"]')).toHaveLength(8),
    );
  });

  it('writes the screen in Arabic, with the prayer names and Arabic-Indic digits', async () => {
    await page({ language: 'ar' });
    expect(textOf('prayer-next-name')).toBe('العصر');
    expect(textOf('prayer-next-time')).toBe('١٤:٣٧');
    expect(textOf('prayer-row-asr')).toContain('١٤:٣٧');
  });

  it('asks for a Default Location when there is none', async () => {
    await page({ place: null });
    expect(byTestId('set-location-prayer')).not.toBeNull();
    expect(textOf('set-location-prayer')).toContain(
      'Prayer Times needs a Saved Location.',
    );
    expect(byTestId('prayer-basis')).toBeNull();
  });
});

describe('the Prayer Times screen on a phone', () => {
  it('opens on Today: the next prayer and the six times, then the Month tab', async () => {
    await page({ width: 390 });
    expect(byTestId('prayer-next-card')).not.toBeNull();
    expect(byTestId('prayer-row-sunrise')).not.toBeNull();
    expect(byTestId('prayer-month-list')).toBeNull();
    expect(byTestId('prayer-basis')).not.toBeNull();

    await press('prayer-view-month');
    expect(byTestId('prayer-next-card')).toBeNull();
    expect(
      screen?.container.querySelectorAll('[data-testid^="prayer-day-"]'),
    ).toHaveLength(31);
    expect(textOf('prayer-day-2026-12-01')).toContain('Tue 1 · 21 Jumada II');
    expect(
      byTestId('prayer-day-2026-12-01')?.querySelector(
        '[aria-label="Fajr 05:02"]',
      ),
    ).not.toBeNull();
    expect(textOf('prayer-month-title')).toBe('December 2026');

    await press('prayer-month-next');
    expect(textOf('prayer-month-title')).toBe('January 2027');
  });

  it("names the day of the listed times: today's date, then Tomorrow and its date after Isha", async () => {
    await page({ width: 390 });
    expect(textOf('prayer-rows-day')).toBe('Thursday, December 10, 2026');

    await page({ width: 390, at: '2026-12-10T20:10:00Z' });
    expect(textOf('prayer-rows-card')).toMatch(/^Tomorrow/);
    expect(textOf('prayer-rows-day')).toBe('Friday, December 11, 2026');
  });

  it('marks today in the month with a Today badge, and Back to this month returns to it', async () => {
    await page({ width: 390 });
    await press('prayer-view-month');
    expect(textOf('prayer-day-2026-12-10')).toContain('Today');
    expect(textOf('prayer-day-2026-12-09')).not.toContain('Today');

    await press('prayer-month-next');
    await press('prayer-month-back');
    expect(textOf('prayer-month-title')).toBe('December 2026');
  });
});

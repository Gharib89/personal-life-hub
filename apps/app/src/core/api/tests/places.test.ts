import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchPlaces, timeZoneAt } from '../index';

afterEach(() => {
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));

describe('searchPlaces', () => {
  it('asks Open-Meteo in the given language and returns name, country, coordinates and time zone', async () => {
    const fetchMock = json({
      results: [
        {
          name: 'الشيخ زايد',
          country: 'مصر',
          country_code: 'EG',
          admin1: 'محافظة الجيزة',
          latitude: 30.02,
          longitude: 31.0,
          timezone: 'Africa/Cairo',
        },
        // A result without a time zone cannot be saved, so it is left out.
        { name: 'Nowhere', latitude: 0, longitude: 0 },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await searchPlaces(' Sheikh Zayed ', 'ar')).toEqual([
      {
        place: 'الشيخ زايد',
        region: 'محافظة الجيزة',
        country: 'مصر',
        countryCode: 'EG',
        latitude: 30.02,
        longitude: 31.0,
        timeZone: 'Africa/Cairo',
      },
    ]);
    const url = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(url.origin + url.pathname).toBe(
      'https://geocoding-api.open-meteo.com/v1/search',
    );
    expect(url.searchParams.get('name')).toBe('Sheikh Zayed');
    expect(url.searchParams.get('language')).toBe('ar');
  });

  it('finds nothing for a search with no results', async () => {
    vi.stubGlobal('fetch', json({ generationtime_ms: 0.1 }));
    expect(await searchPlaces('Nasr City', 'en')).toEqual([]);
  });

  it('is transient when the search fails or cannot be reached', async () => {
    vi.stubGlobal('fetch', json({}, 500));
    expect(await searchPlaces('Cairo', 'en')).toMatchObject({
      outcome: 'transient',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    expect(await searchPlaces('Cairo', 'en')).toEqual({
      outcome: 'transient',
      reason: 'Failed to fetch',
    });
  });
});

describe('searchPlaces on a malformed answer', () => {
  it.each([
    ['a null body', null],
    ['a string body', 'oops'],
    ['results that are not a list', { results: 'many' }],
  ])('finds nothing in %s', async (_label, body) => {
    vi.stubGlobal('fetch', json(body));
    expect(await searchPlaces('Cairo', 'en')).toEqual([]);
  });

  it('skips results that are not objects and keeps the rest', async () => {
    vi.stubGlobal(
      'fetch',
      json({
        results: [
          null,
          7,
          {
            name: 'Cairo',
            latitude: 30.06,
            longitude: 31.25,
            timezone: 'Africa/Cairo',
          },
        ],
      }),
    );
    expect(await searchPlaces('Cairo', 'en')).toMatchObject([
      { place: 'Cairo', timeZone: 'Africa/Cairo' },
    ]);
  });
});

describe('timeZoneAt', () => {
  it('returns the time zone Open-Meteo gives the coordinates', async () => {
    const fetchMock = json({ timezone: 'Africa/Cairo' });
    vi.stubGlobal('fetch', fetchMock);
    expect(await timeZoneAt(30.05, 31.33)).toBe('Africa/Cairo');
    const url = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(url.searchParams.get('latitude')).toBe('30.05');
    expect(url.searchParams.get('longitude')).toBe('31.33');
    expect(url.searchParams.get('timezone')).toBe('auto');
  });

  it.each([
    ['an answer naming no time zone', {}],
    ['a null body', null],
  ])('is transient on %s', async (_label, body) => {
    vi.stubGlobal('fetch', json(body));
    expect(await timeZoneAt(30, 31)).toMatchObject({ outcome: 'transient' });
  });

  it('names Open-Meteo, not a search, when it answers with an error', async () => {
    vi.stubGlobal('fetch', json({}, 503));
    expect(await timeZoneAt(30, 31)).toEqual({
      outcome: 'transient',
      reason: 'Open-Meteo answered 503',
    });
  });
});

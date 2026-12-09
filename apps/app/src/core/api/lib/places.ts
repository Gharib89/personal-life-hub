// The same shape as the write client's transient answer, which `index.ts` exports; declared here so this file
// and the index do not import each other.
type Transient = { outcome: 'transient'; reason: string };

// Open-Meteo, the Weather Module's source too (spec #33): free, keyless, and its place search returns the
// time zone a Saved Location needs.
const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const TIMEOUT_MS = 10_000;

/** A place the search or the device's position found: what a new Saved Location is made from. */
export type Place = {
  place: string;
  /** The province or state, shown to tell apart places of one name; not stored. */
  region: string | null;
  country: string | null;
  countryCode: string | null;
  latitude: number;
  longitude: number;
  timeZone: string;
};

// GETs `url` as JSON under a timeout; any failure is transient, for the User to try again.
async function getJson(url: URL): Promise<unknown | Transient> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), { signal: controller.signal });
    if (!res.ok)
      return {
        outcome: 'transient',
        reason: `Open-Meteo answered ${res.status}`,
      };
    return await res.json();
  } catch (err) {
    const reason = controller.signal.aborted
      ? `timed out after ${TIMEOUT_MS} ms`
      : err instanceof Error
        ? err.message
        : String(err);
    return { outcome: 'transient', reason };
  } finally {
    clearTimeout(timer);
  }
}

const isTransient = (v: unknown): v is Transient =>
  typeof v === 'object' &&
  v !== null &&
  (v as { outcome?: unknown }).outcome === 'transient';

const text = (v: unknown) => (typeof v === 'string' && v ? v : null);

// Open-Meteo's JSON is read field by field; anything that is not an object reads as an empty one.
const fields = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};

/** Places named like `query`, in `language` where the search has that name; those without a time zone are left out. */
export async function searchPlaces(
  query: string,
  language: string,
): Promise<Place[] | Transient> {
  const url = new URL(SEARCH_URL);
  url.searchParams.set('name', query.trim());
  url.searchParams.set('count', '10');
  url.searchParams.set('language', language);
  url.searchParams.set('format', 'json');
  const body = await getJson(url);
  if (isTransient(body)) return body;
  const results = fields(body).results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((entry: unknown) => {
    const r = fields(entry);
    const place = text(r.name);
    const timeZone = text(r.timezone);
    const { latitude, longitude } = r;
    if (
      !place ||
      !timeZone ||
      typeof latitude !== 'number' ||
      typeof longitude !== 'number'
    )
      return [];
    return [
      {
        place,
        region: text(r.admin1),
        country: text(r.country),
        countryCode: text(r.country_code),
        latitude,
        longitude,
        timeZone,
      },
    ];
  });
}

/** The time zone at a position, which the device's position does not carry. */
export async function timeZoneAt(
  latitude: number,
  longitude: number,
): Promise<string | Transient> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('timezone', 'auto');
  const body = await getJson(url);
  if (isTransient(body)) return body;
  return (
    text(fields(body).timezone) ?? {
      outcome: 'transient',
      reason: 'no time zone for this position',
    }
  );
}

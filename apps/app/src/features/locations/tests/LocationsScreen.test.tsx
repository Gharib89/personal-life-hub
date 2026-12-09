// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../../core/i18n/I18nProvider';
import { useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import LocationsScreen from '../LocationsScreen';
import { device } from '../../../../test-support/expo-location';
import { render } from '../../../../test-support/render';

const router = vi.hoisted(() => ({
  canGoBack: vi.fn(() => true),
  back: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock('expo-router', () => ({ useRouter: () => router }));

let db: ReturnType<typeof useDatabase>;
let screen: Awaited<ReturnType<typeof render>>;

function Probe() {
  db = useDatabase();
  return null;
}

const byTestId = (id: string) =>
  screen.container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const press = (id: string) =>
  act(async () => {
    byTestId(id)?.click();
  });
async function typeInto(id: string, value: string) {
  const input = byTestId(id) as HTMLInputElement;
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  await act(async () => {
    setValue?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

// Open-Meteo's answers: the place search, and the time zone at a position.
function openMeteo() {
  const fetchMock = vi.fn(async (url: string) => {
    const body = url.includes('geocoding')
      ? {
          results: [
            {
              name: 'Sheikh Zayed',
              admin1: 'Giza',
              country: 'Egypt',
              country_code: 'EG',
              latitude: 30.02,
              longitude: 31.0,
              timezone: 'Africa/Cairo',
            },
          ],
        }
      : { timezone: 'Africa/Cairo' };
    return new Response(JSON.stringify(body), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// What the device queued for upload, as PowerSync will send it.
async function queued() {
  const tx = await db.getNextCrudTransaction();
  return (tx?.crud ?? []).map((e) => ({
    table: e.table,
    op: e.op,
    data: e.opData,
  }));
}

beforeEach(async () => {
  device.reset();
  screen = await render(
    <SyncProvider>
      <I18nProvider>
        <Probe />
        <LocationsScreen />
      </I18nProvider>
    </SyncProvider>,
  );
  await db.execute('DELETE FROM saved_locations');
  await db.execute('DELETE FROM preferences');
  await db.execute(
    "INSERT INTO preferences (id, time_zone, version) VALUES ('u1', 'UTC', 1)",
  );
  await drain();
  await vi.waitFor(() => expect(byTestId('no-locations')).not.toBeNull());
});

// Rows a test writes stand for a download, so nothing they queue is the screen's: drop it. The database also
// outlives each test, with whatever an earlier one left queued.
async function drain() {
  for (
    let tx = await db.getNextCrudTransaction();
    tx;
    tx = await db.getNextCrudTransaction()
  )
    await tx.complete();
}

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await screen.unmount();
});

const seedLocations = () =>
  act(async () => {
    await db.execute(
      `INSERT INTO saved_locations (id, user_id, name, place, country, country_code, latitude, longitude, time_zone, version)
       VALUES ('home', 'u1', 'Home', 'Nasr City', 'Egypt', 'EG', 30.06, 31.33, 'Africa/Cairo', 1),
              ('work', 'u1', 'Work', 'Sheikh Zayed', 'Egypt', 'EG', 30.02, 31.0, 'Africa/Cairo', 1)`,
    );
    await db.execute(
      "UPDATE preferences SET default_location_id = 'home' WHERE id = 'u1'",
    );
    await drain();
  });

describe('LocationsScreen', () => {
  it('lists the Saved Locations with their place and country, the Default Location marked', async () => {
    await seedLocations();
    await vi.waitFor(() =>
      expect(byTestId('location-Home')?.textContent).toContain('Default'),
    );
    expect(byTestId('location-Home')?.textContent).toContain(
      'Nasr City, Egypt',
    );
    expect(byTestId('location-Work')?.textContent).not.toContain('Default');
    expect(byTestId('make-default-Work')).not.toBeNull();
  });

  it('saves a place found by name with its country, coordinates and time zone, queued as an insert', async () => {
    const fetchMock = openMeteo();
    await typeInto('place-query', 'Sheikh Zayed');
    await press('search-place');
    await vi.waitFor(() => expect(byTestId('result-0')).not.toBeNull());
    expect(byTestId('result-0')?.textContent).toContain('Giza, Egypt');
    expect(String(fetchMock.mock.calls[0]![0])).toContain('language=en');

    await press('result-0');
    await typeInto('location-name', 'Work');
    await press('save-location');

    await vi.waitFor(() => expect(byTestId('location-Work')).not.toBeNull());
    expect(await queued()).toEqual([
      {
        table: 'saved_locations',
        op: 'PUT',
        data: {
          name: 'Work',
          place: 'Sheikh Zayed',
          country: 'Egypt',
          country_code: 'EG',
          latitude: 30.02,
          longitude: 31.0,
          time_zone: 'Africa/Cairo',
          version: 1,
        },
      },
    ]);
    expect(device.calls).toEqual([]);
  });

  it('sends no search when Enter is pressed in an empty field', async () => {
    const fetchMock = openMeteo();
    await typeInto('place-query', '   ');
    await act(async () => {
      byTestId('place-query')?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
    });
    await typeInto('place-query', 'Sheikh Zayed');
    await act(async () => {
      byTestId('place-query')?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
    });
    await vi.waitFor(() => expect(byTestId('result-0')).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('says so when a search finds nothing, or fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 200 })),
    );
    await typeInto('place-query', 'Atlantis');
    await press('search-place');
    await vi.waitFor(() =>
      expect(byTestId('locations-notice')?.textContent).toContain(
        'No places found for "Atlantis"',
      ),
    );
    // Nothing found is not a failure: an info notice, not an alert.
    expect(byTestId('locations-notice')?.getAttribute('role')).toBe('status');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 503 })),
    );
    await press('search-place');
    await vi.waitFor(() =>
      expect(byTestId('locations-notice')?.textContent).toContain(
        "Couldn't search",
      ),
    );
    expect(byTestId('locations-notice')?.getAttribute('role')).toBe('alert');
  });

  it('asks for location permission only from Use my position, and fills a new location from the position when granted', async () => {
    openMeteo();
    device.granted = true;
    device.address = {
      city: 'Cairo',
      district: 'Nasr City',
      country: 'Egypt',
      isoCountryCode: 'EG',
    };
    expect(device.calls).toEqual([]);

    await press('use-position');
    await vi.waitFor(() => expect(byTestId('chosen')).not.toBeNull());
    expect(device.calls[0]).toBe('requestForegroundPermissionsAsync');
    expect((byTestId('location-name') as HTMLInputElement).value).toBe(
      'Nasr City',
    );
    await typeInto('location-name', 'Home');
    await press('save-location');

    await vi.waitFor(() => expect(byTestId('location-Home')).not.toBeNull());
    expect((await queued())[0]?.data).toMatchObject({
      name: 'Home',
      place: 'Nasr City',
      country_code: 'EG',
      latitude: 30.0566,
      longitude: 31.33,
      time_zone: 'Africa/Cairo',
    });
  });

  it('names a position the device cannot place (the web) after the name the User gives it', async () => {
    openMeteo();
    device.granted = true;
    await press('use-position');
    await vi.waitFor(() => expect(byTestId('chosen')).not.toBeNull());
    await typeInto('location-name', 'Office');
    await press('save-location');
    await vi.waitFor(() => expect(byTestId('location-Office')).not.toBeNull());
    // PowerSync leaves a null column out of an insert; the backend stores it as null.
    const [office] = await queued();
    expect(office?.data).toMatchObject({ name: 'Office', place: 'Office' });
    expect(office?.data).not.toHaveProperty('country');
    expect(office?.data).not.toHaveProperty('country_code');
  });

  it('adds nothing and reads no position when permission is refused', async () => {
    await press('use-position');
    await vi.waitFor(() =>
      expect(byTestId('locations-notice')?.textContent).toContain(
        'Location permission is off',
      ),
    );
    expect(device.calls).toEqual(['requestForegroundPermissionsAsync']);
    expect(byTestId('chosen')).toBeNull();
    expect(await queued()).toEqual([]);
  });

  it('reports a permission request that throws as a failed position read, adding nothing', async () => {
    device.permissionError = new Error('Geolocation is not supported');
    await press('use-position');
    await vi.waitFor(() =>
      expect(byTestId('locations-notice')?.textContent).toBe(
        "Couldn't read your position: Geolocation is not supported",
      ),
    );
    expect(byTestId('chosen')).toBeNull();
    expect(await queued()).toEqual([]);
  });

  it('moves the Default Location with a Preferences change', async () => {
    await seedLocations();
    await vi.waitFor(() =>
      expect(byTestId('make-default-Work')).not.toBeNull(),
    );
    await press('make-default-Work');
    await vi.waitFor(() =>
      expect(byTestId('location-Work')?.textContent).toContain('Default'),
    );
    expect(await queued()).toEqual([
      {
        table: 'preferences',
        op: 'PATCH',
        data: { default_location_id: 'work', version: 2 },
      },
    ]);
  });
});

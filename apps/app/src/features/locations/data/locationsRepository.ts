import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { localCreate, localWrite, newId } from '../../../core/sync';
import type { FoundPlace } from '../model';

/** The User's Saved Locations, by name. */
export const savedLocationsQuery =
  'SELECT * FROM saved_locations ORDER BY name';

/** The Preferences row's id, which is the User's, and its Default Location. */
export const defaultLocationQuery =
  'SELECT id, default_location_id FROM preferences LIMIT 1';

/**
 * A new Saved Location, created locally and uploaded as the device's create. A position with no place name
 * takes the User's name for it. The backend makes the first one the Default Location, which reaches the
 * device with the next download.
 */
export async function addSavedLocation(
  db: AbstractPowerSyncDatabase,
  name: string,
  place: FoundPlace,
): Promise<void> {
  await localCreate(db, 'saved_locations', await newId(db), {
    name: name.trim(),
    place: place.place ?? name.trim(),
    country: place.country,
    country_code: place.countryCode,
    latitude: place.latitude,
    longitude: place.longitude,
    time_zone: place.timeZone,
  });
}

/** Makes another Saved Location the Default Location: a Preferences change. */
export function setDefaultLocation(
  db: AbstractPowerSyncDatabase,
  preferencesId: string,
  locationId: string,
): Promise<void> {
  return localWrite(db, 'preferences', preferencesId, {
    default_location_id: locationId,
  });
}

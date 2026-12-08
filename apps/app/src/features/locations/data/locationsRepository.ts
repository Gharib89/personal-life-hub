import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { localInsert, localWrite } from '../../../core/sync';
import type { FoundPlace } from '../model';

/** The User's Saved Locations, by name. */
export const savedLocationsQuery =
  'SELECT * FROM saved_locations ORDER BY name';

/** The Preferences row's id, which is the User's, and its Default Location. */
export const defaultLocationQuery =
  'SELECT id, default_location_id FROM preferences LIMIT 1';

/**
 * A new Saved Location, inserted locally and uploaded as the device's insert. A position with no place name
 * takes the User's name for it. The backend makes the first one the Default Location, which reaches the
 * device with the next download.
 */
export async function addSavedLocation(
  db: AbstractPowerSyncDatabase,
  userId: string,
  name: string,
  place: FoundPlace,
): Promise<void> {
  const { id } = await db.get<{ id: string }>('SELECT uuid() AS id');
  await localInsert(db, 'saved_locations', id, {
    user_id: userId,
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

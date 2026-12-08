import { searchPlaces } from '../../../core/api';
import type { Transient } from '../../../core/api';
import { useI18n } from '../../../core/i18n';
import { useDatabase, useSyncedQuery } from '../../../core/sync';
import {
  addSavedLocation,
  defaultLocationQuery,
  savedLocationsQuery,
  setDefaultLocation,
} from '../data/locationsRepository';
import { placeFromPosition } from '../data/position';
import type {
  FoundPlace,
  Place,
  PositionResult,
  SavedLocationRecord,
} from '../model';

/**
 * The User's Saved Locations and the Default Location among them, ready once the Preferences have synced; a
 * place-name search in the app's language, the device's position as a place, which asks for permission only
 * when called, and the writes that save a place and move the Default Location.
 */
export function useSavedLocations(): {
  ready: boolean;
  locations: SavedLocationRecord[];
  defaultLocation: SavedLocationRecord | undefined;
  search: (query: string) => Promise<Place[] | Transient>;
  fromPosition: () => Promise<PositionResult>;
  add: (name: string, place: FoundPlace) => Promise<void>;
  makeDefault: (locationId: string) => Promise<void>;
} {
  const db = useDatabase();
  const { language } = useI18n();
  const locations = useSyncedQuery<SavedLocationRecord>(savedLocationsQuery);
  const prefs = useSyncedQuery<{
    id: string;
    default_location_id: string | null;
  }>(defaultLocationQuery)[0];
  return {
    ready: prefs !== undefined,
    locations,
    defaultLocation: locations.find((l) => l.id === prefs?.default_location_id),
    search: (query) => searchPlaces(query, language),
    fromPosition: placeFromPosition,
    add: async (name, place) => {
      // The Preferences row is keyed by the User's own id, the owner a new Saved Location names.
      const userId = prefs?.id;
      if (userId) await addSavedLocation(db, userId, name, place);
    },
    makeDefault: async (locationId) => {
      if (prefs) await setDefaultLocation(db, prefs.id, locationId);
    },
  };
}

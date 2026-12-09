import * as Location from 'expo-location';
import { timeZoneAt } from '../../../core/api';
import type { PositionResult } from '../model';

/**
 * The device's position as a place to save, read once because the User asked. This is the only place the app
 * asks for location permission or the position; no Module reads it (ADR 0003, BR-23).
 */
export async function placeFromPosition(): Promise<PositionResult> {
  let coords: { latitude: number; longitude: number };
  // Asking can throw too (a platform with no geolocation): that is a failed read, not a refusal.
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return { outcome: 'denied' };
    ({ coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    }));
  } catch (err) {
    return {
      outcome: 'transient',
      reason: err instanceof Error ? err.message : String(err),
    };
  }
  const timeZone = await timeZoneAt(coords.latitude, coords.longitude);
  if (typeof timeZone !== 'string') return timeZone;
  const address = await addressAt(coords);
  return {
    outcome: 'found',
    place: {
      place: address?.district ?? address?.city ?? null,
      region: null,
      country: address?.country ?? null,
      countryCode: address?.isoCountryCode ?? null,
      latitude: coords.latitude,
      longitude: coords.longitude,
      timeZone,
    },
  };
}

// The web has no reverse geocoding and throws; the User then names the place themselves.
async function addressAt(coords: { latitude: number; longitude: number }) {
  try {
    const [found] = await Location.reverseGeocodeAsync(coords);
    return found;
  } catch {
    return undefined;
  }
}

import type { Place } from '../../core/api';
import type { SavedLocationRecord } from '../../core/sync';

export type { Place, SavedLocationRecord };

/** A place to save: one the search found, or a position, which has no place name where the device finds none. */
export type FoundPlace = Omit<Place, 'place'> & { place: string | null };

/** What adding by position can come back with: a place to name, no permission, or a failure to show. */
export type PositionResult =
  | { outcome: 'found'; place: FoundPlace }
  | { outcome: 'denied' }
  | { outcome: 'transient'; reason: string };

/** The line under a Saved Location's name: the place and its country, such as "Nasr City, Egypt". */
export const placeLine = (l: {
  place: string | null;
  country: string | null;
}): string => [l.place, l.country].filter(Boolean).join(', ');

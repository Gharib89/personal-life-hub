import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import Feather from '@expo/vector-icons/Feather';
import { useFonts } from 'expo-font';
import type { ReactNode } from 'react';
import { fonts } from './tokens';

// Its own entry point, kept out of index.tsx: the font files load only in the app, never in a unit test.
const FILES = {
  [fonts.latin.regular]: IBMPlexSans_400Regular,
  [fonts.latin.medium]: IBMPlexSans_500Medium,
  [fonts.latin.bold]: IBMPlexSans_600SemiBold,
  [fonts.arabic.regular]: IBMPlexSansArabic_400Regular,
  [fonts.arabic.medium]: IBMPlexSansArabic_500Medium,
  [fonts.arabic.bold]: IBMPlexSansArabic_600SemiBold,
  ...Feather.font,
};

/**
 * Loads the Latin and Arabic faces of IBM Plex Sans and the icon font, rendering nothing until they are in, so
 * no text first paints in a fallback face. A font that fails to load still lets the app render.
 */
export function FontsProvider({ children }: { children: ReactNode }) {
  const [loaded, error] = useFonts(FILES);
  return loaded || error ? children : null;
}

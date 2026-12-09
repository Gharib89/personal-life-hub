import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Announces a message to the screen reader each time it appears or changes. The web reads a `role="alert"` or
 * `role="status"` live region and Android reads `aria-live`, but VoiceOver on iOS reads neither, so iOS is told
 * outright; the other platforms are not, or they would hear it twice.
 */
export function useAnnounce(message: string | undefined) {
  useEffect(() => {
    if (message && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);
}

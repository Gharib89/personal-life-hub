// expo-location's native module cannot load on Node: a stand-in a test drives through `device`, which records
// every call the app makes, so a test can prove a screen never asked for the position (BR-23).
export const Accuracy = { Balanced: 3 } as const;

export const device = {
  granted: false,
  position: { latitude: 30.0566, longitude: 31.33 },
  // What reverse geocoding finds; null stands for the web, which has none and throws.
  address: null as null | {
    city: string | null;
    district: string | null;
    country: string | null;
    isoCountryCode: string | null;
  },
  // What the permission request throws, as it can where the platform has no geolocation.
  permissionError: null as Error | null,
  calls: [] as string[],
  reset() {
    this.granted = false;
    this.address = null;
    this.permissionError = null;
    this.calls = [];
  },
};

export async function requestForegroundPermissionsAsync() {
  device.calls.push('requestForegroundPermissionsAsync');
  if (device.permissionError) throw device.permissionError;
  return {
    granted: device.granted,
    status: device.granted ? 'granted' : 'denied',
  };
}

export async function getForegroundPermissionsAsync() {
  device.calls.push('getForegroundPermissionsAsync');
  return {
    granted: device.granted,
    status: device.granted ? 'granted' : 'denied',
  };
}

export async function getCurrentPositionAsync(_options?: unknown) {
  device.calls.push('getCurrentPositionAsync');
  if (!device.granted) throw new Error('Location permission not granted');
  return { coords: { ...device.position }, timestamp: 0 };
}

export async function watchPositionAsync() {
  device.calls.push('watchPositionAsync');
  throw new Error('no Module follows the live position (ADR 0003)');
}

export async function reverseGeocodeAsync(_coords: unknown) {
  device.calls.push('reverseGeocodeAsync');
  if (!device.address) throw new Error('reverseGeocodeAsync is not available');
  return [device.address];
}

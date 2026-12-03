import { PowerSyncContext } from '@powersync/react';
import { Stack } from 'expo-router';
import { SessionProvider, useSessionState } from '../lib/session';
import { powersync } from '../powersync/db';

// The auth gate: with no session only the sign-in and sign-up screens exist.
function Gate() {
  const { session } = useSessionState();
  if (session === undefined) return null;
  const signedIn = session !== null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <PowerSyncContext.Provider value={powersync}>
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </PowerSyncContext.Provider>
  );
}

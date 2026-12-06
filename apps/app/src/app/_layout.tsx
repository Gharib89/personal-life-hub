import { Stack } from 'expo-router';
import { AuthGate } from '../core/auth/AuthGate';
import { SessionProvider } from '../core/auth/SessionProvider';
import { SyncProvider } from '../core/sync/SyncProvider';
import { FontsProvider } from '../core/ui/FontsProvider';

// With no session only the sign-in and sign-up screens exist.
export default function RootLayout() {
  return (
    <SyncProvider>
      <SessionProvider>
        <FontsProvider>
          <AuthGate>
            {(signedIn) => (
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Protected guard={!signedIn}>
                  <Stack.Screen name="sign-in" />
                  <Stack.Screen name="sign-up" />
                </Stack.Protected>
                <Stack.Protected guard={signedIn}>
                  <Stack.Screen name="index" />
                </Stack.Protected>
              </Stack>
            )}
          </AuthGate>
        </FontsProvider>
      </SessionProvider>
    </SyncProvider>
  );
}

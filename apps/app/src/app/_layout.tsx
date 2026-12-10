import { Stack } from 'expo-router';
import { AuthGate } from '../core/auth/AuthGate';
import { SessionProvider } from '../core/auth/SessionProvider';
import { I18nProvider } from '../core/i18n/I18nProvider';
import { SyncProvider } from '../core/sync/SyncProvider';
import { FontsProvider } from '../core/ui/FontsProvider';
import { ToastProvider } from '../core/ui';

// With no session only the sign-in and sign-up screens exist. The language wraps every screen, the sign-in
// screens included, and reads the User's Preferences through sync.
export default function RootLayout() {
  return (
    <SyncProvider>
      <SessionProvider>
        <I18nProvider>
          <FontsProvider>
            <ToastProvider>
              <AuthGate>
                {(signedIn) => (
                  <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Protected guard={!signedIn}>
                      <Stack.Screen name="sign-in" />
                      <Stack.Screen name="sign-up" />
                    </Stack.Protected>
                    {/* Named, since the default falls back to the first accessible screen, which in development is
                        the kit page. */}
                    <Stack.Protected guard={signedIn} redirectTo="/sign-in">
                      <Stack.Screen name="(shell)" />
                      <Stack.Screen name="preferences" />
                      <Stack.Screen name="locations" />
                      <Stack.Screen name="onboarding" />
                    </Stack.Protected>
                    {/* The kit page, signed in or out; a production build redirects /kit to the first screen. */}
                    <Stack.Protected guard={__DEV__}>
                      <Stack.Screen name="kit" />
                    </Stack.Protected>
                  </Stack>
                )}
              </AuthGate>
            </ToastProvider>
          </FontsProvider>
        </I18nProvider>
      </SessionProvider>
    </SyncProvider>
  );
}

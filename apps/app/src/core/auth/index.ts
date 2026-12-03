import { useContext } from 'react';
import { SessionContext } from './lib/context';
import type { SessionState } from './lib/context';
import { supabase } from './lib/supabase';

// What the app and features use from auth. The provider is `SessionProvider.tsx`, the gate `AuthGate.tsx`,
// the screens `AuthScreens.tsx` and the Sign out button `SignOutButton.tsx`.
export type { SessionState };

/** The session, and the last error provisioning, connecting or clearing the local data met. */
export const useSessionState = (): SessionState => useContext(SessionContext);

/** Signs out. The SIGNED_OUT event this emits clears local data, the same path every other sign-out takes. */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

import { useContext } from 'react';
import { SessionContext } from './lib/context';
import type { SessionState } from './lib/context';
import { supabase } from './lib/supabase';

// What the app and features use from auth. The provider is `SessionProvider.tsx`, the gate `AuthGate.tsx`
// and the sign-in and sign-up screens `AuthScreens.tsx`.
export type { SessionState };

/** The backend client with the session's token, for the calls that are not queued changes. */
export { api } from './lib/api';

/** The session, and the last error provisioning, connecting or clearing the local data met. */
export const useSessionState = (): SessionState => useContext(SessionContext);

/** Signs out. The SIGNED_OUT event this emits clears local data, the same path every other sign-out takes. */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

import type { Session } from '@supabase/supabase-js';
import { createContext } from 'react';

export type SessionState = {
  // undefined while the stored session is still being read.
  session: Session | null | undefined;
  syncError: string | null;
  /** The signed-in User created their account on this device and has not yet finished or skipped onboarding. */
  onboarding: boolean;
  /** Offers onboarding to the account just created, and to no other User signed in after it. */
  startOnboarding: (userId: string) => void;
  endOnboarding: () => void;
};

export const SessionContext = createContext<SessionState>({
  session: undefined,
  syncError: null,
  onboarding: false,
  startOnboarding: () => {},
  endOnboarding: () => {},
});

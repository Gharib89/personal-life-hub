import type { Session } from '@supabase/supabase-js';
import { createContext } from 'react';

export type SessionState = {
  // undefined while the stored session is still being read.
  session: Session | null | undefined;
  syncError: string | null;
  /** The User has just created their account on this device and not yet finished or skipped onboarding. */
  onboarding: boolean;
  setOnboarding: (on: boolean) => void;
};

export const SessionContext = createContext<SessionState>({
  session: undefined,
  syncError: null,
  onboarding: false,
  setOnboarding: () => {},
});

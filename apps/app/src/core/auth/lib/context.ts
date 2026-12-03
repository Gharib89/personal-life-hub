import type { Session } from '@supabase/supabase-js';
import { createContext } from 'react';

export type SessionState = {
  // undefined while the stored session is still being read.
  session: Session | null | undefined;
  syncError: string | null;
};

export const SessionContext = createContext<SessionState>({
  session: undefined,
  syncError: null,
});

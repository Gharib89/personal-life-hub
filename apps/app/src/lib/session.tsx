import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { provisionAccount } from '../api/backend';
import { Connector } from '../powersync/connector';
import { powersync } from '../powersync/db';
import { supabase } from './supabase';

type SessionState = {
  // undefined while the stored session is still being read.
  session: Session | null | undefined;
  syncError: string | null;
};

const SessionContext = createContext<SessionState>({ session: undefined, syncError: null });
export const useSessionState = () => useContext(SessionContext);

const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession((current) => current ?? data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  // Once per sign-in (keyed by User id, not by token refresh): provision, retrying until it works, then connect.
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      for (let delay = 1000; !cancelled; delay = Math.min(delay * 2, 15000)) {
        try {
          const { data } = await supabase.auth.getSession();
          if (!data.session) return;
          await provisionAccount(data.session.access_token, deviceTimeZone());
          await powersync.connect(new Connector());
          if (!cancelled) setSyncError(null);
          return;
        } catch (err) {
          if (!cancelled) setSyncError(err instanceof Error ? err.message : String(err));
          await wait(delay);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return <SessionContext.Provider value={{ session, syncError }}>{children}</SessionContext.Provider>;
}

// Local data goes first, then the session, so the next User never sees this one's rows.
export async function signOut(): Promise<void> {
  await powersync.disconnectAndClear();
  await supabase.auth.signOut();
}

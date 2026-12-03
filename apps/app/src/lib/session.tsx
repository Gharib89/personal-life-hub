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
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

// The local database holds one User's rows. Connecting and clearing it run one step at a time, so a
// clear never interleaves with a connect still in flight.
let lifecycle: Promise<void> = Promise.resolve();
function inOrder(step: () => Promise<void>): Promise<void> {
  const run = lifecycle.then(step);
  lifecycle = run.catch(() => undefined); // The caller handles the failure; the next step still runs.
  return run;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setSession((current) => current ?? data.session);
    });
    // Every signed-out state clears local data before the gate leaves the signed-in screens, whatever
    // caused it: signOut(), a rejected refresh token, or a sign-out in another tab. Events apply in
    // order, so the next User's session lands only after the clear.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      inOrder(async () => {
        if (!next) await powersync.disconnectAndClear();
        setSession(next);
      }).catch((err) => setSyncError(message(err)));
    });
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
          await inOrder(async () => {
            // A sign-out queued ahead of this step has already cleared Supabase's session: connecting now
            // would download this User's rows again after the clear.
            const { data: current } = await supabase.auth.getSession();
            if (!cancelled && current.session?.user.id === userId) await powersync.connect(new Connector());
          });
          if (!cancelled) setSyncError(null);
          return;
        } catch (err) {
          if (!cancelled) setSyncError(message(err));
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

// The SIGNED_OUT event this emits clears local data, the same path every other sign-out takes.
export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

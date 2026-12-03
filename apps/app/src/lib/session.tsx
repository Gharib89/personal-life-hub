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

const SessionContext = createContext<SessionState>({
  session: undefined,
  syncError: null,
});
export const useSessionState = () => useContext(SessionContext);

const deviceTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export const message = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

// The local database holds one User's rows. Connecting and clearing it run one step at a time, so a
// clear never interleaves with a connect still in flight (an auth event may wait out a connect attempt).
let lifecycle: Promise<void> = Promise.resolve();
// The User whose rows the local database may hold: undefined while unknown, null once cleared.
let localUser: string | null | undefined;
function inOrder(step: () => Promise<void>): Promise<void> {
  const run = lifecycle.then(step);
  lifecycle = run.catch(() => undefined); // The caller handles the failure; the next step still runs.
  return run;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    // Local data is cleared whenever the User changes, before the gate shows the next User's screens,
    // whatever caused it: signOut(), a rejected refresh token, or a sign-out or sign-in in another tab.
    // supabase-js emits INITIAL_SESSION first, null when there is no session.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      inOrder(async () => {
        const user = next?.user.id ?? null;
        // At start, the stored rows are taken to be the stored session's User.
        if (event === 'INITIAL_SESSION' && user) localUser = user;
        if (localUser !== user) {
          try {
            await powersync.disconnectAndClear();
            localUser = user;
          } catch (err) {
            // localUser keeps the old User, so the next auth event clears again and no signed-in screen
            // opens meanwhile; the signed-out screens may. This holds until the app restarts, when
            // INITIAL_SESSION trusts the stored session's User again.
            setSyncError(message(err));
            if (user) return;
          }
        }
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
            if (!cancelled && current.session?.user.id === userId)
              await powersync.connect(new Connector());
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

  return (
    <SessionContext.Provider value={{ session, syncError }}>
      {children}
    </SessionContext.Provider>
  );
}

// The SIGNED_OUT event this emits clears local data, the same path every other sign-out takes.
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

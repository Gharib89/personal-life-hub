import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { clearIfUserChanged } from '../../sync/connection';
import { message } from '../../ui';
import { supabase } from './supabase';

/**
 * Session state: the signed-in session, undefined while the stored one is still being read. Local data is
 * cleared whenever the User changes, before the gate shows the next User's screens, whatever caused it:
 * signOut(), a rejected refresh token, or a sign-out or sign-in in another tab. supabase-js emits
 * INITIAL_SESSION first, null when there is no session.
 */
export function useSession(
  setSyncError: (error: string | null) => void,
): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      const user = next?.user.id ?? null;
      clearIfUserChanged(user, event === 'INITIAL_SESSION').then(
        () => setSession(next),
        (err: unknown) => {
          // The local database keeps the old User, so the next auth event clears again and no signed-in
          // screen opens meanwhile; the signed-out screens may. This holds until the app restarts, when
          // INITIAL_SESSION trusts the stored session's User again.
          setSyncError(message(err));
          if (!user) setSession(next);
        },
      );
    });
    return () => data.subscription.unsubscribe();
  }, [setSyncError]);

  return session;
}

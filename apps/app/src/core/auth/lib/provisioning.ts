import { useEffect } from 'react';
import { createApiClient } from '../../api';
import { deviceLanguage } from '../../i18n';
import { connectSync } from '../../sync/connection';
import { message } from '../../ui';
import { accessToken, supabase } from './supabase';

const api = createApiClient({ getToken: accessToken });

const deviceTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Provisioning, once per sign-in (keyed by User id, not by token refresh): provision the account, retrying
 * with backoff until it works, then connect sync.
 */
export function useProvisioning(
  userId: string | undefined,
  setSyncError: (error: string | null) => void,
): void {
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      for (let delay = 1000; !cancelled; delay = Math.min(delay * 2, 15000)) {
        try {
          const { data } = await supabase.auth.getSession();
          if (!data.session) return;
          // The language the sign-in screens showed, which before the first sync is the device's.
          const provisioned = await api.provisionAccount(
            deviceTimeZone(),
            deviceLanguage(),
          );
          if (provisioned.outcome !== 'applied')
            throw new Error(provisioned.reason);
          await connectSync(
            { getToken: accessToken, sendChange: api.sendChange },
            async () => {
              const { data: current } = await supabase.auth.getSession();
              return !cancelled && current.session?.user.id === userId;
            },
          );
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
  }, [userId, setSyncError]);
}

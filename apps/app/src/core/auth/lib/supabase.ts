import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { config } from '../../config';

const isNative = Platform.OS !== 'web';

export const supabase = createClient(config.supabaseUrl, config.supabaseKey, {
  auth: {
    // Web uses supabase-js's default (localStorage); native persists in AsyncStorage.
    ...(isNative ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Native has no page visibility: refresh tokens only while the app is in the foreground.
if (isNative) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** The session's access token, null when signed out; what `core/api` and `core/sync` take as `getToken`. */
export async function accessToken(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.access_token ?? null;
}

export const message = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

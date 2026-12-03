import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { config } from '../config';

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

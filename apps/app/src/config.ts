// Public, build-time configuration. Defaults point at the local stack (Android reaches the Mac through `adb reverse`).
export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321',
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
  powersyncUrl:
    process.env.EXPO_PUBLIC_POWERSYNC_URL ?? 'http://127.0.0.1:8080',
  backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL ?? 'http://127.0.0.1:8787',
};

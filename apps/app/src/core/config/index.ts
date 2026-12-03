// Public, build-time configuration, checked when the app starts.

export type Config = {
  supabaseUrl: string;
  supabaseKey: string;
  powersyncUrl: string;
  backendUrl: string;
};

type Env = Record<string, string | undefined>;

// The local stack (`pnpm db:start`, `pnpm sync:start`, `pnpm dev:backend`); Android reaches it through
// `adb reverse`. Used only in development: a release build missing a value must not fall back to localhost.
const localStack: Record<string, string> = {
  EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
  EXPO_PUBLIC_POWERSYNC_URL: 'http://127.0.0.1:8080',
  EXPO_PUBLIC_BACKEND_URL: 'http://127.0.0.1:8787',
};

/** Reads the configuration from `env`; outside development, throws naming every missing or empty value. */
export function readConfig(env: Env, development: boolean): Config {
  const missing = Object.keys(localStack).filter((name) => !env[name]);
  if (missing.length > 0 && !development)
    throw new Error(`missing configuration: ${missing.join(', ')}`);
  const value = (name: string) => env[name] || localStack[name];
  return {
    supabaseUrl: value('EXPO_PUBLIC_SUPABASE_URL'),
    supabaseKey: value('EXPO_PUBLIC_SUPABASE_KEY'),
    powersyncUrl: value('EXPO_PUBLIC_POWERSYNC_URL'),
    backendUrl: value('EXPO_PUBLIC_BACKEND_URL'),
  };
}

// Expo inlines each `process.env.EXPO_PUBLIC_*` only where it is read by its full name, so each is named here.
export const config = readConfig(
  {
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_KEY: process.env.EXPO_PUBLIC_SUPABASE_KEY,
    EXPO_PUBLIC_POWERSYNC_URL: process.env.EXPO_PUBLIC_POWERSYNC_URL,
    EXPO_PUBLIC_BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL,
  },
  process.env.NODE_ENV !== 'production',
);

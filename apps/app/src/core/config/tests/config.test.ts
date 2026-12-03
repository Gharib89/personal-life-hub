import { describe, expect, it } from 'vitest';
import { readConfig } from '../index';

const complete = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://hub.supabase.co',
  EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_key',
  EXPO_PUBLIC_POWERSYNC_URL: 'https://hub.powersync.journeyapps.com',
  EXPO_PUBLIC_BACKEND_URL: 'https://api.hub.example',
};

describe('readConfig', () => {
  it('reads every value from the environment', () => {
    expect(readConfig(complete, false)).toEqual({
      supabaseUrl: 'https://hub.supabase.co',
      supabaseKey: 'sb_publishable_key',
      powersyncUrl: 'https://hub.powersync.journeyapps.com',
      backendUrl: 'https://api.hub.example',
    });
  });

  it('falls back to the local stack in development', () => {
    expect(readConfig({}, true)).toEqual({
      supabaseUrl: 'http://127.0.0.1:54321',
      supabaseKey: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
      powersyncUrl: 'http://127.0.0.1:8080',
      backendUrl: 'http://127.0.0.1:8787',
    });
  });

  it('throws outside development when a value is missing, naming it', () => {
    const { EXPO_PUBLIC_SUPABASE_KEY: _key, ...missingKey } = complete;
    expect(() => readConfig(missingKey, false)).toThrow(
      /EXPO_PUBLIC_SUPABASE_KEY/,
    );
  });

  it('treats an empty value as missing', () => {
    expect(() =>
      readConfig({ ...complete, EXPO_PUBLIC_BACKEND_URL: '' }, false),
    ).toThrow(/EXPO_PUBLIC_BACKEND_URL/);
  });
});

import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';

describe('config', () => {
  it('defaults to the local Supabase stack and the system Clock', () => {
    const c = loadConfig({});
    expect(c.fixedClockAt).toBeNull();
    expect(c.jwksUrl).toBe(
      'http://127.0.0.1:54321/auth/v1/.well-known/jwks.json',
    );
    expect(c.issuer).toBe('http://127.0.0.1:54321/auth/v1');
    expect(c.databaseUrl).toContain('54322');
  });

  it('allows the Expo web origin by default and takes CORS_ORIGINS as a list', () => {
    expect(loadConfig({}).corsOrigins).toEqual(['http://localhost:8081']);
    expect(
      loadConfig({ CORS_ORIGINS: 'https://a.example, https://b.example' })
        .corsOrigins,
    ).toEqual(['https://a.example', 'https://b.example']);
  });

  it('fixes the Clock when HUB_CLOCK_FIXED_AT is set', () => {
    expect(
      loadConfig({
        HUB_CLOCK_FIXED_AT: '2026-12-03T07:00:00Z',
      }).fixedClockAt?.toISOString(),
    ).toBe('2026-12-03T07:00:00.000Z');
  });

  it('refuses a fixed Clock that is not an instant', () => {
    expect(() => loadConfig({ HUB_CLOCK_FIXED_AT: 'soon' })).toThrow(
      /HUB_CLOCK_FIXED_AT/,
    );
  });

  it('takes the AI provider key from the environment only, with no default', () => {
    expect(loadConfig({}).anthropicApiKey).toBeNull();
    expect(loadConfig({ ANTHROPIC_API_KEY: '' }).anthropicApiKey).toBeNull();
    expect(loadConfig({ ANTHROPIC_API_KEY: 'sk-test' }).anthropicApiKey).toBe(
      'sk-test',
    );
  });

  it('takes the Storage key from the environment only, and Storage from the Supabase URL', () => {
    expect(loadConfig({}).supabaseSecretKey).toBeNull();
    expect(loadConfig({}).supabaseUrl).toBe('http://127.0.0.1:54321');
    const c = loadConfig({
      SUPABASE_URL: 'https://x.supabase.co',
      SUPABASE_SECRET_KEY: 'sb_secret_test',
    });
    expect(c.supabaseUrl).toBe('https://x.supabase.co');
    expect(c.supabaseSecretKey).toBe('sb_secret_test');
  });

  it('takes the JWKS URL, issuer and port from the environment', () => {
    const c = loadConfig({
      SUPABASE_JWKS_URL: 'https://x/jwks',
      SUPABASE_JWT_ISSUER: 'https://x/auth',
      PORT: '9000',
    });
    expect(c).toMatchObject({
      jwksUrl: 'https://x/jwks',
      issuer: 'https://x/auth',
      port: 9000,
    });
  });
});

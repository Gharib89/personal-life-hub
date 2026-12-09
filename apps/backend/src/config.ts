export type Config = {
  port: number;
  databaseUrl: string;
  jwksUrl: string;
  issuer: string;
  // Set => the backend runs on a fixed Clock with test controls (local, CI). Unset => system Clock.
  fixedClockAt: Date | null;
  // Browser origins allowed to call /v1 (CORS_ORIGINS, comma-separated).
  corsOrigins: string[];
  // The AI provider's key (ANTHROPIC_API_KEY), held only in the backend's secrets. Unset => null.
  anthropicApiKey: string | null;
  // Supabase, whose Storage holds Attachment images (SUPABASE_URL).
  supabaseUrl: string;
  // Storage's secret key (SUPABASE_SECRET_KEY), held only in the backend's secrets. Unset => null,
  // and the Attachment routes answer 503.
  supabaseSecretKey: string | null;
};

export function loadConfig(env: Record<string, string | undefined>): Config {
  const fixedRaw = env.HUB_CLOCK_FIXED_AT;
  let fixedClockAt: Date | null = null;
  if (fixedRaw) {
    fixedClockAt = new Date(fixedRaw);
    if (Number.isNaN(fixedClockAt.getTime()))
      throw new Error(`HUB_CLOCK_FIXED_AT is not an ISO instant: ${fixedRaw}`);
  }
  const port = Number(env.PORT ?? '8787');
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error(`PORT is not a port: ${env.PORT}`);
  const supabaseUrl = env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
  return {
    port,
    databaseUrl:
      env.DATABASE_URL ??
      'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
    jwksUrl:
      env.SUPABASE_JWKS_URL ?? `${supabaseUrl}/auth/v1/.well-known/jwks.json`,
    issuer: env.SUPABASE_JWT_ISSUER ?? `${supabaseUrl}/auth/v1`,
    fixedClockAt,
    corsOrigins: (env.CORS_ORIGINS ?? 'http://localhost:8081')
      .split(',')
      .map((o) => o.trim())
      .filter((o) => o !== ''),
    anthropicApiKey: env.ANTHROPIC_API_KEY || null,
    supabaseUrl,
    supabaseSecretKey: env.SUPABASE_SECRET_KEY || null,
  };
}

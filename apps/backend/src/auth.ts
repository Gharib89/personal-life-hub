import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { JWTVerifyGetKey } from 'jose';
import { isUuid } from './validation.ts';

// Verifies a bearer token and returns the User id (the Supabase auth `sub`).
// Throws when the token is not acceptable.
export type TokenVerifier = (token: string) => Promise<{ sub: string }>;

export function createJwtVerifier(opts: {
  keys: JWTVerifyGetKey;
  issuer: string;
  audience?: string;
}): TokenVerifier {
  return async (token) => {
    const { payload } = await jwtVerify(token, opts.keys, {
      issuer: opts.issuer,
      audience: opts.audience ?? 'authenticated',
    });
    if (!isUuid(payload.sub)) throw new Error('token subject is not a user id');
    return { sub: payload.sub.toLowerCase() };
  };
}

export function remoteKeys(jwksUrl: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(jwksUrl));
}

import type { ReactNode } from 'react';
import { useSessionState } from './index';

/**
 * The auth gate: renders nothing until the stored session is read, then the navigator `children` builds for
 * whether a User is signed in.
 */
export function AuthGate({
  children,
}: {
  children: (signedIn: boolean) => ReactNode;
}) {
  const { session } = useSessionState();
  if (session === undefined) return null;
  return children(session !== null);
}

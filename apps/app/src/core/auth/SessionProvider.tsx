import { useState } from 'react';
import type { ReactNode } from 'react';
import { SessionContext } from './lib/context';
import { useProvisioning } from './lib/provisioning';
import { useSession } from './lib/session';

/** Composes the session state and provisioning, which connects sync; `useSessionState` reads what it holds. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [syncError, setSyncError] = useState<string | null>(null);
  // Held in memory only: onboarding is offered once, right after sign-up, and never on a later sign-in.
  const [onboarding, setOnboarding] = useState(false);
  const session = useSession(setSyncError);
  useProvisioning(session?.user.id, setSyncError);
  return (
    <SessionContext.Provider
      value={{ session, syncError, onboarding, setOnboarding }}
    >
      {children}
    </SessionContext.Provider>
  );
}

import { useState } from 'react';
import type { ReactNode } from 'react';
import { SessionContext } from './lib/context';
import { useProvisioning } from './lib/provisioning';
import { useSession } from './lib/session';

/** Composes the session state and provisioning, which connects sync; `useSessionState` reads what it holds. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [syncError, setSyncError] = useState<string | null>(null);
  // Held in memory only, for the account the sign-up created: onboarding is offered once, right after sign-up,
  // and never to another User signed in on this device after it.
  const [onboardingFor, setOnboardingFor] = useState<string | null>(null);
  const session = useSession(setSyncError);
  useProvisioning(session?.user.id, setSyncError);
  const onboarding =
    onboardingFor !== null && onboardingFor === session?.user.id;
  return (
    <SessionContext.Provider
      value={{
        session,
        syncError,
        onboarding,
        startOnboarding: setOnboardingFor,
        endOnboarding: () => setOnboardingFor(null),
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

import type { ReactNode } from 'react';
import { powersync } from './lib/db';
import { DatabaseProvider } from './lib/hooks';

/** The app's sync provider: the root layout renders it without importing PowerSync. */
export function SyncProvider({ children }: { children: ReactNode }) {
  return <DatabaseProvider database={powersync}>{children}</DatabaseProvider>;
}

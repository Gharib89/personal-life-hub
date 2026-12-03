import { PowerSyncContext } from '@powersync/react';
import type { ReactNode } from 'react';
import { powersync } from './lib/db';

/** Mounts PowerSync's own context, which `@powersync/react`'s hooks read, so the root layout imports no PowerSync. */
export function SyncProvider({ children }: { children: ReactNode }) {
  return (
    <PowerSyncContext.Provider value={powersync}>
      {children}
    </PowerSyncContext.Provider>
  );
}

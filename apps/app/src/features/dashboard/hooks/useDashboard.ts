import { useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import { useDatabase, useSyncedQuery } from '../../../core/sync';
import {
  layoutsQuery,
  modulesQuery,
  readLayoutItems,
  saveLayout,
  saveModuleEnabled,
} from '../data/dashboardRepository';
import { applyLayoutAction, arrange, parseItems, platformOf } from '../model';
import type {
  LayoutAction,
  LayoutRecord,
  ModuleKey,
  ModuleRecord,
  ShownModule,
} from '../model';

export type Dashboard = {
  /** False until the first sync has delivered this platform's Layout. */
  ready: boolean;
  /** Whether each Module is enabled for the account. */
  enabled: ReadonlySet<ModuleKey>;
  shown: ShownModule[];
  hidden: ModuleKey[];
  /** Arranges this platform's Layout. */
  act: (action: LayoutAction) => Promise<void>;
  /** Enables or disables a Module everywhere. */
  setEnabled: (module: ModuleKey, on: boolean) => Promise<void>;
};

/** The account's Modules and this platform's Layout, and the writes that change them. */
export function useDashboard(): Dashboard {
  const db = useDatabase();
  const writes = useRef<Promise<void>>(Promise.resolve());
  const modules = useSyncedQuery<ModuleRecord>(modulesQuery);
  const layouts = useSyncedQuery<LayoutRecord>(layoutsQuery);
  const layout = layouts.find((l) => l.platform === platformOf(Platform.OS));

  const enabled = useMemo(
    () =>
      new Set(
        modules
          .filter((m) => m.enabled === 1)
          .map((m) => m.module as ModuleKey),
      ),
    [modules],
  );
  const items = useMemo(() => parseItems(layout?.items), [layout?.items]);
  const { shown, hidden } = useMemo(
    () => arrange(items, enabled),
    [items, enabled],
  );

  return {
    ready: layout !== undefined,
    enabled,
    shown,
    hidden,
    act: (action) => {
      if (!layout) return Promise.resolve();
      // One action at a time, each on the stored items, so a second tap before the first one renders builds on
      // it instead of overwriting it with the items this render saw.
      const write = writes.current.then(async () => {
        const stored = parseItems(await readLayoutItems(db, layout.id));
        const next = applyLayoutAction(stored, enabled, action);
        // An action that changes nothing writes nothing (see applyLayoutAction).
        if (next !== stored) await saveLayout(db, layout.id, next);
      });
      // The queue only orders the writes; the caller gets `write` itself, so a failure still reaches the screen.
      writes.current = write.catch(() => {});
      return write;
    },
    setEnabled: async (module, on) => {
      const row = modules.find((m) => m.module === module);
      if (row) await saveModuleEnabled(db, row.id, on);
    },
  };
}

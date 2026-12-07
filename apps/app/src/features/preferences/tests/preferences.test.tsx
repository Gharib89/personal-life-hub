// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Change, ChangeOutcome } from '../../../core/api';
import { Connector, useDatabase } from '../../../core/sync';
import { SyncProvider } from '../../../core/sync/SyncProvider';
import { usePreferences } from '../index';
import type { Draft } from '../model';
import { renderHook } from '../../../../test-support/render';

type Hook = Awaited<ReturnType<typeof mount>>;
let hook: Hook;

// Preferences through its entry point, over the app's own database module (on PowerSync's Node driver).
async function mount() {
  return renderHook(
    () => ({ ...usePreferences(), db: useDatabase() }),
    (children) => <SyncProvider>{children}</SyncProvider>,
  );
}

// The row as the first download leaves it: in the local store, with nothing queued.
async function downloaded() {
  const { db } = hook.current();
  await db.execute('DELETE FROM preferences');
  await db.execute(
    "INSERT INTO preferences (id, display_name, time_zone, first_day_of_week, version) VALUES ('p1', 'Ann', 'UTC', 1, 1)",
  );
  // The database outlives each test: drop whatever an earlier one left queued.
  for (
    let tx = await db.getNextCrudTransaction();
    tx;
    tx = await db.getNextCrudTransaction()
  )
    await tx.complete();
  await vi.waitFor(() => expect(hook.current().prefs?.version).toBe(1));
}

const save = (edits: Partial<Draft>) => act(() => hook.current().save(edits));

beforeEach(async () => {
  hook = await mount();
  await downloaded();
});

afterEach(() => hook.unmount());

describe('usePreferences', () => {
  it('shows the synced row', () => {
    expect(hook.current().prefs).toMatchObject({
      display_name: 'Ann',
      time_zone: 'UTC',
    });
  });

  it('saves only the edited fields, bumping the local version', async () => {
    await save({ displayName: 'Alice' });
    await vi.waitFor(() => expect(hook.current().prefs?.version).toBe(2));
    expect(hook.current().prefs).toMatchObject({
      display_name: 'Alice',
      time_zone: 'UTC',
    });
    const tx = await hook.current().db.getNextCrudTransaction();
    expect(tx?.crud.map((e) => e.opData)).toEqual([
      { display_name: 'Alice', version: 2 },
    ]);
  });

  it.each([
    [true, 1],
    [false, 0],
  ])(
    'saves the AI switch %s as %i, the integer PowerSync holds a boolean as',
    async (on, stored) => {
      await act(() => hook.current().setAi(on));
      const tx = await hook.current().db.getNextCrudTransaction();
      expect(tx?.crud.map((e) => e.opData)).toEqual([
        { ai_enabled: stored, version: 2 },
      ]);
    },
  );

  it('sends an empty first day as null, for the backend to reject', async () => {
    await save({ firstDay: ' ' });
    const tx = await hook.current().db.getNextCrudTransaction();
    expect(tx?.crud[0].opData).toMatchObject({ first_day_of_week: null });
  });

  it('saves the language, hijri display and Hijri Adjustment as the row holds them', async () => {
    await save({ language: 'ar', hijriDisplay: true, hijriAdjustment: '-1' });
    const tx = await hook.current().db.getNextCrudTransaction();
    expect(tx?.crud[0].opData).toEqual({
      language: 'ar',
      hijri_display: 1,
      hijri_adjustment: -1,
      version: 2,
    });
  });

  it('uploads two saves queued before the first download lands, neither lost', async () => {
    const versions: Record<string, number> = { p1: 1 };
    const received: Change[] = [];
    // The write API's version rule (ADR 0010): a change applies only against the row's current version.
    const sendChange = async (change: Change): Promise<ChangeOutcome> => {
      received.push(change);
      if (change.baseVersion !== versions[change.id])
        return {
          outcome: 'sync_conflict',
          currentVersion: versions[change.id],
        };
      versions[change.id] += 1;
      return { outcome: 'applied', version: versions[change.id] };
    };
    const connector = new Connector({ getToken: async () => 't', sendChange });

    await save({ displayName: 'Alice' });
    await save({ timeZone: 'Asia/Tokyo' });
    const { db } = hook.current();
    await connector.uploadData(db);
    await connector.uploadData(db);

    expect(received.map((c) => [c.baseVersion, c.data])).toEqual([
      [1, { display_name: 'Alice' }],
      [2, { time_zone: 'Asia/Tokyo' }],
    ]);
    expect(versions.p1).toBe(3);
    expect(await db.getNextCrudTransaction()).toBeNull();
  });
});

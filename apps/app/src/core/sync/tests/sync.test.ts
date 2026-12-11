import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PowerSyncDatabase } from '@powersync/node';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Change, ChangeOutcome } from '../../api';
import {
  AppSchema,
  Connector,
  localCreate,
  localDelete,
  localWrite,
  newId,
} from '../index';

let db: PowerSyncDatabase;

// A row as the first download leaves it: in the local store, with nothing queued.
async function downloaded(id: string, version: number) {
  await db.execute(
    'INSERT INTO preferences (id, display_name, time_zone, version) VALUES (?, ?, ?, ?)',
    [id, 'Ann', 'UTC', version],
  );
  await (await db.getNextCrudTransaction())?.complete();
}

// The write API's rules (ADR 0010): a change with no fields is rejected, and one applies only against
// the row's current version.
function backend(versions: Record<string, number>) {
  const received: Change[] = [];
  const rows: Record<string, Record<string, unknown>> = {};
  const sendChange = async (change: Change): Promise<ChangeOutcome> => {
    received.push(change);
    if (Object.keys(change.data).length === 0)
      return { outcome: 'rejected', reason: 'no_changes' };
    const current = versions[change.id];
    if (change.baseVersion !== current)
      return { outcome: 'sync_conflict', currentVersion: current };
    versions[change.id] = current + 1;
    rows[change.id] = { ...rows[change.id], ...change.data };
    return { outcome: 'applied', version: versions[change.id] };
  };
  return { received, rows, versions, sendChange };
}

const connectorFor = (sendChange: Connector['sendChange']) =>
  new Connector({ getToken: async () => 'token-1', sendChange });

beforeEach(async () => {
  db = new PowerSyncDatabase({
    schema: AppSchema,
    database: {
      dbFilename: 'sync.db',
      dbLocation: mkdtempSync(join(tmpdir(), 'hub-sync-')),
    },
  });
  await db.init();
});

afterEach(() => db.close());

describe('localWrite', () => {
  it('writes the values and bumps the local version', async () => {
    await downloaded('p1', 1);
    await localWrite(db, 'preferences', 'p1', { display_name: 'Alice' });
    expect(
      await db.get('SELECT display_name, version FROM preferences'),
    ).toEqual({ display_name: 'Alice', version: 2 });
  });

  it('queues the change with the version it was made against', async () => {
    await downloaded('p1', 1);
    await localWrite(db, 'preferences', 'p1', { time_zone: 'Asia/Tokyo' });
    const tx = await db.getNextCrudTransaction();
    expect(tx?.crud.map((e) => [e.opData, e.previousValues])).toEqual([
      [{ time_zone: 'Asia/Tokyo', version: 2 }, { version: 1 }],
    ]);
  });

  it('writes nothing when no value changes: no version bump, nothing queued', async () => {
    await downloaded('p1', 1);
    await localWrite(db, 'preferences', 'p1', {
      display_name: 'Ann',
      time_zone: 'UTC',
    });
    expect(await db.get('SELECT version FROM preferences')).toEqual({
      version: 1,
    });
    expect(await db.getNextCrudTransaction()).toBeNull();
  });
});

describe('localCreate', () => {
  it('inserts the row at version 1 and uploads it as a create with no base', async () => {
    await localCreate(db, 'task_lists', 'l1', { name: 'Home', position: 1 });
    expect(
      await db.get('SELECT name, position, version FROM task_lists'),
    ).toEqual({ name: 'Home', position: 1, version: 1 });

    const received: Change[] = [];
    await connectorFor(async (change) => {
      received.push(change);
      return { outcome: 'applied', version: 1 };
    }).uploadData(db);
    expect(received).toMatchObject([
      {
        table: 'task_lists',
        op: 'PUT',
        id: 'l1',
        data: { name: 'Home', position: 1 },
        baseVersion: undefined,
      },
    ]);
  });

  it('makes a new row id with the database, a v4 uuid', async () => {
    const [a, b] = [await newId(db), await newId(db)];
    expect(a).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(a).not.toBe(b);
  });

  it('makes a later edit of the new row against version 1', async () => {
    await localCreate(db, 'task_lists', 'l1', { name: 'Home' });
    await localWrite(db, 'task_lists', 'l1', { name: 'House' });
    const create = await db.getNextCrudTransaction();
    expect(create?.crud.map((e) => [e.op, e.previousValues])).toEqual([
      ['PUT', undefined],
    ]);
    await create?.complete();
    const edit = await db.getNextCrudTransaction();
    expect(edit?.crud.map((e) => [e.op, e.previousValues])).toEqual([
      ['PATCH', { version: 1 }],
    ]);
  });
});

describe('localDelete', () => {
  it('removes the row locally and uploads a delete against the version it was made on', async () => {
    await db.execute(
      "INSERT INTO subtasks (id, task_id, title, version) VALUES ('s1', 't1', 'Draft', 3)",
    );
    await (await db.getNextCrudTransaction())?.complete();
    await localDelete(db, 'subtasks', 's1');
    expect(await db.getAll('SELECT id FROM subtasks')).toEqual([]);

    const received: Change[] = [];
    await connectorFor(async (change) => {
      received.push(change);
      return { outcome: 'applied', version: 4 };
    }).uploadData(db);
    expect(received).toMatchObject([
      {
        table: 'subtasks',
        op: 'DELETE',
        id: 's1',
        data: {},
        baseVersion: 3,
      },
    ]);
    expect(await db.getNextCrudTransaction()).toBeNull();
  });
});

describe('Connector', () => {
  it('uploads two saves queued before the first download lands, both applied', async () => {
    await downloaded('p1', 1);
    const server = backend({ p1: 1 });
    const connector = connectorFor(server.sendChange);

    await localWrite(db, 'preferences', 'p1', { display_name: 'Alice' });
    await localWrite(db, 'preferences', 'p1', { time_zone: 'Asia/Tokyo' });
    await connector.uploadData(db);
    await connector.uploadData(db);

    expect(server.received.map((c) => [c.baseVersion, c.data])).toEqual([
      [1, { display_name: 'Alice' }],
      [2, { time_zone: 'Asia/Tokyo' }],
    ]);
    expect(server.rows.p1).toEqual({
      display_name: 'Alice',
      time_zone: 'Asia/Tokyo',
    });
    expect(server.versions.p1).toBe(3);
    expect(await db.getNextCrudTransaction()).toBeNull();
  });

  // #160: the Task editor saves every field, then moves the Task; an unchanged save must not leave the
  // move a stale base.
  it('applies a change made after a save that changed nothing', async () => {
    await downloaded('p1', 1);
    const server = backend({ p1: 1 });
    const connector = connectorFor(server.sendChange);

    await localWrite(db, 'preferences', 'p1', { display_name: 'Ann' });
    await localWrite(db, 'preferences', 'p1', { time_zone: 'Asia/Tokyo' });
    await connector.uploadData(db);
    await connector.uploadData(db);

    expect(server.received.map((c) => [c.baseVersion, c.data])).toEqual([
      [1, { time_zone: 'Asia/Tokyo' }],
    ]);
    expect(server.versions.p1).toBe(2);
  });

  it('keeps the change queued when the outcome is transient', async () => {
    await downloaded('p1', 1);
    await localWrite(db, 'preferences', 'p1', { display_name: 'Alice' });
    const connector = connectorFor(async () => ({
      outcome: 'transient',
      reason: 'timed out after 15000 ms',
    }));
    await expect(connector.uploadData(db)).rejects.toThrow(/timed out/);
    expect(await db.getNextCrudTransaction()).not.toBeNull();
  });

  it('gives each change an id from the database client id and the entry, the same when it is re-sent', async () => {
    await downloaded('p1', 1);
    await localWrite(db, 'preferences', 'p1', { display_name: 'Alice' });
    await localWrite(db, 'preferences', 'p1', { time_zone: 'Asia/Tokyo' });
    const server = backend({ p1: 1 });
    let calls = 0;
    // The backend applies the first change, but its answer is lost, as when the app is killed mid-upload.
    const connector = connectorFor(async (change) => {
      const answer = await server.sendChange(change);
      return calls++ === 0
        ? { outcome: 'transient', reason: 'connection lost' }
        : answer;
    });
    await expect(connector.uploadData(db)).rejects.toThrow(/connection lost/);
    await connector.uploadData(db);
    await connector.uploadData(db);

    const clientId = await db.getClientId();
    const [first, resent, second] = server.received.map((c) => c.changeId);
    expect(first).toMatch(new RegExp(`^${clientId}:\\d+$`));
    expect(resent).toBe(first);
    expect(second).toMatch(new RegExp(`^${clientId}:\\d+$`));
    expect(second).not.toBe(first);
    expect(await db.getNextCrudTransaction()).toBeNull();
  });

  it('hands PowerSync the token for its credentials', async () => {
    const connector = connectorFor(async () => ({
      outcome: 'transient',
      reason: 'unused',
    }));
    expect(await connector.fetchCredentials()).toMatchObject({
      token: 'token-1',
    });
  });
});

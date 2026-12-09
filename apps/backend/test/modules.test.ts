import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
beforeAll(async () => {
  s = await createStack();
});
afterAll(async () => {
  await s.close();
});

type U = { sub: string; token: string };

async function newUser(): Promise<U> {
  const sub = randomUUID();
  const token = await s.token(sub);
  await s.call('POST', '/v1/account', {}, token);
  return { sub, token };
}

async function moduleRows(sub: string) {
  return (
    await s.pool.query(
      'select id, module, enabled, settings, version from modules where user_id = $1 order by module',
      [sub],
    )
  ).rows;
}

async function layoutRows(sub: string) {
  return (
    await s.pool.query(
      'select id, platform, items, version from layouts where user_id = $1 order by platform',
      [sub],
    )
  ).rows as { id: string; platform: string; items: unknown; version: number }[];
}

async function moduleId(sub: string, module: string): Promise<string> {
  return (await moduleRows(sub)).find((r) => r.module === module).id;
}

async function layoutId(sub: string, platform: string): Promise<string> {
  return (await layoutRows(sub)).find((r) => r.platform === platform)!.id;
}

function change(
  u: U,
  table: string,
  id: string,
  data: unknown,
  baseVersion = 1,
) {
  return s.call(
    'POST',
    '/v1/changes',
    { table, op: 'PATCH', id, data, baseVersion },
    u.token,
  );
}

// PowerSync uploads a JSON column as its text, so the app's change carries a string.
const json = (v: unknown) => JSON.stringify(v);

describe('provisioning', () => {
  it('gives a new User every Module of this phase, enabled with no settings, and an empty Layout per platform', async () => {
    const u = await newUser();
    expect(
      (await moduleRows(u.sub)).map(({ module, enabled, settings }) => ({
        module,
        enabled,
        settings,
      })),
    ).toEqual(
      ['calendar', 'notes', 'prayer_times', 'rates', 'tasks', 'weather'].map(
        (module) => ({ module, enabled: true, settings: {} }),
      ),
    );
    expect(
      (await layoutRows(u.sub)).map(({ platform, items }) => ({
        platform,
        items,
      })),
    ).toEqual([
      { platform: 'mobile', items: [] },
      { platform: 'web', items: [] },
    ]);
  });

  it('creates them once when the account is provisioned again', async () => {
    const u = await newUser();
    await s.call('POST', '/v1/account', {}, u.token);
    expect(await moduleRows(u.sub)).toHaveLength(6);
    expect(await layoutRows(u.sub)).toHaveLength(2);
  });
});

describe('BR-02', () => {
  it('BR-02: each platform keeps its own Layout while Module settings are one row shared by both', async () => {
    const u = await newUser();
    const web = [
      { module: 'weather', span: 4, rows: 2, hidden: false },
      { module: 'calendar', span: 2, rows: 5, hidden: false },
      { module: 'notes', span: 1, rows: 2, hidden: true },
    ];
    const mobile = [{ module: 'calendar', span: 1, rows: 3, hidden: false }];

    expect(
      (
        await change(u, 'layouts', await layoutId(u.sub, 'web'), {
          items: json(web),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await change(u, 'layouts', await layoutId(u.sub, 'mobile'), {
          items: json(mobile),
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await change(u, 'modules', await moduleId(u.sub, 'weather'), {
          settings: json({ note: 'shared' }),
        })
      ).status,
    ).toBe(200);

    // Arranging one platform never touched the other's Layout.
    expect(
      (await layoutRows(u.sub)).map(({ platform, items }) => ({
        platform,
        items,
      })),
    ).toEqual([
      { platform: 'mobile', items: mobile },
      { platform: 'web', items: web },
    ]);
    // The Module's settings live on its one account-wide row, not on either Layout.
    const weather = (await moduleRows(u.sub)).filter(
      (r) => r.module === 'weather',
    );
    expect(weather).toEqual([
      expect.objectContaining({ settings: { note: 'shared' }, version: 2 }),
    ]);
  });
});

describe('POST /v1/changes on modules and layouts', () => {
  it('disables and re-enables a Module, the switch as the integer PowerSync uploads', async () => {
    const u = await newUser();
    const id = await moduleId(u.sub, 'notes');
    const off = await change(u, 'modules', id, { enabled: 0 });
    expect(await off.json()).toEqual({ outcome: 'applied', version: 2 });
    const on = await change(u, 'modules', id, { enabled: 1 }, 2);
    expect(await on.json()).toEqual({ outcome: 'applied', version: 3 });
    expect((await moduleRows(u.sub)).find((r) => r.id === id)).toMatchObject({
      enabled: true,
      version: 3,
    });
  });

  it('resets a Layout to the default by writing an empty one', async () => {
    const u = await newUser();
    const id = await layoutId(u.sub, 'web');
    await change(u, 'layouts', id, {
      items: json([{ module: 'tasks', span: 2, rows: 3, hidden: false }]),
    });
    const reset = await change(u, 'layouts', id, { items: '[]' }, 2);
    expect(reset.status).toBe(200);
    expect((await layoutRows(u.sub)).find((r) => r.id === id)?.items).toEqual(
      [],
    );
  });

  it('answers a stale Layout base as a Sync Conflict', async () => {
    const u = await newUser();
    const id = await layoutId(u.sub, 'mobile');
    await change(u, 'layouts', id, { items: '[]' });
    const stale = await change(u, 'layouts', id, { items: '[]' }, 1);
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({
      outcome: 'sync_conflict',
      currentVersion: 2,
    });
  });

  it("refuses another User's Module and Layout rows", async () => {
    const owner = await newUser();
    const other = await newUser();
    for (const [table, id] of [
      ['modules', await moduleId(owner.sub, 'tasks')],
      ['layouts', await layoutId(owner.sub, 'web')],
    ] as const) {
      const res = await change(
        other,
        table,
        id,
        table === 'modules' ? { enabled: 0 } : { items: '[]' },
      );
      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({
        outcome: 'rejected',
        reason: 'not_your_row',
      });
    }
    expect(
      (await moduleRows(owner.sub)).find((r) => r.module === 'tasks'),
    ).toMatchObject({ enabled: true, version: 1 });
  });

  it('answers a Module row that does not exist as not found', async () => {
    const u = await newUser();
    const res = await change(u, 'modules', randomUUID(), { enabled: 0 });
    expect(await res.json()).toEqual({
      outcome: 'rejected',
      reason: 'not_found',
    });
  });

  const item = { module: 'tasks', span: 2, rows: 3, hidden: false };
  it.each([
    ['modules', { enabled: 'yes' }, 'invalid_enabled'],
    ['modules', { settings: '[1]' }, 'invalid_module_settings'],
    ['modules', { settings: 'not json' }, 'invalid_module_settings'],
    [
      'modules',
      { settings: json({ big: 'x'.repeat(5000) }) },
      'invalid_module_settings',
    ],
    ['modules', { module: 'weather' }, 'unknown_field'],
    ['layouts', { platform: 'web' }, 'unknown_field'],
    ['layouts', { items: json({}) }, 'invalid_layout'],
    ['layouts', { items: json([item, item]) }, 'invalid_layout'],
    [
      'layouts',
      { items: json([{ ...item, module: 'metals' }]) },
      'invalid_layout',
    ],
    ['layouts', { items: json([{ ...item, span: 0 }]) }, 'invalid_layout'],
    ['layouts', { items: json([{ ...item, span: 5 }]) }, 'invalid_layout'],
    ['layouts', { items: json([{ ...item, rows: 9 }]) }, 'invalid_layout'],
    ['layouts', { items: json([{ ...item, rows: 2.5 }]) }, 'invalid_layout'],
    ['layouts', { items: json([{ ...item, hidden: 1 }]) }, 'invalid_layout'],
    ['layouts', { items: json([{ ...item, extra: true }]) }, 'invalid_layout'],
  ])('rejects %s %j as %s', async (table, data, reason) => {
    const u = await newUser();
    const id =
      table === 'modules'
        ? await moduleId(u.sub, 'tasks')
        : await layoutId(u.sub, 'web');
    const res = await change(u, table, id, data);
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ outcome: 'rejected', reason });
  });
});

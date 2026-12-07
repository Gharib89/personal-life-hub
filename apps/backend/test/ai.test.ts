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

async function newUser() {
  const sub = randomUUID();
  const token = await s.token(sub);
  await s.call('POST', '/v1/account', {}, token);
  return { sub, token };
}

async function setAi(u: { sub: string; token: string }, value: unknown) {
  const { rows } = await s.pool.query(
    'select version from preferences where id = $1',
    [u.sub],
  );
  return s.call(
    'POST',
    '/v1/changes',
    {
      table: 'preferences',
      op: 'PATCH',
      id: u.sub,
      data: { ai_enabled: value },
      baseVersion: rows[0].version,
    },
    u.token,
  );
}

async function aiEnabled(sub: string): Promise<unknown> {
  const { rows } = await s.pool.query(
    'select ai_enabled from preferences where id = $1',
    [sub],
  );
  return rows[0].ai_enabled;
}

describe('the AI switch', () => {
  it('is off for a new User', async () => {
    const u = await newUser();
    expect(await aiEnabled(u.sub)).toBe(false);
  });

  it('turns on and off through the write API, as PowerSync uploads it (1 or 0) or as a boolean', async () => {
    const u = await newUser();
    expect(await (await setAi(u, 1)).json()).toMatchObject({
      outcome: 'applied',
    });
    expect(await aiEnabled(u.sub)).toBe(true);
    await setAi(u, 0);
    expect(await aiEnabled(u.sub)).toBe(false);
    await setAi(u, true);
    expect(await aiEnabled(u.sub)).toBe(true);
  });

  it.each([null, 2, 'yes', '1'])('rejects %j', async (value) => {
    const u = await newUser();
    const res = await setAi(u, value);
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      outcome: 'rejected',
      reason: 'invalid_ai_enabled',
    });
  });
});

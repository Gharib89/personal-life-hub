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

const capture = {
  sentence: 'dentist next Tuesday at 4 for an hour',
  timeContext: {
    now: '2026-12-03T07:00:00.000Z',
    timeZone: 'Africa/Cairo',
    firstDayOfWeek: 6,
  },
  containerNames: { calendars: ['Calendar'], taskLists: ['Tasks'] },
};
const proposal = {
  kind: 'event' as const,
  fields: { title: 'Dentist', start: '2026-12-08T16:00', durationMinutes: 60 },
  phrases: ['next Tuesday at 4', 'for an hour'],
  ambiguities: [],
};

async function interactions(u: { token: string }) {
  const res = await s.call('GET', '/v1/ai-interactions', undefined, u.token);
  expect(res.status).toBe(200);
  return ((await res.json()) as { interactions: Record<string, unknown>[] })
    .interactions;
}

async function aiOnUser() {
  const u = await newUser();
  await setAi(u, 1);
  return u;
}

describe('reaching AI through the port', () => {
  it('BR-22: with AI off no AI port operation is called and nothing is logged', async () => {
    const u = await newUser();
    s.ai.reset();
    s.ai.answer('interpretCapture', { outcome: 'ok', value: proposal });
    s.ai.answer('composeBriefing', {
      outcome: 'ok',
      value: { statements: [] },
    });

    expect(await s.assistant.interpretCapture(u.sub, capture)).toEqual({
      outcome: 'off',
    });
    expect(
      await s.assistant.composeBriefing(u.sub, {
        language: 'en',
        facts: [{ id: 'f1', text: 'Dentist at 16:00' }],
      }),
    ).toEqual({ outcome: 'off' });

    expect(s.ai.calls).toEqual([]);
    expect(await interactions(u)).toEqual([]);
  });

  it('with AI on, sends the request and logs it as an AI Interaction at the Clock time', async () => {
    const u = await aiOnUser();
    s.ai.reset();
    s.ai.answer('interpretCapture', { outcome: 'ok', value: proposal });
    s.clock.set(new Date('2026-12-03T08:30:00Z'));

    const result = await s.assistant.interpretCapture(u.sub, capture);

    expect(result).toMatchObject({ outcome: 'ok', value: proposal });
    expect(s.ai.calls).toEqual([
      { operation: 'interpretCapture', request: capture },
    ]);
    expect(await interactions(u)).toEqual([
      {
        id: (result as { interactionId: string }).interactionId,
        feature: 'capture',
        sent: capture,
        outcome: 'ok',
        received: proposal,
        itemIds: [],
        confirmed: null,
        confirmedAt: null,
        createdAt: '2026-12-03T08:30:00.000Z',
      },
    ]);
  });

  it('logs the Items a call referred to', async () => {
    const u = await aiOnUser();
    const item = randomUUID();
    const briefing = {
      language: 'en',
      facts: [{ id: 'f1', text: 'Dentist at 16:00' }],
    };
    const draft = {
      statements: [{ text: 'Dentist at four.', factIds: ['f1'] }],
    };
    s.ai.answer('composeBriefing', { outcome: 'ok', value: draft });

    await s.assistant.composeBriefing(u.sub, briefing, [item]);

    expect(await interactions(u)).toMatchObject([
      { feature: 'briefing', sent: briefing, received: draft, itemIds: [item] },
    ]);
  });

  it.each([
    { outcome: 'refused' as const, reason: 'the model declined' },
    { outcome: 'unavailable' as const, reason: 'timeout' },
  ])('logs a $outcome call too', async (answer) => {
    const u = await aiOnUser();
    s.ai.answer('interpretCapture', answer);

    const result = await s.assistant.interpretCapture(u.sub, capture);

    expect(result).toMatchObject(answer);
    expect(await interactions(u)).toMatchObject([
      {
        feature: 'capture',
        outcome: answer.outcome,
        received: { reason: answer.reason },
      },
    ]);
  });

  it('logs an adapter that throws as unavailable', async () => {
    const u = await aiOnUser();
    s.ai.answer('interpretCapture', new Error('socket hang up'));

    const result = await s.assistant.interpretCapture(u.sub, capture);

    expect(result).toMatchObject({ outcome: 'unavailable' });
    expect(await interactions(u)).toMatchObject([{ outcome: 'unavailable' }]);
  });
});

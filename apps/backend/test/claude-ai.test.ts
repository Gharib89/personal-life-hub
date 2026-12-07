import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClaudeAi } from '../src/ai/adapters/claude.ts';
import type { ClaudeMessages } from '../src/ai/adapters/claude.ts';

// The Claude adapter over a stand-in for the SDK's messages client: what it asks
// for and how it turns each kind of answer into ok, refused or unavailable.

const capture = {
  sentence: 'dentist next Tuesday at 4 for an hour',
  timeContext: {
    now: '2026-12-03T07:00:00.000Z',
    timeZone: 'Africa/Cairo',
    firstDayOfWeek: 6,
  },
  containerNames: { calendars: ['Calendar'], taskLists: ['Tasks'] },
};
const briefing = {
  language: 'en',
  facts: [{ id: 'f1', text: 'Dentist at 16:00' }],
};

function stub(answer: () => Promise<unknown>) {
  const sent: Record<string, unknown>[] = [];
  const messages: ClaudeMessages = {
    create: async (params: Record<string, unknown>) => {
      sent.push(params);
      return answer();
    },
  } as unknown as ClaudeMessages;
  return { sent, ai: createClaudeAi(messages) };
}

const reply = (json: unknown, stop_reason = 'end_turn') =>
  Promise.resolve({
    stop_reason,
    content: [{ type: 'text', text: JSON.stringify(json) }],
  });

describe('the Claude adapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('interprets a capture on Haiku 5.5 and answers ok with the proposal', async () => {
    const { sent, ai } = stub(() =>
      reply({
        kind: 'event',
        fields: [
          { name: 'title', value: 'Dentist' },
          { name: 'start', value: '2026-12-08T16:00' },
        ],
        phrases: ['next Tuesday at 4'],
        ambiguities: [],
      }),
    );

    expect(await ai.interpretCapture(capture)).toEqual({
      outcome: 'ok',
      value: {
        kind: 'event',
        fields: { title: 'Dentist', start: '2026-12-08T16:00' },
        phrases: ['next Tuesday at 4'],
        ambiguities: [],
      },
    });
    expect(sent[0]).toMatchObject({ model: 'claude-haiku-5-5' });
    expect(JSON.stringify(sent[0]?.messages)).toContain(capture.sentence);
  });

  it('composes a Briefing on Sonnet 5.5 and answers ok with the statements', async () => {
    const draft = {
      statements: [{ text: 'Dentist at four.', factIds: ['f1'] }],
    };
    const { sent, ai } = stub(() => reply(draft));

    expect(await ai.composeBriefing(briefing)).toEqual({
      outcome: 'ok',
      value: draft,
    });
    expect(sent[0]).toMatchObject({ model: 'claude-sonnet-5-5' });
    // A refusal stays refused, so the Briefing falls back to its template, never to another model.
    expect(sent[0]).not.toHaveProperty('fallbacks');
  });

  it('answers refused when the model refuses', async () => {
    const { ai } = stub(() =>
      Promise.resolve({ stop_reason: 'refusal', content: [] }),
    );
    expect(await ai.interpretCapture(capture)).toMatchObject({
      outcome: 'refused',
    });
  });

  it.each([
    [
      'an API error',
      () =>
        Promise.reject(
          new Anthropic.InternalServerError(
            529,
            undefined,
            'overloaded',
            new Headers(),
          ),
        ),
      false,
    ],
    [
      'a connection failure',
      () =>
        Promise.reject(new Anthropic.APIConnectionError({ message: 'down' })),
      false,
    ],
    [
      'any other failure of the client',
      () => Promise.reject(new TypeError('fetch failed')),
      true,
    ],
    [
      'a reply cut off at max_tokens',
      () => reply({ kind: 'event' }, 'max_tokens'),
      false,
    ],
    [
      'a reply that is not JSON',
      () =>
        Promise.resolve({
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: 'Sure! Here it is' }],
        }),
      false,
    ],
  ])(
    'answers unavailable on %s, logging only what may be a bug',
    async (_, answer, logged) => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { ai } = stub(answer);
      expect(await ai.composeBriefing(briefing)).toMatchObject({
        outcome: 'unavailable',
      });
      expect(log.mock.calls.length > 0).toBe(logged);
    },
  );
});

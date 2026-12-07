import Anthropic from '@anthropic-ai/sdk';
import type {
  AiOutcome,
  AiPort,
  BriefingDraft,
  CaptureProposal,
} from '../ai.ts';

/** The part of the SDK client the adapter calls; a test passes a stand-in. */
export type ClaudeMessages = Pick<Anthropic['messages'], 'create'>;

/** The SDK's messages client, reading the key the backend's secrets hold. */
export function claudeMessages(apiKey: string): ClaudeMessages {
  return new Anthropic({ apiKey, timeout: 30_000 }).messages;
}

const CAPTURE_MODEL = 'claude-haiku-5-5';
const BRIEFING_MODEL = 'claude-sonnet-5-5';

const CAPTURE_SYSTEM = `You turn one sentence a person typed into one proposed calendar Event, Task or Note.
Use the time context to resolve relative dates; give dates and times in the person's time zone as ISO local date-times.
Set each field you can fill as a name and a value. Leave out any field you are not sure of and name it among the ambiguities.
List every date or time phrase you read, as typed. If the sentence names several things, propose the first.
Keep the person's words in the language they typed.`;

const BRIEFING_SYSTEM = `You write a short summary of the person's day from the facts given, in the language asked for.
Every statement cites the ids of the facts it rests on. Say nothing the facts do not support. Never mention rates or prices.`;

const strings = { type: 'array', items: { type: 'string' } };

const CAPTURE_SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ['event', 'task', 'note'] },
    fields: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, value: { type: 'string' } },
        required: ['name', 'value'],
        additionalProperties: false,
      },
    },
    phrases: strings,
    ambiguities: strings,
  },
  required: ['kind', 'fields', 'phrases', 'ambiguities'],
  additionalProperties: false,
};

const BRIEFING_SCHEMA = {
  type: 'object',
  properties: {
    statements: {
      type: 'array',
      items: {
        type: 'object',
        properties: { text: { type: 'string' }, factIds: strings },
        required: ['text', 'factIds'],
        additionalProperties: false,
      },
    },
  },
  required: ['statements'],
  additionalProperties: false,
};

/**
 * The AI port on Claude: Haiku 5.5 for Capture, Sonnet 5.5 for the Daily Briefing,
 * each answering JSON to a schema. A refusal is `refused`, with no fallback model, so
 * the feature's own fallback stands in; any failure of the call, or a cut-off or
 * unreadable reply, is `unavailable`.
 */
export function createClaudeAi(messages: ClaudeMessages): AiPort {
  async function ask<T>(
    params: Parameters<ClaudeMessages['create']>[0] & { stream?: false },
  ): Promise<AiOutcome<T>> {
    let response;
    try {
      response = await messages.create(params);
    } catch (err) {
      // The port never throws: an API, connection or client failure is unavailable.
      // Anything but an API error may be a bug here, so its stack is logged.
      if (!(err instanceof Anthropic.APIError)) console.error('claude', err);
      return {
        outcome: 'unavailable',
        reason: err instanceof Error ? err.message : String(err),
      };
    }
    if (response.stop_reason === 'refusal')
      return { outcome: 'refused', reason: 'the model refused' };
    if (response.stop_reason !== 'end_turn')
      return {
        outcome: 'unavailable',
        reason: `the reply stopped at ${response.stop_reason}`,
      };
    const text = response.content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('');
    try {
      return { outcome: 'ok', value: JSON.parse(text) as T };
    } catch {
      return { outcome: 'unavailable', reason: 'the reply was not JSON' };
    }
  }

  return {
    async interpretCapture(request) {
      const answer = await ask<
        Omit<CaptureProposal, 'fields'> & {
          fields: { name: string; value: string }[];
        }
      >({
        model: CAPTURE_MODEL,
        max_tokens: 2048,
        system: CAPTURE_SYSTEM,
        output_config: {
          format: { type: 'json_schema', schema: CAPTURE_SCHEMA },
        },
        messages: [{ role: 'user', content: JSON.stringify(request) }],
      });
      if (answer.outcome !== 'ok') return answer;
      const { fields, ...rest } = answer.value;
      return {
        outcome: 'ok',
        value: {
          ...rest,
          fields: Object.fromEntries(fields.map((f) => [f.name, f.value])),
        },
      };
    },

    composeBriefing(request) {
      return ask<BriefingDraft>({
        model: BRIEFING_MODEL,
        max_tokens: 4096,
        system: BRIEFING_SYSTEM,
        output_config: {
          format: { type: 'json_schema', schema: BRIEFING_SCHEMA },
        },
        messages: [{ role: 'user', content: JSON.stringify(request) }],
      });
    },
  };
}

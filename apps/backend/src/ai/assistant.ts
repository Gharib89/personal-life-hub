import type pg from 'pg';
import type { Clock } from '../clock/clock.ts';
import type {
  AiOutcome,
  AiPort,
  BriefingDraft,
  BriefingRequest,
  CaptureProposal,
  CaptureRequest,
} from './ai.ts';
import { recordInteraction } from './interactions.ts';
import type { AiFeature } from './interactions.ts';

/** A call's answer and the AI Interaction that logged it; `off` when the User's AI is off. */
export type AssistantResult<T> =
  (AiOutcome<T> & { interactionId: string }) | { outcome: 'off' };

export type Assistant = {
  interpretCapture(
    userId: string,
    request: CaptureRequest,
    itemIds?: string[],
  ): Promise<AssistantResult<CaptureProposal>>;
  composeBriefing(
    userId: string,
    request: BriefingRequest,
    itemIds?: string[],
  ): Promise<AssistantResult<BriefingDraft>>;
};

/**
 * Every feature reaches the AI port through here. With the User's AI off no
 * operation is called and nothing is logged (BR-22); otherwise every call, refused
 * and unavailable ones included, is logged as an AI Interaction at the Clock's time.
 */
export function createAssistant(deps: {
  pool: pg.Pool;
  clock: Clock;
  ai: AiPort;
}): Assistant {
  const { pool, clock, ai } = deps;

  async function call<Req, T>(
    userId: string,
    feature: AiFeature,
    request: Req,
    itemIds: string[],
    operation: (request: Req) => Promise<AiOutcome<T>>,
  ): Promise<AssistantResult<T>> {
    const { rows } = await pool.query(
      'select ai_enabled from preferences where id = $1',
      [userId],
    );
    if (rows[0]?.ai_enabled !== true) return { outcome: 'off' };

    let answer: AiOutcome<T>;
    try {
      answer = await operation(request);
    } catch (err) {
      // An adapter should answer unavailable rather than throw; one that throws is logged as that.
      console.error('ai', feature, err);
      answer = {
        outcome: 'unavailable',
        reason: err instanceof Error ? err.message : String(err),
      };
    }
    const interactionId = await recordInteraction(pool, {
      userId,
      feature,
      sent: request,
      outcome: answer.outcome,
      received:
        answer.outcome === 'ok' ? answer.value : { reason: answer.reason },
      itemIds,
      at: clock.now(),
    });
    return { ...answer, interactionId };
  }

  return {
    interpretCapture: (userId, request, itemIds = []) =>
      call(userId, 'capture', request, itemIds, (sent) =>
        ai.interpretCapture(sent),
      ),
    composeBriefing: (userId, request, itemIds = []) =>
      call(userId, 'briefing', request, itemIds, (sent) =>
        ai.composeBriefing(sent),
      ),
  };
}

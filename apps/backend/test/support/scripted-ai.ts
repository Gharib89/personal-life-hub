import type { AiOperation, AiOutcome, AiPort } from '../../src/ai/ai.ts';

type Answer = AiOutcome<unknown> | Error;

const noAnswers = (): Record<AiOperation, Answer[]> => ({
  interpretCapture: [],
  composeBriefing: [],
});

/**
 * The AI port's test double: each operation answers what was scripted for it, in
 * order, and records every call. An Error answer is thrown, as a faulty adapter would.
 * With nothing scripted an operation answers unavailable.
 */
export class ScriptedAi implements AiPort {
  calls: { operation: AiOperation; request: unknown }[] = [];
  private answers = noAnswers();

  answer(operation: AiOperation, answer: Answer): void {
    this.answers[operation].push(answer);
  }

  /** Forgets the calls and any answer not yet given. */
  reset(): void {
    this.calls = [];
    this.answers = noAnswers();
  }

  interpretCapture: AiPort['interpretCapture'] = (request) =>
    this.next('interpretCapture', request);

  composeBriefing: AiPort['composeBriefing'] = (request) =>
    this.next('composeBriefing', request);

  private async next<T>(
    operation: AiOperation,
    request: unknown,
  ): Promise<AiOutcome<T>> {
    this.calls.push({ operation, request });
    const answer = this.answers[operation].shift() ?? {
      outcome: 'unavailable',
      reason: 'nothing scripted',
    };
    if (answer instanceof Error) throw answer;
    return answer as AiOutcome<T>;
  }
}

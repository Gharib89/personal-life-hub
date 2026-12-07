// The AI port: the backend reaches an AI service only through it, so the provider
// can change and tests run on a scripted fake. Every operation answers ok, refused
// or unavailable; a provider fault is `unavailable`, never a throw.

export type AiOutcome<T> =
  | { outcome: 'ok'; value: T }
  | { outcome: 'refused'; reason: string }
  | { outcome: 'unavailable'; reason: string };

/** What Capture sends: the sentence, the time context and the container names, nothing else. */
export type CaptureRequest = {
  sentence: string;
  timeContext: { now: string; timeZone: string; firstDayOfWeek: number };
  containerNames: { calendars: string[]; taskLists: string[] };
};

/** One proposed Item, the date phrases the model read, and what it found ambiguous. */
export type CaptureProposal = {
  kind: 'event' | 'task' | 'note';
  fields: Record<string, unknown>;
  phrases: string[];
  ambiguities: string[];
};

/** The Daily Briefing's facts, each with an id a statement cites. */
export type BriefingRequest = {
  language: string;
  facts: { id: string; text: string }[];
};

export type BriefingDraft = {
  statements: { text: string; factIds: string[] }[];
};

export interface AiPort {
  interpretCapture(
    request: CaptureRequest,
  ): Promise<AiOutcome<CaptureProposal>>;
  composeBriefing(request: BriefingRequest): Promise<AiOutcome<BriefingDraft>>;
}

export type AiOperation = keyof AiPort;

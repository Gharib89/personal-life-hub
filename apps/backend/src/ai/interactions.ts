import { randomUUID } from 'node:crypto';
import type pg from 'pg';

// The AI Interaction log: one row per request to the AI service. A User sees and
// deletes only their own; each lapses after 90 days by the Clock.

export type Feature = 'capture' | 'briefing';

export type Interaction = {
  id: string;
  feature: Feature;
  sent: unknown;
  outcome: 'ok' | 'refused' | 'unavailable';
  received: unknown;
  itemIds: string[];
  confirmed: boolean | null;
  confirmedAt: string | null;
  createdAt: string;
};

export async function recordInteraction(
  pool: pg.Pool,
  i: {
    userId: string;
    feature: Feature;
    sent: unknown;
    outcome: Interaction['outcome'];
    received: unknown;
    itemIds: string[];
    at: Date;
  },
): Promise<string> {
  const id = randomUUID();
  await pool.query(
    `insert into ai_interactions (id, user_id, feature, sent, outcome, received, item_ids, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      i.userId,
      i.feature,
      JSON.stringify(i.sent),
      i.outcome,
      JSON.stringify(i.received),
      i.itemIds,
      i.at,
    ],
  );
  return id;
}

/** The User's AI Interactions, newest first. */
export async function listInteractions(
  pool: pg.Pool,
  userId: string,
): Promise<Interaction[]> {
  const { rows } = await pool.query(
    `select id, feature, sent, outcome, received, item_ids, confirmed, confirmed_at, created_at
       from ai_interactions where user_id = $1 order by created_at desc, id`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id,
    feature: r.feature,
    sent: r.sent,
    outcome: r.outcome,
    received: r.received,
    itemIds: r.item_ids,
    confirmed: r.confirmed,
    confirmedAt: r.confirmed_at?.toISOString() ?? null,
    createdAt: r.created_at.toISOString(),
  }));
}

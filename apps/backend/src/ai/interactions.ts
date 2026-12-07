import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { isUuid } from '../validation.ts';

// The AI Interaction log: one row per request to the AI service. A User sees and
// deletes only their own; each lapses after 90 days by the Clock.

/** The hub feature that made an AI call (not an app slice). */
export type AiFeature = 'capture' | 'briefing';

export type Interaction = {
  id: string;
  feature: AiFeature;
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
    feature: AiFeature;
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

/** Deletes one of the User's AI Interactions; false when the User has no such one. */
export async function deleteInteraction(
  pool: pg.Pool,
  userId: string,
  id: string,
): Promise<boolean> {
  if (!isUuid(id)) return false;
  const { rowCount } = await pool.query(
    'delete from ai_interactions where id = $1 and user_id = $2',
    [id, userId],
  );
  return (rowCount ?? 0) > 0;
}

export async function deleteAllInteractions(
  pool: pg.Pool,
  userId: string,
): Promise<void> {
  await pool.query('delete from ai_interactions where user_id = $1', [userId]);
}

/**
 * Records whether the User confirmed what the call proposed, once, at the Clock's time.
 * `not_found` when the User has no such Interaction, `already` when it was settled before.
 */
export async function confirmInteraction(
  pool: pg.Pool,
  userId: string,
  id: string,
  confirmed: boolean,
  at: Date,
): Promise<'confirmed' | 'not_found' | 'already'> {
  if (!isUuid(id)) return 'not_found';
  const { rowCount } = await pool.query(
    `update ai_interactions set confirmed = $3, confirmed_at = $4
      where id = $1 and user_id = $2 and confirmed is null`,
    [id, userId, confirmed, at],
  );
  if ((rowCount ?? 0) > 0) return 'confirmed';
  const { rowCount: exists } = await pool.query(
    'select 1 from ai_interactions where id = $1 and user_id = $2',
    [id, userId],
  );
  return (exists ?? 0) > 0 ? 'already' : 'not_found';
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

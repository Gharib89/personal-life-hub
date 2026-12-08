import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import type pg from 'pg';
import { provisionAccount } from './account.ts';
import {
  addAttachment,
  attachmentUrl,
  MAX_IMAGE_BYTES,
} from './attachments.ts';
import {
  confirmInteraction,
  deleteAllInteractions,
  deleteInteraction,
  listInteractions,
} from './ai/interactions.ts';
import { applyChange } from './changes.ts';
import type { TokenVerifier } from './auth.ts';
import type { Clock } from './clock/clock.ts';
import type { FixedClock } from './clock/adapters/fixed-clock.ts';
import type { Jobs } from './jobs.ts';
import type { AttachmentStore } from './storage/store.ts';

export type AppDeps = {
  clock: Clock;
  pool: pg.Pool;
  verifier: TokenVerifier;
  jobs: Jobs;
  // Absent when the backend has no storage key: Attachment routes answer 503.
  attachments?: AttachmentStore;
  // Present only when the backend runs on a fixed Clock: turns on the /test routes.
  fixedClock?: FixedClock;
  // Origins allowed to call /v1 from a browser.
  corsOrigins: string[];
};

type Env = { Variables: { userId: string } };

export function createApp(deps: AppDeps) {
  const app = new Hono<Env>();

  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'internal' }, 500);
  });

  // The web app runs on another origin; the cors middleware answers preflights before auth.
  app.use('/v1/*', cors({ origin: deps.corsOrigins }));

  const v1 = new Hono<Env>();
  v1.use('*', async (c, next) => {
    const header = c.req.header('authorization') ?? '';
    const match = /^Bearer\s+(\S+)$/i.exec(header);
    if (!match?.[1]) return c.json({ error: 'unauthorized' }, 401);
    try {
      const { sub } = await deps.verifier(match[1]);
      c.set('userId', sub);
    } catch {
      return c.json({ error: 'unauthorized' }, 401);
    }
    await next();
  });

  v1.post('/account', async (c) => {
    const body: unknown = await c.req.json().catch(() => ({}));
    const { timeZone, language } =
      typeof body === 'object' && body !== null
        ? (body as { timeZone?: unknown; language?: unknown })
        : {};
    const userId = c.get('userId');
    const { created } = await provisionAccount(
      deps.pool,
      deps.clock,
      userId,
      timeZone,
      language,
    );
    return c.json({ userId, created }, created ? 201 : 200);
  });

  v1.post('/changes', async (c) => {
    const body: unknown = await c.req.json().catch(() => undefined);
    const result = await applyChange(
      deps.pool,
      deps.clock,
      c.get('userId'),
      body,
    );
    return c.json(result.body, result.status);
  });

  v1.get('/ai-interactions', async (c) =>
    c.json({
      interactions: await listInteractions(deps.pool, c.get('userId')),
    }),
  );

  v1.delete('/ai-interactions', async (c) => {
    await deleteAllInteractions(deps.pool, c.get('userId'));
    return c.body(null, 204);
  });

  v1.delete('/ai-interactions/:id', async (c) =>
    (await deleteInteraction(deps.pool, c.get('userId'), c.req.param('id')))
      ? c.body(null, 204)
      : c.json({ error: 'not_found' }, 404),
  );

  // Capture's Save confirms the Interaction that proposed the Item, and Cancel does not.
  v1.post('/ai-interactions/:id/confirmation', async (c) => {
    const body: unknown = await c.req.json().catch(() => undefined);
    const confirmed =
      typeof body === 'object' && body !== null
        ? (body as { confirmed?: unknown }).confirmed
        : undefined;
    if (typeof confirmed !== 'boolean')
      return c.json({ error: 'confirmed must be true or false' }, 400);
    const result = await confirmInteraction(
      deps.pool,
      c.get('userId'),
      c.req.param('id'),
      confirmed,
      deps.clock.now(),
    );
    if (result === 'not_found') return c.json({ error: 'not_found' }, 404);
    if (result === 'already')
      return c.json({ error: 'already_confirmed' }, 409);
    return c.body(null, 204);
  });

  // An image added to a Note (ADR 0018): the raw bytes, typed by Content-Type.
  v1.put(
    '/notes/:noteId/attachments/:id',
    bodyLimit({
      maxSize: MAX_IMAGE_BYTES,
      onError: (c) => c.json({ error: 'too_large' }, 413),
    }),
    async (c) => {
      const store = deps.attachments;
      if (!store) return c.json({ error: 'attachments_unavailable' }, 503);
      const contentType = (c.req.header('content-type') ?? '')
        .split(';')[0]!
        .trim()
        .toLowerCase();
      const result = await addAttachment(
        deps.pool,
        deps.clock,
        store,
        c.get('userId'),
        c.req.param('noteId'),
        c.req.param('id'),
        contentType,
        new Uint8Array(await c.req.arrayBuffer()),
      );
      return c.json(result.body, result.status);
    },
  );

  v1.get('/attachments/:id/url', async (c) => {
    const store = deps.attachments;
    if (!store) return c.json({ error: 'attachments_unavailable' }, 503);
    const url = await attachmentUrl(
      deps.pool,
      store,
      c.get('userId'),
      c.req.param('id'),
    );
    return url ? c.json({ url }) : c.json({ error: 'not_found' }, 404);
  });

  app.route('/v1', v1);

  // Test control: only when the backend runs on a fixed Clock (local, CI), never deployed.
  const fixed = deps.fixedClock;
  if (fixed) {
    // The instant under `field` of a JSON object body; null for any other body or a bad instant.
    const readInstant = (body: unknown, field: string): Date | null => {
      if (typeof body !== 'object' || body === null || Array.isArray(body))
        return null;
      const value = (body as Record<string, unknown>)[field];
      if (typeof value !== 'string' || value === '') return null;
      const at = new Date(value);
      return Number.isNaN(at.getTime()) ? null : at;
    };
    app.post('/test/clock', async (c) => {
      const at = readInstant(await c.req.json().catch(() => undefined), 'at');
      if (!at) return c.json({ error: 'at must be an ISO instant' }, 400);
      fixed.set(at);
      return c.json({ now: fixed.now().toISOString() });
    });
    app.post('/test/clock/advance', async (c) => {
      const to = readInstant(await c.req.json().catch(() => undefined), 'to');
      if (!to) return c.json({ error: 'to must be an ISO instant' }, 400);
      if (to.getTime() < fixed.now().getTime())
        return c.json({ error: 'the Clock only advances' }, 400);
      fixed.advanceTo(to);
      const ran = await deps.jobs.runDue();
      return c.json({ now: fixed.now().toISOString(), ran });
    });
  }
  return app;
}

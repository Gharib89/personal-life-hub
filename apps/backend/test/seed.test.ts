import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { provisionAccount } from '../src/account.ts';
import { FixedClock } from '../src/clock/adapters/fixed-clock.ts';
import {
  ensurePersonaSignIn,
  PERSONA,
  RESET_CONFIRMATION,
  resetSeed,
  SEED_IMAGE_ID,
  seed,
  seedDay,
  uploadSeedImage,
} from '../src/seed.ts';
import { createTestDatabase } from './support/db.ts';
import type { TestDatabase } from './support/db.ts';
import { MemoryStore } from './support/memory-store.ts';

const START = '2026-12-03T07:00:00.000Z';

let db: TestDatabase;
let pool: pg.Pool;
const clock = new FixedClock(new Date(START));

beforeAll(async () => {
  db = await createTestDatabase();
  pool = new pg.Pool({ connectionString: db.url });
});
afterAll(async () => {
  await pool.end();
  await db.drop();
});
afterEach(async () => {
  clock.set(new Date(START));
  await pool.query('delete from ai_interactions');
  await pool.query('delete from applied_changes');
  await pool.query('delete from attachments');
  await pool.query('delete from notes');
  await pool.query('delete from folders');
  await pool.query('delete from layouts');
  await pool.query('delete from modules');
  await pool.query('delete from subtasks');
  await pool.query('delete from tasks');
  await pool.query('delete from task_lists');
  await pool.query('delete from calendars');
  await pool.query('delete from preferences');
  await pool.query('delete from saved_locations');
  await pool.query('delete from users');
  await pool.query('delete from rate_snapshots');
});

async function rows(sql: string, params: unknown[] = []) {
  return (await pool.query(sql, params)).rows;
}

async function personaSnapshot() {
  const id = PERSONA.id;
  return {
    users: await rows('select * from users where id = $1', [id]),
    preferences: await rows('select * from preferences where id = $1', [id]),
    calendars: await rows('select * from calendars where user_id = $1', [id]),
    taskLists: await rows('select * from task_lists where user_id = $1', [id]),
    savedLocations: await rows(
      'select * from saved_locations where user_id = $1 order by name',
      [id],
    ),
    tasks: await rows('select * from tasks where user_id = $1', [id]),
    subtasks: await rows('select * from subtasks where user_id = $1', [id]),
    folders: await rows('select * from folders where user_id = $1', [id]),
    notes: await rows('select * from notes where user_id = $1', [id]),
    attachments: await rows('select * from attachments where user_id = $1', [
      id,
    ]),
  };
}

describe('seed', () => {
  it('creates the Cairo persona with its Preferences, one Local Calendar and one Local Task List', async () => {
    await seed(pool, clock);

    const s = await personaSnapshot();
    expect(s.users).toHaveLength(1);
    expect(s.users[0].created_at.toISOString()).toBe(START);
    expect(s.preferences).toHaveLength(1);
    expect(s.preferences[0]).toMatchObject({
      display_name: PERSONA.displayName,
      time_zone: 'Africa/Cairo',
      first_day_of_week: 6,
      temperature_unit: 'celsius',
      base_currency: 'EGP',
      ai_enabled: true,
      language: 'en',
      hijri_display: true,
      hijri_adjustment: 0,
      version: 1,
    });
    expect(s.preferences[0].updated_at.toISOString()).toBe(START);
    expect(s.calendars).toHaveLength(1);
    expect(s.taskLists.map((l) => l.name).sort()).toEqual([
      'Home',
      'Tasks',
      'Work',
    ]);
  });

  it("backfills 30 days of rate snapshots ending on the Clock's day, each stale 26 hours after its retrieval, and keeps any already stored", async () => {
    await pool.query(
      `insert into rate_snapshots (id, day, base, rates, retrieved_at, stale_after)
       values ($1, '2026-12-03', 'USD', '{"USD": 1, "EGP": 50}', $2, $2)`,
      [randomUUID(), START],
    );
    await seed(pool, clock);

    const snaps = await rows(
      `select to_char(day, 'YYYY-MM-DD') as day, base, rates, retrieved_at, stale_after
         from rate_snapshots order by day`,
    );
    expect(snaps).toHaveLength(30);
    expect(snaps[0].day).toBe('2026-11-04');
    expect(snaps.at(-1)).toMatchObject({
      day: '2026-12-03',
      rates: { USD: 1, EGP: 50 },
    });
    const first = snaps[0];
    expect(first.base).toBe('USD');
    expect(first.retrieved_at.toISOString()).toBe('2026-11-04T07:00:00.000Z');
    expect(first.stale_after.toISOString()).toBe('2026-11-05T09:00:00.000Z');
    for (const code of ['USD', 'EGP', 'EUR', 'GBP', 'SAR'])
      expect(first.rates[code]).toBeGreaterThan(0);
    // History moves day to day.
    expect(snaps[1].rates.EGP).not.toBe(first.rates.EGP);
  });

  it("follows USD, EUR, GBP and SAR on the persona's Rates Watchlist", async () => {
    await seed(pool, clock);
    const [rates] = await rows(
      "select settings from modules where user_id = $1 and module = 'rates'",
      [PERSONA.id],
    );
    expect(rates.settings).toEqual({ watchlist: ['USD', 'EUR', 'GBP', 'SAR'] });
  });

  it('adds Task Lists Home and Work with 8 Tasks: 2 overdue, 3 due today, 1 Recurring, 1 with Subtasks', async () => {
    // 23:30 UTC is already the next day in Cairo.
    clock.set(new Date('2026-12-03T23:30:00Z'));
    await seed(pool, clock);
    const today = '2026-12-04';
    const tasks = await rows(
      `select t.id, l.name as list, to_char(t.due_date, 'YYYY-MM-DD') as due, t.recurrence,
              t.completed_at
       from tasks t join task_lists l on l.id = t.task_list_id
       where t.user_id = $1`,
      [PERSONA.id],
    );
    expect(tasks).toHaveLength(8);
    expect(new Set(tasks.map((t) => t.list))).toEqual(
      new Set(['Home', 'Work']),
    );
    expect(tasks.filter((t) => t.due !== null && t.due < today)).toHaveLength(
      2,
    );
    expect(tasks.filter((t) => t.due === today)).toHaveLength(3);
    expect(tasks.filter((t) => t.recurrence !== null)).toHaveLength(1);
    expect(tasks.every((t) => t.completed_at === null)).toBe(true);
    const withSubtasks = await rows(
      'select distinct task_id from subtasks where user_id = $1',
      [PERSONA.id],
    );
    expect(withSubtasks).toHaveLength(1);
    const [prefs] = await rows(
      'select l.name from preferences p join task_lists l on l.id = p.default_task_list_id where p.id = $1',
      [PERSONA.id],
    );
    expect(prefs.name).toBe('Home');
  });

  it('adds 5 Notes in 2 Folders with Tags, a checklist, a pinned Note and an image Attachment', async () => {
    await seed(pool, clock);
    const s = await personaSnapshot();

    expect(s.folders.map((f) => f.name).sort()).toEqual(['Personal', 'Work']);
    expect(s.notes).toHaveLength(5);
    const folderIds = new Set(s.folders.map((f) => f.id));
    // Every Note sits in one of the two Folders, and each Folder holds some.
    expect(new Set(s.notes.map((n) => n.folder_id))).toEqual(folderIds);
    // Tags group Notes across Folders: one Tag is on Notes in both.
    const foldersByTag = new Map<string, Set<string | null>>();
    for (const n of s.notes)
      for (const tag of n.tags as string[])
        foldersByTag.set(
          tag,
          (foldersByTag.get(tag) ?? new Set()).add(n.folder_id),
        );
    expect(
      [...foldersByTag.values()].some((f) =>
        [...folderIds].every((id) => f.has(id)),
      ),
    ).toBe(true);
    expect(s.notes.some((n) => /^- \[ \] /m.test(n.body))).toBe(true);
    expect(s.notes.some((n) => /^- \[x\] /m.test(n.body))).toBe(true);
    expect(s.notes.filter((n) => n.pinned)).toHaveLength(1);

    expect(s.attachments).toHaveLength(1);
    const [image] = s.attachments;
    expect(image).toMatchObject({
      id: SEED_IMAGE_ID,
      content_type: 'image/png',
    });
    const holder = s.notes.find((n) => n.id === image.note_id);
    // It shows inline: its Note's body places it.
    expect(holder.body).toContain(`(attachment:${SEED_IMAGE_ID})`);
  });

  it("uploads the seeded Attachment's image to the persona's private folder", async () => {
    const store = new MemoryStore();
    await seed(pool, clock);
    await uploadSeedImage(store);
    await uploadSeedImage(store);

    expect([...store.objects.keys()]).toEqual([
      `${PERSONA.id}/${SEED_IMAGE_ID}`,
    ]);
    const stored = store.objects.get(`${PERSONA.id}/${SEED_IMAGE_ID}`)!;
    expect(stored.contentType).toBe('image/png');
    const [image] = await rows(
      'select byte_size from attachments where id = $1',
      [SEED_IMAGE_ID],
    );
    expect(stored.bytes.length).toBe(image.byte_size);
    // A PNG's signature.
    expect([...stored.bytes.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it('adds Home in Nasr City and Work in Sheikh Zayed, with Home as the Default Location', async () => {
    await seed(pool, clock);

    const s = await personaSnapshot();
    expect(
      s.savedLocations.map(({ name, place, country_code, time_zone }) => ({
        name,
        place,
        country_code,
        time_zone,
      })),
    ).toEqual([
      {
        name: 'Home',
        place: 'Nasr City',
        country_code: 'EG',
        time_zone: 'Africa/Cairo',
      },
      {
        name: 'Work',
        place: 'Sheikh Zayed',
        country_code: 'EG',
        time_zone: 'Africa/Cairo',
      },
    ]);
    const home = s.savedLocations.find((l) => l.name === 'Home');
    expect(s.preferences[0].default_location_id).toBe(home.id);
  });

  it('changes nothing when run again, even on a later Clock', async () => {
    await seed(pool, clock);
    const first = await personaSnapshot();
    clock.set(new Date('2026-12-05T07:00:00Z'));
    await seed(pool, clock);
    expect(await personaSnapshot()).toEqual(first);
  });
});

describe('seedDay', () => {
  it('takes today from the Clock in Cairo, not in UTC', () => {
    const day = seedDay(new FixedClock(new Date('2026-12-03T23:30:00Z')));
    expect(day.today).toBe('2026-12-04');
    expect(day.at(0, 9).toISOString()).toBe('2026-12-04T07:00:00.000Z');
    expect(day.at(-1, 23, 15).toISOString()).toBe('2026-12-03T21:15:00.000Z');
  });

  it('follows Cairo summer time', () => {
    const day = seedDay(new FixedClock(new Date('2026-07-01T00:30:00Z')));
    expect(day.today).toBe('2026-07-01');
    expect(day.at(0, 9).toISOString()).toBe('2026-07-01T06:00:00.000Z');
    // Across the end of summer time on 2026-10-29, 09:00 is two hours ahead of UTC again.
    expect(day.at(150, 9).toISOString()).toBe('2026-11-28T07:00:00.000Z');
  });

  it('gives the same dates for the same frozen Clock every run', () => {
    const a = seedDay(new FixedClock(new Date(START)));
    const b = seedDay(new FixedClock(new Date(START)));
    expect([a.today, a.at(3, 18, 30)]).toEqual([b.today, b.at(3, 18, 30)]);
  });
});

describe('resetSeed', () => {
  it('refuses without the confirmation and changes nothing', async () => {
    await seed(pool, clock);
    const before = await personaSnapshot();
    for (const confirm of [undefined, '', 'yes', ` ${RESET_CONFIRMATION}`])
      await expect(resetSeed(pool, clock, confirm)).rejects.toThrow(
        RESET_CONFIRMATION,
      );
    expect(await personaSnapshot()).toEqual(before);
  });

  it("deletes only the persona's rows, then reseeds it", async () => {
    await seed(pool, clock);
    // A row the demo added to the persona, and a real User the reset must not touch.
    await pool.query(
      `insert into calendars (id, user_id, name, source, version, created_at)
       values ($1, $2, 'Added in the demo', 'local', 1, $3)`,
      [randomUUID(), PERSONA.id, START],
    );
    await pool.query(
      `insert into saved_locations (id, user_id, name, place, latitude, longitude, time_zone, created_at, updated_at)
       values ($1, $2, 'Added in the demo', 'Giza', 30, 31.2, 'Africa/Cairo', $3, $3)`,
      [randomUUID(), PERSONA.id, START],
    );
    const other = randomUUID();
    await provisionAccount(pool, clock, other, 'UTC', 'en');
    const otherBefore = await rows(
      'select id from calendars where user_id = $1',
      [other],
    );
    // An AI Interaction each, logged during the demo.
    for (const user of [PERSONA.id, other])
      await pool.query(
        `insert into ai_interactions (id, user_id, feature, sent, outcome, received, created_at)
         values ($1, $2, 'capture', '{}', 'ok', '{}', $3)`,
        [randomUUID(), user, START],
      );
    // And a change id each, applied by the write API during the demo.
    for (const user of [PERSONA.id, other])
      await pool.query(
        "insert into applied_changes (user_id, change_id, version) values ($1, 'db-1:1', 2)",
        [user],
      );

    clock.set(new Date('2026-12-04T07:00:00Z'));
    await resetSeed(pool, clock, RESET_CONFIRMATION);

    const s = await personaSnapshot();
    expect(s.calendars).toHaveLength(1);
    expect(s.calendars[0].name).not.toBe('Added in the demo');
    expect(s.notes).toHaveLength(5);
    expect(s.attachments).toHaveLength(1);
    expect(s.savedLocations.map((l) => l.name)).toEqual(['Home', 'Work']);
    expect(s.users[0].created_at.toISOString()).toBe(
      '2026-12-04T07:00:00.000Z',
    );
    expect(
      await rows('select id from calendars where user_id = $1', [other]),
    ).toEqual(otherBefore);
    expect(
      await rows('select id from preferences where id = $1', [other]),
    ).toHaveLength(1);
    expect(
      await rows('select user_id from ai_interactions order by user_id'),
    ).toEqual([{ user_id: other }]);
    expect(await rows('select user_id from applied_changes')).toEqual([
      { user_id: other },
    ]);
  });

  it("signs the persona's devices out where the database holds Supabase Auth sessions", async () => {
    await seed(pool, clock);
    const other = randomUUID();
    await pool.query('create schema auth');
    await pool.query(
      'create table auth.sessions (id uuid primary key, user_id uuid not null)',
    );
    await pool.query(
      'insert into auth.sessions (id, user_id) values ($1, $2), ($3, $4)',
      [randomUUID(), PERSONA.id, randomUUID(), other],
    );
    try {
      await resetSeed(pool, clock, RESET_CONFIRMATION);
      expect(await rows('select user_id from auth.sessions')).toEqual([
        { user_id: other },
      ]);
    } finally {
      await pool.query('drop schema auth cascade');
    }
  });
});

describe('ensurePersonaSignIn', () => {
  const opts = {
    supabaseUrl: 'http://auth.test',
    secretKey: 'secret',
    password: 'pw',
  };

  it('creates the sign-in with the persona id through the Auth admin API', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher = async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response('{}', { status: 200 });
    };
    expect(await ensurePersonaSignIn(opts, fetcher)).toBe('created');
    const [call] = calls;
    expect(call?.url).toBe('http://auth.test/auth/v1/admin/users');
    expect(JSON.parse(String(call?.init.body))).toEqual({
      id: PERSONA.id,
      email: PERSONA.email,
      password: 'pw',
      email_confirm: true,
    });
  });

  // The admin API answers a taken email with 422, then the lookup by the persona's id.
  const taken =
    (lookupStatus: number, email: string = PERSONA.email) =>
    async (url: string) =>
      url.endsWith(`/admin/users/${PERSONA.id}`)
        ? new Response(JSON.stringify({ email }), { status: lookupStatus })
        : new Response('{"error_code":"email_exists"}', { status: 422 });

  it("accepts a sign-in that already exists with the persona's id", async () => {
    expect(await ensurePersonaSignIn(opts, taken(200))).toBe('exists');
  });

  it('fails when the email belongs to another Auth user', async () => {
    await expect(ensurePersonaSignIn(opts, taken(404))).rejects.toThrow(
      'another Supabase Auth user',
    );
  });

  it("fails when the persona's id holds another email", async () => {
    await expect(
      ensurePersonaSignIn(opts, taken(200, 'someone@example.com')),
    ).rejects.toThrow('another Supabase Auth user');
  });

  it('reports a failed lookup as it is, not as another user', async () => {
    await expect(ensurePersonaSignIn(opts, taken(500))).rejects.toThrow(
      `looking up the sign-in of ${PERSONA.email} failed: 500`,
    );
  });

  it('fails on any other answer', async () => {
    const fetcher = async () => new Response('nope', { status: 401 });
    await expect(ensurePersonaSignIn(opts, fetcher)).rejects.toThrow('401');
  });
});

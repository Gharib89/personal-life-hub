import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { provisionUser } from './account.ts';
import { objectPath } from './attachments.ts';
import type { Clock } from './clock/clock.ts';
import { withTransaction } from './db.ts';
import { markSyncWindow, storeSnapshot } from './rates/snapshots.ts';
import type { AttachmentStore } from './storage/store.ts';

// The demo seed (spec #33, Deployment and seed data): one Cairo persona whose dates
// follow the Clock's today, so the seeded day is always today. Each feature ticket
// adds its own rows to seedRows, dated through seedDay, and its tables to resetSeed.

export const PERSONA = {
  id: 'c41a0000-0000-4000-8000-000000000001',
  email: 'cairo.persona@example.com',
  displayName: 'Nour',
  timeZone: 'Africa/Cairo',
} as const;

// Every User the reset may delete: the persona, and the test accounts phase 3 adds.
const SEEDED_USER_IDS: readonly string[] = [PERSONA.id];

export const RESET_CONFIRMATION = 'reset-demo-seed';

// The seeded image Attachment keeps one id across resets, so its Storage object is replaced in
// place rather than left behind.
export const SEED_IMAGE_ID = 'c41a0000-0000-4000-8000-0000000000a1';
const SEED_IMAGE = new URL('./seed-assets/whiteboard.png', import.meta.url);

/** The persona's today on the Clock, and instants on days relative to it, in Cairo time. */
export function seedDay(clock: Clock): {
  today: string;
  at: (dayOffset: number, hour: number, minute?: number) => Date;
} {
  const { year, month, day } = cairoWallClock(clock.now().getTime());
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    today: `${year}-${pad(month)}-${pad(day)}`,
    at(dayOffset, hour, minute = 0) {
      const wall = Date.UTC(year, month - 1, day + dayOffset, hour, minute);
      // Twice, so a wall time on a summer-time change day takes that day's offset.
      let instant = wall - cairoOffset(wall);
      instant = wall - cairoOffset(instant);
      return new Date(instant);
    },
  };
}

/** Seeds the persona. Idempotent: a persona already seeded is left as it is. */
export async function seed(pool: pg.Pool, clock: Clock): Promise<void> {
  await withTransaction(pool, (client) => seedRows(client, clock));
}

/**
 * Deletes every row owned by the seeded Users, by user id and never by truncating, signs
 * their devices out, and seeds again, in one transaction. Refuses unless `confirm` is
 * exactly RESET_CONFIRMATION.
 */
export async function resetSeed(
  pool: pg.Pool,
  clock: Clock,
  confirm: string | undefined,
): Promise<void> {
  if (confirm !== RESET_CONFIRMATION)
    throw new Error(
      `the seed reset deletes the demo data: confirm with "${RESET_CONFIRMATION}"`,
    );
  const ids = [...SEEDED_USER_IDS];
  await withTransaction(pool, async (client) => {
    // Children first, so no foreign key blocks a delete.
    await client.query('delete from ai_interactions where user_id = any($1)', [
      ids,
    ]);
    await client.query('delete from applied_changes where user_id = any($1)', [
      ids,
    ]);
    await client.query('delete from attachments where user_id = any($1)', [
      ids,
    ]);
    await client.query('delete from notes where user_id = any($1)', [ids]);
    await client.query('delete from folders where user_id = any($1)', [ids]);
    await client.query('delete from layouts where user_id = any($1)', [ids]);
    await client.query('delete from modules where user_id = any($1)', [ids]);
    await client.query('delete from subtasks where user_id = any($1)', [ids]);
    await client.query('delete from tasks where user_id = any($1)', [ids]);
    await client.query('delete from task_lists where user_id = any($1)', [ids]);
    await client.query('delete from calendars where user_id = any($1)', [ids]);
    await client.query('delete from preferences where id = any($1)', [ids]);
    await client.query('delete from saved_locations where user_id = any($1)', [
      ids,
    ]);
    await client.query('delete from users where id = any($1)', [ids]);
    // Supabase Auth keeps its sessions here; deleting them makes each device's next
    // token refresh fail, which signs it out and clears its local rows before they
    // can upload. A database without Supabase Auth (the tests') has no such table.
    const { rows } = await client.query(
      "select to_regclass('auth.sessions') is not null as present",
    );
    if (rows[0].present)
      await client.query('delete from auth.sessions where user_id = any($1)', [
        ids,
      ]);
    await seedRows(client, clock);
  });
}

// The persona's Saved Locations; Home is the Default Location. Nasr City is not in the place search's
// index, so its coordinates are its district centre's.
const SAVED_LOCATIONS = [
  {
    id: 'c41a0000-0000-4000-8000-000000000101',
    name: 'Home',
    place: 'Nasr City',
    latitude: 30.0561,
    longitude: 31.3301,
  },
  {
    id: 'c41a0000-0000-4000-8000-000000000102',
    name: 'Work',
    place: 'Sheikh Zayed',
    latitude: 30.02,
    longitude: 31.0,
  },
] as const;

async function seedRows(client: pg.PoolClient, clock: Clock): Promise<void> {
  const { created } = await provisionUser(client, clock.now(), PERSONA.id, {
    displayName: PERSONA.displayName,
    timeZone: PERSONA.timeZone,
    firstDayOfWeek: 6, // Saturday
    temperatureUnit: 'celsius',
    baseCurrency: 'EGP',
    aiEnabled: true, // A seeded demo account starts with AI on.
    language: 'en',
    hijriDisplay: true,
  });
  if (created) {
    await seedTasks(client, clock);
    await seedNotes(client, clock);
    await seedLocations(client, clock);
    await client.query(
      "update modules set settings = $2 where user_id = $1 and module = 'rates'",
      [PERSONA.id, { watchlist: ['USD', 'EUR', 'GBP', 'SAR'] }],
    );
  }
  await seedRates(client, clock);
}

// Rough USD rates for the backfill's first day; each later day moves a little, so the history
// is not flat. Demo data only: the daily fetch stores the real table from its first run on.
const SEED_RATES: Record<string, number> = {
  USD: 1,
  EGP: 49.6,
  EUR: 0.92,
  GBP: 0.79,
  SAR: 3.75,
  AED: 3.6725,
  KWD: 0.307,
  QAR: 3.64,
  JPY: 151.2,
  CHF: 0.88,
  CAD: 1.37,
  AUD: 1.52,
  CNY: 7.2,
  INR: 84.2,
  TRY: 34.5,
};

// Rate snapshots for the 30 days ending on the Clock's day, each retrieved at the Clock's time
// of day. Snapshots belong to no User, so every seed run tops them up and never replaces one
// the daily fetch has stored.
async function seedRates(client: pg.PoolClient, clock: Clock): Promise<void> {
  const now = clock.now().getTime();
  for (let offset = 29; offset >= 0; offset--) {
    const rates = Object.fromEntries(
      Object.entries(SEED_RATES).map(([code, rate], i) => [
        code,
        code === 'USD'
          ? 1
          : Number(
              (rate * (1 + 0.004 * Math.sin(offset * 1.3 + i))).toPrecision(6),
            ),
      ]),
    );
    await storeSnapshot(
      client,
      { base: 'USD', rates },
      new Date(now - offset * 24 * 60 * 60 * 1000),
      { replace: false },
    );
  }
  await markSyncWindow(client, clock.now());
}

// Folders Personal and Work holding 5 Notes: Tags across both Folders, a checklist, one pinned Note
// and an image Attachment shown inline (#43). The image's bytes go to Storage separately, through
// uploadSeedImage.
async function seedNotes(client: pg.PoolClient, clock: Clock): Promise<void> {
  const now = clock.now();
  const folders = { Personal: randomUUID(), Work: randomUUID() };
  for (const [position, [name, id]] of Object.entries(folders).entries())
    await client.query(
      `insert into folders (id, user_id, name, position, version, created_at, updated_at)
       values ($1, $2, $3, $4, 1, $5, $5)`,
      [id, PERSONA.id, name, position + 1, now],
    );

  const whiteboard = randomUUID();
  const notes: {
    id: string;
    folder: keyof typeof folders;
    title: string;
    tags: string[];
    pinned: boolean;
    body: string;
  }[] = [
    {
      id: randomUUID(),
      folder: 'Personal',
      title: 'Weekly groceries',
      tags: ['errands', 'to-do'],
      pinned: true,
      body: '- [ ] Rice\n- [x] Lentils\n- [ ] Tomatoes\n- [ ] Bread',
    },
    {
      id: randomUUID(),
      folder: 'Personal',
      title: 'Koshari for Friday',
      tags: ['cooking', 'family'],
      pinned: false,
      body: '# Koshari\n\nServes **six**.\n\n- Rice and lentils\n- Macaroni\n- *Spicy* tomato sauce\n- Crispy onions',
    },
    {
      id: whiteboard,
      folder: 'Work',
      title: 'Sprint planning whiteboard',
      tags: ['meetings', 'to-do'],
      pinned: false,
      body: `The board after Sunday's planning.\n\n![Whiteboard](attachment:${SEED_IMAGE_ID})\n\n## Follow-ups\n\n- [ ] Share the photo with the team\n- [ ] Move the blocked cards`,
    },
    {
      id: randomUUID(),
      folder: 'Work',
      title: 'Quarterly report outline',
      tags: ['ideas', 'reports'],
      pinned: false,
      body: '## Outline\n\n- Highlights\n- Numbers\n- Next quarter',
    },
    {
      id: randomUUID(),
      folder: 'Personal',
      title: 'Gift ideas',
      tags: ['family', 'ideas'],
      pinned: false,
      body: '- A cookbook for Mama\n- Headphones for Omar',
    },
  ];
  for (const { id, folder, title, tags, pinned, body } of notes)
    await client.query(
      `insert into notes (id, user_id, folder_id, title, body, tags, pinned, version, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, 1, $8, $8)`,
      [
        id,
        PERSONA.id,
        folders[folder],
        title,
        body,
        JSON.stringify(tags),
        pinned,
        now,
      ],
    );

  const image = await readFile(SEED_IMAGE);
  await client.query(
    `insert into attachments (id, user_id, note_id, content_type, byte_size, version, created_at, updated_at)
     values ($1, $2, $3, 'image/png', $4, 1, $5, $5)`,
    [SEED_IMAGE_ID, PERSONA.id, whiteboard, image.length, now],
  );
}

/** Puts the seeded Attachment's image in the persona's private folder. Safe to run again. */
export async function uploadSeedImage(store: AttachmentStore): Promise<void> {
  await store.put(
    objectPath(PERSONA.id, SEED_IMAGE_ID),
    new Uint8Array(await readFile(SEED_IMAGE)),
    'image/png',
  );
}

async function seedLocations(client: pg.PoolClient, clock: Clock) {
  const now = clock.now();
  for (const l of SAVED_LOCATIONS)
    await client.query(
      `insert into saved_locations (id, user_id, name, place, country, country_code, latitude, longitude,
                                    time_zone, version, created_at, updated_at)
       values ($1, $2, $3, $4, 'Egypt', 'EG', $5, $6, $7, 1, $8, $8)`,
      [
        l.id,
        PERSONA.id,
        l.name,
        l.place,
        l.latitude,
        l.longitude,
        PERSONA.timeZone,
        now,
      ],
    );
  await client.query(
    'update preferences set default_location_id = $1 where id = $2',
    [SAVED_LOCATIONS[0].id, PERSONA.id],
  );
}

// Task Lists Home and Work with 8 Tasks: 2 overdue, 3 due today, 1 Recurring and 1 with Subtasks (#42).
// Home becomes the Default Task List.
async function seedTasks(client: pg.PoolClient, clock: Clock): Promise<void> {
  const now = clock.now();
  const { today } = seedDay(clock);
  const day = (offset: number) => {
    const [y, m, d] = today.split('-').map(Number) as [number, number, number];
    return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
  };
  const lists = { Home: randomUUID(), Work: randomUUID() };
  for (const [position, [name, id]] of Object.entries(lists).entries())
    await client.query(
      `insert into task_lists (id, user_id, name, source, position, version, created_at, updated_at)
       values ($1, $2, $3, 'local', $4, 1, $5, $5)`,
      [id, PERSONA.id, name, position + 1, now],
    );
  await client.query(
    'update preferences set default_task_list_id = $1 where id = $2',
    [lists.Home, PERSONA.id],
  );

  const weekly = { freq: 'weekly', interval: 1, end: { type: 'never' } };
  const tasks: [
    keyof typeof lists,
    string,
    number | null,
    string | null,
    string,
    object | null,
  ][] = [
    ['Home', 'Pay the electricity bill', -2, null, 'high', null],
    ['Home', 'Water the plants', 0, '08:00', 'normal', weekly],
    ['Home', 'Buy groceries', 0, null, 'normal', null],
    ['Home', 'Call grandmother', 2, '19:00', 'normal', null],
    ['Work', 'Send the quarterly report', -1, null, 'high', null],
    ['Work', 'Review pull requests', 0, '11:00', 'normal', null],
    ['Work', 'Plan the team offsite', 5, null, 'low', null],
    ['Work', 'Read the design brief', null, null, 'low', null],
  ];
  const ids: Record<string, string> = {};
  for (const [list, title, offset, time, priority, rule] of tasks) {
    ids[title] = randomUUID();
    await client.query(
      `insert into tasks (id, user_id, task_list_id, title, due_date, due_time, priority, recurrence,
                          version, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9, $9)`,
      [
        ids[title],
        PERSONA.id,
        lists[list],
        title,
        offset === null ? null : day(offset),
        time,
        priority,
        rule && JSON.stringify(rule),
        now,
      ],
    );
  }
  for (const [position, title] of ['Milk', 'Bread', 'Eggs'].entries())
    await client.query(
      `insert into subtasks (id, user_id, task_id, title, position, completed, version, created_at, updated_at)
       values ($1, $2, $3, $4, $5, false, 1, $6, $6)`,
      [randomUUID(), PERSONA.id, ids['Buy groceries'], title, position, now],
    );
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Makes sure a seeded User can sign in: creates its Supabase Auth user with the given id
 * through the Auth admin API, or finds it there already.
 */
export async function ensureSignIn(
  user: { id: string; email: string },
  opts: { supabaseUrl: string; secretKey: string; password: string },
  fetcher: Fetcher = fetch,
): Promise<'created' | 'exists'> {
  const admin = {
    apikey: opts.secretKey,
    authorization: `Bearer ${opts.secretKey}`,
  };
  const res = await fetcher(`${opts.supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { ...admin, 'content-type': 'application/json' },
    body: JSON.stringify({
      id: user.id,
      email: user.email,
      password: opts.password,
      email_confirm: true,
    }),
  });
  if (res.ok) return 'created';
  const body = await res.text();
  if (res.status === 422 && body.includes('email_exists')) {
    // The email is taken; it is this User's only if this User's id holds it, or the
    // sign-in would reach another User and see none of its rows.
    const mine = await fetcher(
      `${opts.supabaseUrl}/auth/v1/admin/users/${user.id}`,
      { method: 'GET', headers: admin },
    );
    if (!mine.ok && mine.status !== 404)
      throw new Error(
        `looking up the sign-in of ${user.email} failed: ${mine.status} ${await mine.text()}`,
      );
    if (
      mine.ok &&
      ((await mine.json()) as { email?: string }).email === user.email
    )
      return 'exists';
    throw new Error(
      `${user.email} belongs to another Supabase Auth user: delete it, then run again`,
    );
  }
  throw new Error(
    `creating the sign-in of ${user.email} failed: ${res.status} ${body}`,
  );
}

/** Makes sure the persona can sign in, with the persona's id. */
export function ensurePersonaSignIn(
  opts: { supabaseUrl: string; secretKey: string; password: string },
  fetcher: Fetcher = fetch,
): Promise<'created' | 'exists'> {
  return ensureSignIn(PERSONA, opts, fetcher);
}

type WallClock = Record<
  'year' | 'month' | 'day' | 'hour' | 'minute' | 'second',
  number
>;

const cairoFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: PERSONA.timeZone,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

// What a Cairo wall clock reads at an instant, month 1 to 12.
function cairoWallClock(instant: number): WallClock {
  return Object.fromEntries(
    cairoFormat
      .formatToParts(new Date(instant))
      .map((p) => [p.type, Number(p.value)]),
  ) as WallClock;
}

// Cairo's offset from UTC at an instant, in milliseconds.
function cairoOffset(instant: number): number {
  const w = cairoWallClock(instant);
  const wall = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return wall - Math.floor(instant / 1000) * 1000;
}

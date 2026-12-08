import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStack } from './support/stack.ts';
import type { Stack } from './support/stack.ts';

let s: Stack;
beforeAll(async () => {
  s = await createStack();
});
afterAll(async () => {
  await s.close();
});

type U = { sub: string; token: string };

async function newUser(): Promise<U> {
  const sub = randomUUID();
  const token = await s.token(sub);
  await s.call('POST', '/v1/account', {}, token);
  return { sub, token };
}

const cairo = {
  name: 'Home',
  place: 'Nasr City',
  country: 'Egypt',
  country_code: 'EG',
  latitude: 30.0561,
  longitude: 31.3301,
  time_zone: 'Africa/Cairo',
};

// A new Saved Location as PowerSync uploads the device's insert: a PUT with every column and no base.
function put(u: U, data: object, id = randomUUID(), extra: object = {}) {
  return s
    .call(
      'POST',
      '/v1/changes',
      { table: 'saved_locations', op: 'PUT', id, data, ...extra },
      u.token,
    )
    .then((res) => ({ res, id }));
}

function setDefault(u: U, locationId: unknown, baseVersion: number) {
  return s.call(
    'POST',
    '/v1/changes',
    {
      table: 'preferences',
      op: 'PATCH',
      id: u.sub,
      data: { default_location_id: locationId },
      baseVersion,
    },
    u.token,
  );
}

async function locations(sub: string) {
  return (
    await s.pool.query(
      'select * from saved_locations where user_id = $1 order by name',
      [sub],
    )
  ).rows;
}

async function prefs(sub: string) {
  return (
    await s.pool.query(
      'select default_location_id, version from preferences where id = $1',
      [sub],
    )
  ).rows[0] as { default_location_id: string | null; version: number };
}

async function rejected(res: Response, reason: string) {
  expect(res.status).toBe(422);
  expect(await res.json()).toEqual({ outcome: 'rejected', reason });
}

describe('adding a Saved Location', () => {
  it('stores the place found by search and stamps the Clock time', async () => {
    const u = await newUser();
    s.clock.set(new Date('2026-12-05T10:00:00Z'));
    const { res, id } = await put(u, { ...cairo, user_id: u.sub });
    s.clock.set(new Date('2026-12-03T07:00:00Z'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: 'applied', version: 1 });
    const [row] = await locations(u.sub);
    expect(row).toMatchObject({ id, user_id: u.sub, ...cairo, version: 1 });
    expect(row.updated_at.toISOString()).toBe('2026-12-05T10:00:00.000Z');
  });

  it('makes the first Saved Location the Default Location, and leaves the Default alone after that', async () => {
    const u = await newUser();
    const first = await put(u, cairo);
    expect(await prefs(u.sub)).toEqual({
      default_location_id: first.id,
      version: 1,
    });
    await put(u, { ...cairo, name: 'Work' });
    expect(await prefs(u.sub)).toEqual({
      default_location_id: first.id,
      version: 1,
    });
  });

  it('moves the Default with a Preferences change made against the copy from before the first Saved Location', async () => {
    const u = await newUser();
    await put(u, cairo);
    const work = await put(u, { ...cairo, name: 'Work' });
    // Make default, tapped before the download brought the backend's Default fill: the base is still 1.
    const res = await setDefault(u, work.id, 1);
    expect(res.status).toBe(200);
    expect(await prefs(u.sub)).toEqual({
      default_location_id: work.id,
      version: 2,
    });
  });

  it('keeps a place with no country, as a position on the web has none', async () => {
    const u = await newUser();
    const { res } = await put(u, {
      ...cairo,
      country: null,
      country_code: null,
    });
    expect(res.status).toBe(200);
    expect((await locations(u.sub))[0]).toMatchObject({
      country: null,
      country_code: null,
    });
  });

  it('keeps a place whose insert leaves the country out, as PowerSync leaves out a null column', async () => {
    const u = await newUser();
    const { country: _c, country_code: _cc, ...uncountried } = cairo;
    const { res } = await put(u, uncountried);
    expect(res.status).toBe(200);
    expect((await locations(u.sub))[0]).toMatchObject({
      country: null,
      country_code: null,
    });
  });

  it('answers the same insert sent again as applied and stores it once', async () => {
    const u = await newUser();
    const id = randomUUID();
    await put(u, cairo, id, { changeId: 'db-1:1' });
    const again = await put(u, cairo, id, { changeId: 'db-1:1' });
    expect(await again.res.json()).toEqual({ outcome: 'applied', version: 1 });
    const repeat = await put(u, cairo, id);
    expect(await repeat.res.json()).toEqual({
      outcome: 'applied',
      version: 1,
    });
    expect(await locations(u.sub)).toHaveLength(1);
  });

  it("refuses an id another User's Saved Location holds", async () => {
    const ann = await newUser();
    const bob = await newUser();
    const { id } = await put(ann, cairo);
    const { res } = await put(bob, { ...cairo, name: 'Mine now' }, id);
    await rejected(res, 'not_your_row');
    expect((await locations(ann.sub))[0].name).toBe('Home');
  });

  it('refuses a row naming another User as its owner', async () => {
    const ann = await newUser();
    const bob = await newUser();
    const { res } = await put(ann, { ...cairo, user_id: bob.sub });
    await rejected(res, 'not_your_row');
    expect(await locations(bob.sub)).toHaveLength(0);
  });

  it.each([
    ['missing_field', { ...cairo, name: undefined }],
    ['missing_field', { ...cairo, time_zone: undefined }],
    ['invalid_location_name', { ...cairo, name: '   ' }],
    ['invalid_location_name', { ...cairo, name: 'x'.repeat(81) }],
    ['invalid_place', { ...cairo, place: '' }],
    ['invalid_country', { ...cairo, country: 5 }],
    ['invalid_country_code', { ...cairo, country_code: 'egy' }],
    ['invalid_latitude', { ...cairo, latitude: 91 }],
    ['invalid_latitude', { ...cairo, latitude: '30' }],
    ['invalid_longitude', { ...cairo, longitude: -181 }],
    ['invalid_time_zone', { ...cairo, time_zone: 'Mars/Olympus' }],
    ['unknown_field', { ...cairo, version: 3 }],
  ])('rejects with %s for %j and stores nothing', async (reason, data) => {
    const u = await newUser();
    const { res } = await put(u, JSON.parse(JSON.stringify(data)));
    await rejected(res, reason);
    expect(await locations(u.sub)).toHaveLength(0);
    expect((await prefs(u.sub)).default_location_id).toBeNull();
  });

  it('accepts no insert into a table that is not built for it', async () => {
    const u = await newUser();
    const res = await s.call(
      'POST',
      '/v1/changes',
      { table: 'modules', op: 'PUT', id: randomUUID(), data: {} },
      u.token,
    );
    await rejected(res, 'unsupported_op');
  });
});

describe('the Default Location', () => {
  it("refuses another User's Saved Location, an unknown one and a non-id", async () => {
    const ann = await newUser();
    const bob = await newUser();
    const { id: annHome } = await put(ann, cairo);
    const { id: bobHome } = await put(bob, cairo);
    await rejected(
      await setDefault(bob, annHome, 1),
      'invalid_default_location',
    );
    await rejected(
      await setDefault(bob, randomUUID(), 1),
      'invalid_default_location',
    );
    await rejected(
      await setDefault(bob, 'home', 1),
      'invalid_default_location',
    );
    await rejected(await setDefault(bob, null, 1), 'invalid_default_location');
    expect(await prefs(bob.sub)).toEqual({
      default_location_id: bobHome,
      version: 1,
    });
  });
});

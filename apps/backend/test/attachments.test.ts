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

type User = { sub: string; token: string };

async function newUser(): Promise<User> {
  const sub = randomUUID();
  const token = await s.token(sub);
  await s.call('POST', '/v1/account', {}, token);
  return { sub, token };
}

async function newNote(u: User) {
  const id = randomUUID();
  const res = await s.call(
    'POST',
    '/v1/changes',
    { table: 'notes', op: 'PUT', id, data: { title: 'Whiteboard' } },
    u.token,
  );
  expect(res.status).toBe(200);
  return id;
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

const upload = (
  u: User,
  noteId: string,
  id: string,
  bytes: Uint8Array = PNG,
  contentType = 'image/png',
) =>
  Promise.resolve(
    s.app.request(`/v1/notes/${noteId}/attachments/${id}`, {
      method: 'PUT',
      headers: {
        'content-type': contentType,
        authorization: `Bearer ${u.token}`,
      },
      body: bytes,
    }),
  );

const attachmentRow = async (id: string) =>
  (await s.pool.query('select * from attachments where id = $1', [id])).rows[0];

describe('image Attachments', () => {
  it("stores the image in the User's private folder and creates its row on the Note", async () => {
    const u = await newUser();
    const noteId = await newNote(u);
    const id = randomUUID();

    const res = await upload(u, noteId, id);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id, version: 1 });
    expect(s.store.objects.get(`${u.sub}/${id}`)).toEqual({
      bytes: PNG,
      contentType: 'image/png',
    });
    expect(await attachmentRow(id)).toMatchObject({
      user_id: u.sub,
      note_id: noteId,
      content_type: 'image/png',
      byte_size: PNG.length,
      version: 1,
    });
  });

  it('answers an upload sent again as applied, keeping one row', async () => {
    const u = await newUser();
    const noteId = await newNote(u);
    const id = randomUUID();
    expect((await upload(u, noteId, id)).status).toBe(201);

    const again = await upload(u, noteId, id);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ id, version: 1 });
    const { rows } = await s.pool.query(
      'select count(*)::int as n from attachments where id = $1',
      [id],
    );
    expect(rows[0].n).toBe(1);
  });

  it("refuses a Note that is not the User's, or not uploaded yet, as not found", async () => {
    const u = await newUser();
    const other = await newUser();
    const theirs = await newNote(other);
    const stored = s.store.objects.size;
    expect((await upload(u, theirs, randomUUID())).status).toBe(404);
    expect((await upload(u, randomUUID(), randomUUID())).status).toBe(404);
    expect(s.store.objects.size).toBe(stored);
  });

  it('refuses an id another Note or User already holds', async () => {
    const u = await newUser();
    const id = randomUUID();
    expect((await upload(u, await newNote(u), id)).status).toBe(201);
    expect((await upload(u, await newNote(u), id)).status).toBe(409);
  });

  it('refuses an id that a racing upload to another Note took while the image was being stored', async () => {
    const u = await newUser();
    const [mine, racing] = [await newNote(u), await newNote(u)];
    const id = randomUUID();
    let racingStatus = 0;
    s.store.duringPut = async () => {
      s.store.duringPut = null;
      racingStatus = (await upload(u, racing, id)).status;
    };
    try {
      expect((await upload(u, mine, id)).status).toBe(409);
    } finally {
      s.store.duringPut = null;
    }
    expect(racingStatus).toBe(201);
    expect(await attachmentRow(id)).toMatchObject({ note_id: racing });
  });

  it('takes only images: JPEG, PNG, WebP and GIF', async () => {
    const u = await newUser();
    const noteId = await newNote(u);
    for (const type of ['image/jpeg', 'image/webp', 'image/gif'])
      expect((await upload(u, noteId, randomUUID(), PNG, type)).status).toBe(
        201,
      );
    const pdf = await upload(u, noteId, randomUUID(), PNG, 'application/pdf');
    expect(pdf.status).toBe(415);
  });

  it('refuses an empty image and one over 10 MB', async () => {
    const u = await newUser();
    const noteId = await newNote(u);
    expect(
      (await upload(u, noteId, randomUUID(), new Uint8Array())).status,
    ).toBe(400);
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    expect((await upload(u, noteId, randomUUID(), big)).status).toBe(413);
  });

  it('creates no row when the store fails, so the upload is retried', async () => {
    const u = await newUser();
    const noteId = await newNote(u);
    const id = randomUUID();
    s.store.failPuts = true;
    try {
      expect((await upload(u, noteId, id)).status).toBe(500);
    } finally {
      s.store.failPuts = false;
    }
    expect(await attachmentRow(id)).toBeUndefined();
  });

  it('refuses an upload with no session', async () => {
    const res = await s.app.request(
      `/v1/notes/${randomUUID()}/attachments/${randomUUID()}`,
      { method: 'PUT', headers: { 'content-type': 'image/png' }, body: PNG },
    );
    expect(res.status).toBe(401);
  });
});

describe('an Attachment link', () => {
  it("signs a link to the User's own image, valid for an hour", async () => {
    const u = await newUser();
    const id = randomUUID();
    await upload(u, await newNote(u), id);

    const res = await s.call(
      'GET',
      `/v1/attachments/${id}/url`,
      undefined,
      u.token,
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      url: `memory://${u.sub}/${id}?expires=3600`,
    });
  });

  it("answers not found for another User's image and an unknown id", async () => {
    const u = await newUser();
    const other = await newUser();
    const id = randomUUID();
    await upload(other, await newNote(other), id);
    expect(
      (await s.call('GET', `/v1/attachments/${id}/url`, undefined, u.token))
        .status,
    ).toBe(404);
    expect(
      (
        await s.call(
          'GET',
          '/v1/attachments/not-a-uuid/url',
          undefined,
          u.token,
        )
      ).status,
    ).toBe(404);
  });
});

describe('without an Attachment store', () => {
  it('answers that Attachments are unavailable', async () => {
    const bare = await createStack({ attachmentStore: false });
    try {
      const sub = randomUUID();
      const token = await bare.token(sub);
      await bare.call('POST', '/v1/account', {}, token);
      const res = await bare.app.request(
        `/v1/notes/${randomUUID()}/attachments/${randomUUID()}`,
        {
          method: 'PUT',
          headers: {
            'content-type': 'image/png',
            authorization: `Bearer ${token}`,
          },
          body: PNG,
        },
      );
      expect(res.status).toBe(503);
    } finally {
      await bare.close();
    }
  });
});

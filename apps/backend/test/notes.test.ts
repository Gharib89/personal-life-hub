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

const send = (u: User, change: object) =>
  s.call('POST', '/v1/changes', change, u.token);

async function put(u: User, table: string, data: object, id = randomUUID()) {
  const res = await send(u, { table, op: 'PUT', id, data });
  return { res, id, body: await res.json() };
}

const patch = async (
  u: User,
  table: string,
  id: string,
  data: object,
  baseVersion = 1,
) => (await send(u, { table, op: 'PATCH', id, data, baseVersion })).json();

const row = async (table: string, id: string) =>
  (await s.pool.query(`select * from ${table} where id = $1`, [id])).rows[0];

const rejected = (reason: string) => ({ outcome: 'rejected', reason });
const applied = (version: number) => ({ outcome: 'applied', version });

describe('Folders', () => {
  it('creates a named Folder owned by the User and renames it', async () => {
    const u = await newUser();
    const { body, id } = await put(u, 'folders', {
      name: ' Recipes ',
      position: 1,
    });
    expect(body).toEqual(applied(1));
    expect(await row('folders', id)).toMatchObject({
      user_id: u.sub,
      name: 'Recipes',
      position: 1,
    });

    expect(await patch(u, 'folders', id, { name: 'Cooking' })).toEqual(
      applied(2),
    );
    expect((await row('folders', id)).name).toBe('Cooking');
  });

  it('keeps Folders single-level: a Folder names no parent', async () => {
    const u = await newUser();
    const parent = await put(u, 'folders', { name: 'Work' });
    expect(
      (await put(u, 'folders', { name: 'Inner', folder_id: parent.id })).body,
    ).toEqual(rejected('unknown_field'));
  });

  it('rejects a Folder with no name', async () => {
    const u = await newUser();
    expect((await put(u, 'folders', { name: '  ' })).body).toEqual(
      rejected('invalid_name'),
    );
    expect((await put(u, 'folders', { position: 1 })).body).toEqual(
      rejected('missing_field'),
    );
  });
});

describe('Notes', () => {
  it('creates a Note with a rich-text body, a checklist, Tags and a Folder', async () => {
    const u = await newUser();
    const folder = await put(u, 'folders', { name: 'Home' });
    const body = '# Groceries\n\n- [ ] Milk\n- [x] **Bread**\n';
    const { body: answer, id } = await put(u, 'notes', {
      title: 'Shopping',
      body,
      folder_id: folder.id,
      tags: JSON.stringify(['errands', ' Weekly ']),
      pinned: 1,
    });
    expect(answer).toEqual(applied(1));
    expect(await row('notes', id)).toMatchObject({
      user_id: u.sub,
      title: 'Shopping',
      body,
      folder_id: folder.id,
      tags: ['errands', 'Weekly'],
      pinned: true,
    });
  });

  it('creates an untitled, empty Note in no Folder, unpinned and untagged', async () => {
    const u = await newUser();
    const { body, id } = await put(u, 'notes', { title: '' });
    expect(body).toEqual(applied(1));
    expect(await row('notes', id)).toMatchObject({
      title: '',
      body: '',
      folder_id: null,
      tags: [],
      pinned: false,
    });
  });

  it('moves a Note between Folders and out of every Folder: a Note is in at most one', async () => {
    const u = await newUser();
    const a = await put(u, 'folders', { name: 'A' });
    const b = await put(u, 'folders', { name: 'B' });
    const { id } = await put(u, 'notes', { title: 'n', folder_id: a.id });

    expect(await patch(u, 'notes', id, { folder_id: b.id })).toEqual(
      applied(2),
    );
    expect((await row('notes', id)).folder_id).toBe(b.id);
    expect(await patch(u, 'notes', id, { folder_id: null }, 2)).toEqual(
      applied(3),
    );
    expect((await row('notes', id)).folder_id).toBeNull();
  });

  it("rejects a Folder that is not the User's own", async () => {
    const u = await newUser();
    const other = await newUser();
    const theirs = await put(other, 'folders', { name: 'Theirs' });
    expect(
      (await put(u, 'notes', { title: 'n', folder_id: theirs.id })).body,
    ).toEqual(rejected('invalid_folder'));
  });

  it('pins and unpins a Note', async () => {
    const u = await newUser();
    const { id } = await put(u, 'notes', { title: 'n' });
    expect(await patch(u, 'notes', id, { pinned: true })).toEqual(applied(2));
    expect((await row('notes', id)).pinned).toBe(true);
    expect(await patch(u, 'notes', id, { pinned: 0 }, 2)).toEqual(applied(3));
    expect((await row('notes', id)).pinned).toBe(false);
  });

  it('keeps one copy of a Tag named twice in different case', async () => {
    const u = await newUser();
    const { id } = await put(u, 'notes', {
      title: 'n',
      tags: ['Work', 'work', 'Ideas'],
    });
    expect((await row('notes', id)).tags).toEqual(['Work', 'Ideas']);
  });

  it.each([
    ['not an array', 'errands'],
    ['an empty Tag', ['']],
    ['a Tag of 51 characters', ['x'.repeat(51)]],
    ['21 Tags', Array.from({ length: 21 }, (_, i) => `t${i}`)],
    ['a Tag that is not text', [1]],
  ])('rejects Tags that are %s', async (_, tags) => {
    const u = await newUser();
    expect((await put(u, 'notes', { title: 'n', tags })).body).toEqual(
      rejected('invalid_tags'),
    );
  });

  it('rejects a body over 100,000 characters and a title over 500', async () => {
    const u = await newUser();
    expect(
      (await put(u, 'notes', { title: 'n', body: 'x'.repeat(100_001) })).body,
    ).toEqual(rejected('invalid_body'));
    expect((await put(u, 'notes', { title: 'x'.repeat(501) })).body).toEqual(
      rejected('invalid_title'),
    );
  });

  it('rejects a create with no title, the field every Note carries', async () => {
    const u = await newUser();
    expect((await put(u, 'notes', { body: 'text' })).body).toEqual(
      rejected('missing_field'),
    );
  });
});

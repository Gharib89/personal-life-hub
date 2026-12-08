import type pg from 'pg';
import type { Clock } from './clock/clock.ts';
import type { AttachmentStore } from './storage/store.ts';
import { isUuid } from './validation.ts';

// GLOSSARY: Attachment, an image added to a Note; Notes hold no other kind of file.
export const IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
// How long a signed link reads its image: an open Note asks again after this.
export const LINK_SECONDS = 3600;

export type AddResult =
  | { status: 200 | 201; body: { id: string; version: number } }
  | { status: 400 | 404 | 409 | 415; body: { error: string } };

/** Where an Attachment's bytes sit in the bucket: under the User's own folder. */
export const objectPath = (userId: string, id: string) => `${userId}/${id}`;

/**
 * Adds an image to the User's Note: stores its bytes, then creates its row, which PowerSync
 * carries to every device. The bytes go first, so a row always has its image; a failed store
 * throws and creates nothing, and the device sends the upload again. A re-send of an upload
 * already applied answers 200. A Note not on the server (not the User's, or still in the
 * device's queue) is not found, and the device tries again later.
 */
export async function addAttachment(
  pool: pg.Pool,
  clock: Clock,
  store: AttachmentStore,
  userId: string,
  noteId: string,
  id: string,
  contentType: string,
  bytes: Uint8Array,
): Promise<AddResult> {
  if (!isUuid(noteId) || !isUuid(id))
    return { status: 404, body: { error: 'not_found' } };
  const note = noteId.toLowerCase();
  const key = id.toLowerCase();
  if (!IMAGE_TYPES.includes(contentType))
    return { status: 415, body: { error: 'not_an_image' } };
  if (bytes.length === 0) return { status: 400, body: { error: 'empty' } };

  const owned = await pool.query(
    'select 1 from notes where id = $1 and user_id = $2',
    [note, userId],
  );
  if (owned.rowCount === 0)
    return { status: 404, body: { error: 'not_found' } };
  // A row already there is this upload sent again (200), or another Note's or User's (409).
  const existingAnswer = async (): Promise<AddResult | null> => {
    const existing = await pool.query(
      'select user_id, note_id, version from attachments where id = $1',
      [key],
    );
    const found = existing.rows[0] as
      { user_id: string; note_id: string; version: number } | undefined;
    if (!found) return null;
    return found.user_id === userId && found.note_id === note
      ? { status: 200, body: { id: key, version: found.version } }
      : { status: 409, body: { error: 'already_exists' } };
  };
  const before = await existingAnswer();
  if (before) return before;

  await store.put(objectPath(userId, key), bytes, contentType);
  const now = clock.now();
  const inserted = await pool.query(
    `insert into attachments (id, user_id, note_id, content_type, byte_size, version, created_at, updated_at)
     values ($1, $2, $3, $4, $5, 1, $6, $6)
     on conflict (id) do nothing`,
    [key, userId, note, contentType, bytes.length, now],
  );
  if (inserted.rowCount === 1)
    return { status: 201, body: { id: key, version: 1 } };
  // A racing upload with the same id inserted its row first.
  return (
    (await existingAnswer()) ?? {
      status: 409,
      body: { error: 'already_exists' },
    }
  );
}

/** A signed link to the User's own image, or null for any other id. */
export async function attachmentUrl(
  pool: pg.Pool,
  store: AttachmentStore,
  userId: string,
  id: string,
): Promise<string | null> {
  if (!isUuid(id)) return null;
  const key = id.toLowerCase();
  const { rowCount } = await pool.query(
    'select 1 from attachments where id = $1 and user_id = $2',
    [key, userId],
  );
  if (rowCount === 0) return null;
  return store.signedUrl(objectPath(userId, key), LINK_SECONDS);
}

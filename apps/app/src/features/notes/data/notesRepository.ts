import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { localCreate, localWrite, newId } from '../../../core/sync';

export const foldersQuery = 'SELECT * FROM folders ORDER BY position, name';
export const notesQuery = 'SELECT * FROM notes';
export const attachmentsQuery = 'SELECT * FROM attachments';

/** What the User sets on a Note; `body` is the Markdown subset of ADR 0018, `tags` the Tag names. */
export type NoteFields = {
  title: string;
  body: string;
  folder_id: string | null;
  tags: string[];
  pinned: boolean;
};

// The columns hold the tags as JSON text and the flag as 0 or 1.
const columns = ({ tags, pinned, ...rest }: Partial<NoteFields>) => ({
  ...rest,
  ...(tags === undefined ? {} : { tags: JSON.stringify(tags) }),
  ...(pinned === undefined ? {} : { pinned: pinned ? 1 : 0 }),
});

export async function createFolder(
  db: AbstractPowerSyncDatabase,
  name: string,
  position: number,
): Promise<string> {
  const id = await newId(db);
  await localCreate(db, 'folders', id, { name, position });
  return id;
}

export const renameFolder = (
  db: AbstractPowerSyncDatabase,
  id: string,
  name: string,
): Promise<void> => localWrite(db, 'folders', id, { name });

export async function createNote(
  db: AbstractPowerSyncDatabase,
  fields: NoteFields,
): Promise<string> {
  const id = await newId(db);
  await localCreate(db, 'notes', id, columns(fields));
  return id;
}

export const updateNote = (
  db: AbstractPowerSyncDatabase,
  id: string,
  fields: Partial<NoteFields>,
): Promise<void> => localWrite(db, 'notes', id, columns(fields));

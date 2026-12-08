import { useDatabase, useSyncedQuery } from '../../../core/sync';
import * as repo from '../data/notesRepository';
import type { NoteFields } from '../data/notesRepository';
import { allTags, sortNotes } from '../model';
import type { AttachmentRecord, FolderRecord, NoteRecord } from '../model';

/** The User's Folders (by position), Notes (pinned first), their Tags and Attachments, and the writes bound to the database. */
export function useNotes() {
  const db = useDatabase();
  const folders = useSyncedQuery<FolderRecord>(repo.foldersQuery);
  const notes = sortNotes(useSyncedQuery<NoteRecord>(repo.notesQuery));
  const attachments = useSyncedQuery<AttachmentRecord>(repo.attachmentsQuery);

  return {
    folders,
    notes,
    tags: allTags(notes),
    attachments,
    createFolder: (name: string, position: number) =>
      repo.createFolder(db, name, position),
    renameFolder: (id: string, name: string) => repo.renameFolder(db, id, name),
    createNote: (fields: NoteFields) => repo.createNote(db, fields),
    updateNote: (id: string, fields: Partial<NoteFields>) =>
      repo.updateNote(db, id, fields),
  };
}

/** What `useNotes` returns, for the components a screen hands it to. */
export type Notes = ReturnType<typeof useNotes>;

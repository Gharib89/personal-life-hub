import { useDatabase, useSyncedQuery } from '../../../core/sync';
import * as repo from '../data/notesRepository';
import type { NoteFields } from '../data/notesRepository';
import { allTags, sortNotes } from '../model';
import type { FolderRecord, NoteRecord } from '../model';

/** The User's Folders (by position), Notes (pinned first) and their Tags, and the writes bound to the database. */
export function useNotes() {
  const db = useDatabase();
  const folders = useSyncedQuery<FolderRecord>(repo.foldersQuery);
  const notes = sortNotes(useSyncedQuery<NoteRecord>(repo.notesQuery));

  return {
    folders,
    notes,
    tags: allTags(notes),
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

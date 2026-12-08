import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Banner,
  Button,
  EmptyState,
  Field,
  Screen,
  Text,
  message,
  useTheme,
} from '../../core/ui';
import { FolderControls } from './components/FolderControls';
import { NoteEditor } from './components/NoteEditor';
import { NoteRow } from './components/NoteRow';
import { useAddImage } from './hooks/useAddImage';
import { useNotes } from './hooks/useNotes';
import { filterNotes, searchNotes } from './model';
import type { NoteFilter } from './model';

/**
 * The Notes screen: search, one filter at a time (all, a Folder or a Tag), the Notes that match both pinned
 * first, Folder controls, and the Note editor.
 */
export default function NotesScreen() {
  const notes = useNotes();
  const addImage = useAddImage();
  const { t } = useI18n();
  const { space } = useTheme();
  const [filter, setFilter] = useState<NoteFilter>({ kind: 'all' });
  const [query, setQuery] = useState('');
  // A Note's id, or 'new' for one not made yet.
  const [editing, setEditing] = useState<string>();
  const [failed, setFailed] = useState<string>();

  // A write that fails locally is shown, never swallowed.
  const run = (write: Promise<unknown>) => {
    setFailed(undefined);
    write.catch((err: unknown) => setFailed(message(err)));
  };

  const folder =
    filter.kind === 'folder'
      ? notes.folders.find((f) => f.id === filter.id)
      : undefined;
  // A selected Folder or Tag can leave the device (a sync checkpoint drops it): show every Note.
  const active: NoteFilter =
    (filter.kind === 'folder' && !folder) ||
    (filter.kind === 'tag' && !notes.tags.includes(filter.name))
      ? { kind: 'all' }
      : filter;
  // Notes arrive sorted, and filtering and searching keep that order.
  const shown = searchNotes(filterNotes(notes.notes, active), query);
  const folderName = (id: string | null) =>
    notes.folders.find((f) => f.id === id)?.name ?? undefined;
  const editedNote = notes.notes.find((n) => n.id === editing);

  const chip = (
    testID: string,
    title: string,
    on: boolean,
    next: NoteFilter,
  ) => (
    <Button
      key={testID}
      testID={testID}
      kind={on ? 'primary' : 'secondary'}
      title={title}
      onPress={() => setFilter(next)}
    />
  );

  return (
    <Screen>
      <Text variant="title">{t('module.notes')}</Text>
      <Field
        testID="note-search"
        icon="search"
        label={t('notes.searchLabel')}
        placeholder={t('notes.searchPlaceholder')}
        value={query}
        onChangeText={setQuery}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Button
          testID="note-new"
          icon="plus"
          title={t('notes.new')}
          onPress={() => setEditing('new')}
        />
        <FolderControls notes={notes} folder={folder} run={run} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {chip('notes-filter-all', t('notes.filterAll'), active.kind === 'all', {
          kind: 'all',
        })}
        {notes.folders.map((f) =>
          chip(
            `notes-filter-folder-${f.name}`,
            f.name ?? '',
            active.kind === 'folder' && active.id === f.id,
            { kind: 'folder', id: f.id },
          ),
        )}
        {notes.tags.map((tag) =>
          chip(
            `notes-filter-tag-${tag}`,
            `#${tag}`,
            active.kind === 'tag' && active.name === tag,
            { kind: 'tag', name: tag },
          ),
        )}
      </View>
      {failed ? (
        <Banner tone="error" testID="notes-failed">
          {t('notes.writeFailed', { reason: failed })}
        </Banner>
      ) : null}
      {notes.notes.length === 0 ? (
        <EmptyState
          testID="notes-empty"
          title={t('notes.emptyTitle')}
          body={t('notes.emptyBody')}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          testID="notes-no-results"
          title={t('notes.noResultsTitle')}
          body={t('notes.noResultsBody')}
        />
      ) : (
        shown.map((n) => (
          <NoteRow
            key={n.id}
            note={n}
            folderName={folderName(n.folder_id)}
            onOpen={() => setEditing(n.id)}
          />
        ))
      )}
      {editing === 'new' || editedNote ? (
        <NoteEditor
          key={editing}
          notes={notes}
          note={editedNote}
          onAddImage={addImage}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </Screen>
  );
}

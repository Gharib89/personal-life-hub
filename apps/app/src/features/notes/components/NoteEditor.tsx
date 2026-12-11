import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import type { TranslationKey } from '../../../core/i18n';
import {
  Banner,
  Button,
  Field,
  message,
  SegmentedTabs,
  Select,
  Sheet,
  Switch,
  useTheme,
} from '../../../core/ui';
import type { AddImage, AddImageError } from '../hooks/useAddImage';
import type { Notes } from '../hooks/useNotes';
import {
  addImage,
  applyFormat,
  noteTags,
  parseTagInput,
  toggleCheck,
} from '../model';
import type { Format, NoteRecord, Selection } from '../model';
import { NoteBody } from './NoteBody';

const FORMATS: { format: Format; label: TranslationKey }[] = [
  { format: 'bold', label: 'notes.formatBold' },
  { format: 'italic', label: 'notes.formatItalic' },
  { format: 'heading', label: 'notes.formatHeading' },
  { format: 'bullet', label: 'notes.formatBullet' },
  { format: 'check', label: 'notes.formatCheck' },
];
const IMAGE_ERROR: Record<AddImageError, TranslationKey> = {
  tooLarge: 'notes.imageTooLarge',
  notAnImage: 'notes.imageNotAnImage',
  failed: 'notes.imageFailed',
};

/**
 * The editor for one Note, in a sheet: its title, Folder, Tags, pin and a body written in Edit mode and read in
 * View mode, where a checklist item ticks and saves at once. A new Note (`note` absent) is created on its first
 * save, or when an image is added to it. A screen keys it by the Note, so opening another starts a fresh draft.
 */
export function NoteEditor({
  notes,
  note,
  onAddImage,
  onClose,
}: {
  notes: Notes;
  note?: NoteRecord;
  onAddImage: AddImage;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  const { height } = useWindowDimensions();
  // Refs, not state: an image upload awaits for many seconds, and what it saves after must see the Note
  // created and the text typed in the meantime, not the values its closure began with.
  const noteId = useRef(note?.id);
  const latestBody = useRef(note?.body ?? '');
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBodyState] = useState(note?.body ?? '');
  const setBody = (next: string) => {
    latestBody.current = next;
    setBodyState(next);
  };
  const [selection, setSelection] = useState<Selection>({ start: 0, end: 0 });
  // The row can reach the editor after it opened with an older body, as when a tick was saved just before a
  // reopen and the reactive read has not delivered it yet. A newer row body replaces the draft only while the
  // draft is still the body last seen in the row, so an unsaved edit is never overwritten. The selection is
  // clamped to the new body: a controlled selection past the text's end crashes Android's text field.
  const rowBody = note?.body ?? '';
  const seenBody = useRef(rowBody);
  useEffect(() => {
    if (rowBody === seenBody.current) return;
    if (latestBody.current === seenBody.current) {
      setBody(rowBody);
      setSelection((s) => ({
        start: Math.min(s.start, rowBody.length),
        end: Math.min(s.end, rowBody.length),
      }));
    }
    seenBody.current = rowBody;
  }, [rowBody]);
  const [folderId, setFolderId] = useState(note?.folder_id ?? '');
  const [tags, setTags] = useState(note ? noteTags(note).join(', ') : '');
  const [pinned, setPinned] = useState(Boolean(note?.pinned));
  const [mode, setMode] = useState(note ? 'view' : 'edit');
  const [error, setError] = useState<string>();
  const [imageError, setImageError] = useState<AddImageError>();
  const [uploading, setUploading] = useState(false);

  // Writes the draft, creating the Note the first time.
  async function persist(): Promise<string> {
    const fields = {
      title: title.trim(),
      body: latestBody.current,
      folder_id: folderId || null,
      tags: parseTagInput(tags),
      pinned,
    };
    if (noteId.current) {
      await notes.updateNote(noteId.current, fields);
      return noteId.current;
    }
    const id = await notes.createNote(fields);
    noteId.current = id;
    return id;
  }
  const failed = (err: unknown) =>
    setError(t('notes.saveFailed', { reason: message(err) }));

  async function save() {
    try {
      await persist();
    } catch (err: unknown) {
      return failed(err);
    }
    onClose();
  }

  const format = (f: Format) => {
    const next = applyFormat(body, selection, f);
    setBody(next.body);
    setSelection(next.selection);
  };

  // A tick saves only the body of a saved Note, so other unsaved edits still wait for Save or Cancel; a new
  // Note's tick waits for Save with the rest of its draft.
  const tick = (line: number) => {
    const next = toggleCheck(body, line);
    setBody(next);
    if (noteId.current)
      notes.updateNote(noteId.current, { body: next }).catch(failed);
  };

  async function pickImage() {
    setError(undefined);
    setImageError(undefined);
    setUploading(true);
    try {
      // The backend attaches the image to a Note it already has, so a new Note is created first.
      const id = await persist();
      const added = await onAddImage(id);
      if (added && 'error' in added) return setImageError(added.error);
      if (added) {
        // The body as it is now, with the image line, is saved at once, since the Attachment already exists;
        // the other fields this closure holds may be older than a Save made during the upload, so they are
        // not written here.
        const next = addImage(latestBody.current, added.id);
        setBody(next);
        await notes.updateNote(id, { body: next });
      }
    } catch (err: unknown) {
      failed(err);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Sheet
      visible
      title={t('notes.editNote')}
      closeLabel={t('notes.close')}
      onClose={onClose}
    >
      <ScrollView style={{ maxHeight: height * 0.6 }}>
        <View style={{ gap: space.sm }}>
          <Field
            testID="note-title"
            label={t('notes.fieldTitle')}
            value={title}
            onChangeText={setTitle}
            autoCapitalize="sentences"
          />
          <Select
            testID="note-folder"
            label={t('notes.folder')}
            value={folderId}
            options={[
              { value: '', label: t('notes.noFolder') },
              ...notes.folders.map((f) => ({
                value: f.id,
                label: f.name ?? '',
              })),
            ]}
            onChange={setFolderId}
          />
          <Field
            testID="note-tags"
            label={t('notes.tags')}
            value={tags}
            onChangeText={setTags}
          />
          <Switch
            testID="note-pin"
            label={t('notes.pin')}
            value={pinned}
            onValueChange={setPinned}
          />
          <SegmentedTabs
            testID="note-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'edit', label: t('notes.modeEdit') },
              { value: 'view', label: t('notes.modeView') },
            ]}
          />
          {mode === 'edit' ? (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: space.xs,
                }}
              >
                {FORMATS.map(({ format: f, label }) => (
                  <Button
                    key={f}
                    testID={`note-format-${f}`}
                    kind="secondary"
                    title={t(label)}
                    onPress={() => format(f)}
                  />
                ))}
                <Button
                  testID="note-add-image"
                  kind="secondary"
                  icon="plus"
                  title={t(uploading ? 'notes.addingImage' : 'notes.addImage')}
                  onPress={pickImage}
                  disabled={uploading}
                />
              </View>
              {imageError ? (
                <Banner testID="note-image-error" tone="error">
                  {t(IMAGE_ERROR[imageError])}
                </Banner>
              ) : null}
              <Field
                testID="note-body"
                label={t('notes.fieldBody')}
                value={body}
                onChangeText={setBody}
                selection={selection}
                onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
                autoCapitalize="sentences"
                multiline
              />
            </>
          ) : (
            <NoteBody body={body} onToggle={tick} />
          )}
        </View>
      </ScrollView>
      {error ? (
        <Banner testID="note-error" tone="error">
          {error}
        </Banner>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button testID="note-save" title={t('notes.save')} onPress={save} />
        <Button
          testID="note-cancel"
          kind="secondary"
          title={t('notes.cancel')}
          onPress={onClose}
        />
      </View>
    </Sheet>
  );
}

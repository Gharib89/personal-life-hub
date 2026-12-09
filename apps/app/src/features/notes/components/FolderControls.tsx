import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { Button, Field, Sheet } from '../../../core/ui';
import type { Notes } from '../hooks/useNotes';
import type { FolderRecord } from '../model';

/**
 * Makes a Folder, and renames the one the screen has selected (`folder`, absent when no Folder is selected),
 * in one small sheet.
 */
export function FolderControls({
  notes,
  folder,
  run,
}: {
  notes: Notes;
  folder?: FolderRecord;
  run: (write: Promise<unknown>) => void;
}) {
  const { t } = useI18n();
  // Which sheet is open, and the name typed in it.
  const [open, setOpen] = useState<'new' | 'rename'>();
  const [name, setName] = useState('');

  const show = (kind: 'new' | 'rename') => {
    setName(kind === 'rename' ? (folder?.name ?? '') : '');
    setOpen(kind);
  };
  const save = () => {
    const next = name.trim();
    if (!next) return;
    if (open === 'rename' && folder) run(notes.renameFolder(folder.id, next));
    else
      run(
        notes.createFolder(
          next,
          Math.max(-1, ...notes.folders.map((f) => f.position ?? 0)) + 1,
        ),
      );
    setOpen(undefined);
  };

  return (
    <>
      <Button
        testID="folder-new"
        kind="secondary"
        icon="plus"
        title={t('notes.newFolder')}
        onPress={() => show('new')}
      />
      {folder ? (
        <Button
          testID="folder-rename"
          kind="ghost"
          title={t('notes.renameFolder')}
          onPress={() => show('rename')}
        />
      ) : null}
      {open ? (
        <Sheet
          visible
          title={t(open === 'new' ? 'notes.newFolder' : 'notes.renameFolder')}
          closeLabel={t('notes.close')}
          onClose={() => setOpen(undefined)}
        >
          <Field
            testID="folder-name"
            label={t('notes.folderName')}
            value={name}
            onChangeText={setName}
            onSubmitEditing={save}
            autoCapitalize="sentences"
          />
          <Button
            testID="folder-save"
            title={t('notes.save')}
            onPress={save}
            disabled={!name.trim()}
          />
        </Sheet>
      ) : null}
    </>
  );
}

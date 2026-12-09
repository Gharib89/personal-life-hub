import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Badge, Icon, ListRow, useTheme } from '../../../core/ui';
import { noteTags, plainText } from '../model';
import type { NoteRecord } from '../model';

/** One Note in the list: its title (or "Untitled"), a pin when pinned, the first line of its body, its Folder and Tags. */
export function NoteRow({
  note,
  folderName,
  onOpen,
}: {
  note: NoteRecord;
  folderName?: string;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  const title = note.title?.trim() ? note.title : '';
  const key = title || 'untitled';
  const preview =
    plainText(note.body ?? '')
      .split('\n')
      .find((line) => line.trim() !== '') ?? '';

  return (
    <ListRow
      testID={`note-row-${key}`}
      title={title || t('notes.untitled')}
      subtitle={preview}
      onPress={onOpen}
      leading={
        note.pinned ? (
          <View testID={`note-pinned-${key}`}>
            <Icon name="pinned" tone="accent" />
          </View>
        ) : undefined
      }
      trailing={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {folderName ? <Badge label={folderName} /> : null}
          {noteTags(note).map((tag) => (
            <Badge key={tag} tone="accent" label={tag} />
          ))}
        </View>
      }
    />
  );
}

import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { ActionBar, Button, Dialog, Field } from '../../../core/ui';

/**
 * A Dialog asking for a Task List's name, starting from `initial`: Cancel, or the primary, which saves the trimmed
 * name and closes it. A blank name cannot be saved. Mounted while open, so each opening starts from `initial`.
 */
export function NameDialog({
  title,
  primary,
  initial = '',
  onSave,
  onClose,
}: {
  title: string;
  primary: string;
  initial?: string;
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initial);
  const save = () => {
    const next = name.trim();
    if (!next) return;
    onSave(next);
    onClose();
  };
  return (
    <Dialog
      visible
      title={title}
      onClose={onClose}
      actions={
        <ActionBar
          primary={
            <Button
              testID="task-list-name-save"
              title={primary}
              disabled={!name.trim()}
              onPress={save}
            />
          }
        >
          <Button
            testID="task-list-name-cancel"
            kind="secondary"
            title={t('tasks.cancel')}
            onPress={onClose}
          />
        </ActionBar>
      }
    >
      <Field
        testID="task-list-name"
        label={t('tasks.listName')}
        value={name}
        onChangeText={setName}
        onSubmitEditing={save}
        autoCapitalize="sentences"
        autoFocus
      />
    </Dialog>
  );
}

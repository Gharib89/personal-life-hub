import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { HostInstance } from 'react-native';
import { useI18n } from '../../../core/i18n';
import {
  ActionBar,
  Button,
  Dialog,
  Field,
  Menu,
  MenuRow,
} from '../../../core/ui';
import type { Tasks } from '../hooks/useTasks';
import { moveList } from '../model';
import type { TaskListRecord } from '../model';

/**
 * The selected Task List's options: a `more` icon button opening a Menu that renames the list (in a NameDialog) or
 * moves it one place earlier or later. A move that would change nothing is disabled.
 */
export function TaskListOptions({
  tasks,
  list,
  run,
}: {
  tasks: Tasks;
  list: TaskListRecord;
  run: (write: Promise<unknown>) => void;
}) {
  const { t } = useI18n();
  const anchor = useRef<HostInstance>(null);
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const index = tasks.lists.findIndex((l) => l.id === list.id);

  const move = (delta: -1 | 1) => {
    setOpen(false);
    run(
      Promise.all(
        moveList(tasks.lists, list.id, delta).map((w) =>
          tasks.moveTaskList(w.id, w.position),
        ),
      ),
    );
  };

  return (
    <>
      <View ref={anchor} collapsable={false}>
        <Button
          testID="task-list-options"
          kind="ghost"
          icon="more"
          iconOnly
          title={t('tasks.listOptions')}
          expanded={open}
          onPress={() => setOpen(true)}
        />
      </View>
      <Menu
        visible={open}
        anchor={anchor}
        title={list.name ?? ''}
        closeLabel={t('tasks.close')}
        onClose={() => setOpen(false)}
      >
        <MenuRow
          testID="task-list-rename"
          label={t('tasks.saveName')}
          onPress={() => {
            setOpen(false);
            setRenaming(true);
          }}
        />
        <MenuRow
          testID="task-list-move-earlier"
          label={t('tasks.moveEarlier')}
          disabled={index <= 0}
          onPress={() => move(-1)}
        />
        <MenuRow
          testID="task-list-move-later"
          label={t('tasks.moveLater')}
          disabled={index >= tasks.lists.length - 1}
          onPress={() => move(1)}
        />
      </Menu>
      {renaming ? (
        <NameDialog
          title={t('tasks.renameList')}
          primary={t('tasks.saveName')}
          initial={list.name ?? ''}
          onSave={(name) => run(tasks.renameTaskList(list.id, name))}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </>
  );
}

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

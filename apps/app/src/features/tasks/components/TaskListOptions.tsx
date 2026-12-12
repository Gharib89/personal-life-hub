import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { HostInstance } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Button, Menu, MenuRow } from '../../../core/ui';
import type { Tasks } from '../hooks/useTasks';
import { moveList } from '../model';
import type { TaskListRecord } from '../model';
import { NameDialog } from './NameDialog';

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
          label={t('tasks.rename')}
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
          primary={t('tasks.rename')}
          initial={list.name ?? ''}
          onSave={(name) => run(tasks.renameTaskList(list.id, name))}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </>
  );
}

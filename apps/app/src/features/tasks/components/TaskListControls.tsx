import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Button, Field, useTheme } from '../../../core/ui';
import type { Tasks } from '../hooks/useTasks';
import { moveList } from '../model';
import type { TaskListRecord } from '../model';

/**
 * Makes a Task List, and renames or moves the selected one (`list`, absent when a view is selected). A screen
 * keys it by the selection, so choosing another list starts its rename from that list's own name.
 */
export function TaskListControls({
  tasks,
  list,
  run,
}: {
  tasks: Tasks;
  list?: TaskListRecord;
  run: (write: Promise<unknown>) => void;
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  const [name, setName] = useState('');
  // The rename draft holds only an edit; until then the field shows the synced name.
  const [renamed, setRenamed] = useState<string>();

  const addList = () => {
    const next = name.trim();
    if (!next) return;
    const position =
      Math.max(-1, ...tasks.lists.map((l) => l.position ?? 0)) + 1;
    run(tasks.createTaskList(next, position));
    setName('');
  };
  const rename = () => {
    const next = (renamed ?? '').trim();
    if (!list || !next) return;
    run(tasks.renameTaskList(list.id, next));
    setRenamed(undefined);
  };
  const move = (delta: -1 | 1) =>
    list &&
    run(
      Promise.all(
        moveList(tasks.lists, list.id, delta).map((w) =>
          tasks.moveTaskList(w.id, w.position),
        ),
      ),
    );

  return (
    <View style={{ gap: space.sm }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}
      >
        <View style={{ flex: 1 }}>
          <Field
            testID="task-list-new"
            label={t('tasks.newList')}
            value={name}
            onChangeText={setName}
            onSubmitEditing={addList}
          />
        </View>
        <Button
          testID="task-list-new-submit"
          kind="secondary"
          title={t('tasks.addList')}
          onPress={addList}
          disabled={!name.trim()}
        />
      </View>
      {list ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            gap: space.sm,
          }}
        >
          <View style={{ flex: 1 }}>
            <Field
              testID="task-list-rename"
              label={t('tasks.renameList')}
              value={renamed ?? list.name ?? ''}
              onChangeText={setRenamed}
              onSubmitEditing={rename}
            />
          </View>
          <Button
            testID="task-list-rename-submit"
            kind="secondary"
            title={t('tasks.saveName')}
            onPress={rename}
            disabled={renamed === undefined || !renamed.trim()}
          />
          <Button
            testID="task-list-move-earlier"
            kind="ghost"
            title={t('tasks.moveEarlier')}
            onPress={() => move(-1)}
          />
          <Button
            testID="task-list-move-later"
            kind="ghost"
            title={t('tasks.moveLater')}
            onPress={() => move(1)}
          />
        </View>
      ) : null}
    </View>
  );
}

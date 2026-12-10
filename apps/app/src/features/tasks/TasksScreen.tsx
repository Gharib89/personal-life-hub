import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Banner,
  Button,
  EmptyState,
  Field,
  Row,
  Screen,
  Text,
  message,
  useGridColumns,
  useTheme,
} from '../../core/ui';
import { TaskEditor } from './components/TaskEditor';
import { TaskListControls } from './components/TaskListControls';
import { TaskRow } from './components/TaskRow';
import { useTasks } from './hooks/useTasks';

const VIEWS = ['today', 'overdue', 'completed'] as const;
type ViewKey = (typeof VIEWS)[number];

/**
 * The Tasks screen: a view switcher (Today, Overdue, Completed, and one chip per Task List), quick add, the
 * selected view's Tasks, Task List controls, and the Task editor, which from 1024 px is a side panel beside the
 * list and below that a sheet.
 */
export default function TasksScreen() {
  const tasks = useTasks();
  const { t } = useI18n();
  const { space } = useTheme();
  const docked = useGridColumns() === 4;
  // A view's key, or the id of the Task List selected.
  const [selected, setView] = useState<string>('today');
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState<string>();
  const [failed, setFailed] = useState<string>();

  // A write that fails locally is shown, never swallowed.
  const run = (write: Promise<unknown>) => {
    setFailed(undefined);
    write.catch((err: unknown) => setFailed(message(err)));
  };

  const list = tasks.lists.find((l) => l.id === selected);
  // A selected Task List can leave the device (a sync checkpoint drops a rejected or removed row): show Today.
  const view =
    list || (VIEWS as readonly string[]).includes(selected)
      ? selected
      : 'today';
  const shown = list
    ? tasks.views.open.filter((x) => x.task_list_id === list.id)
    : tasks.views[view as ViewKey];
  const editedTask = tasks.tasks.find((x) => x.id === editing);

  // A Task quick-added in Today is due today, so it shows where it was added; in a Task List it is filed there
  // with no date; in another view it goes to the Default Task List.
  const addTask = () => {
    const next = title.trim();
    const listId = list?.id ?? tasks.defaultListId;
    if (!next || !listId) return;
    run(
      tasks.createTask(listId, {
        title: next,
        ...(view === 'today' ? { due_date: tasks.today } : {}),
      }),
    );
    setTitle('');
  };

  const screen = (
    <Screen>
      <Text variant="title">{t('module.tasks')}</Text>
      <Row>
        {VIEWS.map((key) => (
          <Button
            key={key}
            testID={`tasks-view-${key}`}
            kind={view === key ? 'primary' : 'secondary'}
            title={t(
              key === 'today'
                ? 'tasks.viewToday'
                : key === 'overdue'
                  ? 'tasks.viewOverdue'
                  : 'tasks.viewCompleted',
            )}
            onPress={() => setView(key)}
          />
        ))}
        {tasks.lists.map((l) => (
          <Button
            key={l.id}
            testID={`task-list-chip-${l.name}`}
            kind={view === l.id ? 'primary' : 'secondary'}
            title={l.name ?? ''}
            onPress={() => setView(l.id)}
          />
        ))}
      </Row>
      <TaskListControls key={view} tasks={tasks} list={list} run={run} />
      <View
        style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}
      >
        <View style={{ flex: 1 }}>
          <Field
            testID="task-quick-add"
            label={t('tasks.quickAdd')}
            value={title}
            onChangeText={setTitle}
            onSubmitEditing={addTask}
            autoCapitalize="sentences"
          />
        </View>
        <Button
          testID="task-quick-add-submit"
          icon="plus"
          title={t('tasks.add')}
          onPress={addTask}
          disabled={!title.trim() || !(list?.id ?? tasks.defaultListId)}
        />
      </View>
      {failed ? (
        <Banner tone="error" testID="tasks-failed">
          {t('tasks.writeFailed', { reason: failed })}
        </Banner>
      ) : null}
      {shown.length === 0 ? (
        <EmptyState
          testID="tasks-empty"
          title={t('tasks.emptyTitle')}
          body={t('tasks.emptyBody')}
        />
      ) : (
        shown.map((x) => (
          <TaskRow
            key={x.id}
            task={x}
            subtasks={tasks.subtasksFor(x.id)}
            onToggle={() =>
              run(
                x.completed_at
                  ? tasks.uncompleteTask(x.id)
                  : tasks.completeTask(x.id),
              )
            }
            onOpen={() => setEditing(x.id)}
          />
        ))
      )}
    </Screen>
  );
  const editor = editedTask ? (
    <TaskEditor
      key={editedTask.id}
      tasks={tasks}
      task={editedTask}
      docked={docked}
      onClose={() => setEditing(undefined)}
    />
  ) : null;

  // Docked, the editor sits beside the screen so the list stays usable; otherwise it is a sheet over it. The row
  // is there either way, so crossing 1024 px does not remount the screen and lose a draft in it.
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ flex: 1 }}>{screen}</View>
      {editor}
    </View>
  );
}

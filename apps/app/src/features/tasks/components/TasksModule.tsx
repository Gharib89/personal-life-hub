import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import {
  Button,
  Checkbox,
  EmptyState,
  Icon,
  LoadingState,
  Text,
  message,
  useFocusRing,
  useGridColumns,
  useTheme,
  useToast,
} from '../../../core/ui';
import { useTasks } from '../hooks/useTasks';
import { FREQ_KEY, ruleFreq, wallClock } from '../model';
import type { TaskRecord } from '../model';
import { TaskEditor } from './TaskEditor';
import { PriorityBadge } from './TaskRow';

/**
 * The Tasks Module's head, beside its title: how many Tasks are due today and a link to the Tasks screen. On a
 * phone the link is the word All, still named All Tasks for a screen reader.
 */
export function TasksModuleHead() {
  const { views } = useTasks();
  const { t, format } = useI18n();
  const { space } = useTheme();
  const router = useRouter();
  const compact = useGridColumns() === 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Text variant="caption" tone="textMuted" testID="tasks-due-count">
        {t('tasks.dueTodayCount', { count: format.number(views.today.length) })}
      </Text>
      <Button
        kind="ghost"
        icon="arrow"
        title={t(compact ? 'tasks.all' : 'tasks.allTasks')}
        accessibilityLabel={t('tasks.allTasks')}
        onPress={() => router.push('/tasks')}
        testID="tasks-all"
      />
    </View>
  );
}

/**
 * The Tasks Module's body: today's open Tasks, each with a tick box that completes it and a row that opens the
 * Task editor, or an empty state with a way to add one. It waits for the first sync while no Task List has
 * arrived. A failed complete shows in a Toast.
 */
export function TasksModule() {
  const tasks = useTasks();
  const { t } = useI18n();
  const { space } = useTheme();
  const [editing, setEditing] = useState<string>();
  const [creating, setCreating] = useState(false);
  const toast = useToast();
  const editedTask = tasks.tasks.find((x) => x.id === editing);

  if (tasks.lists.length === 0)
    return <LoadingState testID="tasks-waiting" label={t('tasks.waiting')} />;

  return (
    <View style={{ gap: space.xs }}>
      {tasks.views.today.length === 0 ? (
        <View style={{ alignItems: 'center' }}>
          <EmptyState
            testID="tasks-empty"
            title={t('tasks.nothingToday')}
            body={t('tasks.nothingTodayBody')}
          />
          <Button
            kind="ghost"
            title={t('tasks.addATask')}
            onPress={() => setCreating(true)}
            testID="tasks-empty-add"
          />
        </View>
      ) : (
        tasks.views.today.map((task) => (
          <ModuleTaskRow
            key={task.id}
            task={task}
            subtasks={tasks.subtasksFor(task.id)}
            onToggle={() =>
              tasks.completeTask(task.id).catch((err: unknown) =>
                toast.show({
                  message: t('tasks.writeFailed', { reason: message(err) }),
                }),
              )
            }
            onOpen={() => setEditing(task.id)}
          />
        ))
      )}
      {editedTask ? (
        <TaskEditor
          key={editedTask.id}
          tasks={tasks}
          task={editedTask}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
      {creating ? (
        <TaskEditor
          tasks={tasks}
          create={{ listId: tasks.defaultListId, dueDate: tasks.today }}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </View>
  );
}

/** One of today's Tasks: its tick box, its title and meta line (opening the editor) and a priority badge. */
function ModuleTaskRow({
  task,
  subtasks,
  onToggle,
  onOpen,
}: {
  task: TaskRecord;
  subtasks: { completed: number | null }[];
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const { handlers, ring } = useFocusRing();
  const title = task.title ?? '';
  const time = wallClock(task.due_time, format);
  const freq = ruleFreq(task.recurrence);
  const done = subtasks.filter((s) => s.completed).length;
  const meta = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {time ? (
        <Text variant="caption" tone="textMuted">
          {time}
        </Text>
      ) : null}
      {freq !== 'none' ? (
        <View
          testID={`task-recurring-${title}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
        >
          <Icon name="repeat" tone="textMuted" />
          <Text variant="caption" tone="textMuted">
            {t(FREQ_KEY[freq])}
          </Text>
        </View>
      ) : null}
      {subtasks.length > 0 ? (
        <Text variant="caption" tone="textMuted">
          {t('tasks.subtaskCount', {
            done: format.number(done),
            total: format.number(subtasks.length),
          })}
        </Text>
      ) : null}
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Checkbox
        hideLabel
        testID={`task-checkbox-${title}`}
        label={t('tasks.done', { title })}
        value={false}
        onValueChange={onToggle}
      />
      <Pressable
        testID={`task-row-${title}`}
        role="button"
        onPress={onOpen}
        {...handlers}
        style={{ flex: 1, ...ring }}
      >
        <Text numberOfLines={1}>{title}</Text>
        {meta}
      </Pressable>
      <PriorityBadge
        priority={task.priority}
        testID={`task-priority-${title}`}
      />
    </View>
  );
}

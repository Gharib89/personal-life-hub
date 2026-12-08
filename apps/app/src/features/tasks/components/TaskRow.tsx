import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Badge, Checkbox, ListRow, useTheme } from '../../../core/ui';
import type { SubtaskRecord, TaskRecord } from '../model';

/**
 * One Task: a tick box that completes or reopens it, and a row that opens it in the editor. The row shows its
 * due date and time, a Recurring Task's repeat, a non-normal priority and the Subtasks done.
 */
export function TaskRow({
  task,
  subtasks,
  onToggle,
  onOpen,
}: {
  task: TaskRecord;
  subtasks: SubtaskRecord[];
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const title = task.title ?? '';
  const date = task.due_date ? format.day(task.due_date) : '';
  // A wall-clock time, written with the User's digits; it names no instant, so no zone applies to it.
  const [hours, minutes] = (task.due_time ?? '').split(':').map(Number);
  const pad = (n: number) => format.number(n, { minimumIntegerDigits: 2 });
  const time =
    task.due_time && !Number.isNaN(hours) && !Number.isNaN(minutes)
      ? `${pad(hours)}:${pad(minutes)}`
      : '';
  const due = date && time ? t('tasks.dueAt', { date, time }) : date;
  const done = subtasks.filter((s) => s.completed).length;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Checkbox
        hideLabel
        testID={`task-checkbox-${title}`}
        label={t('tasks.done', { title })}
        value={Boolean(task.completed_at)}
        onValueChange={onToggle}
      />
      <View style={{ flex: 1 }}>
        <ListRow
          testID={`task-row-${title}`}
          title={title}
          subtitle={due}
          onPress={onOpen}
          trailing={
            <View style={{ flexDirection: 'row', gap: space.xs }}>
              {task.recurrence ? (
                <Badge
                  testID={`task-recurring-${title}`}
                  tone="accent"
                  label={t('tasks.repeats')}
                />
              ) : null}
              {task.priority === 'high' || task.priority === 'low' ? (
                <Badge
                  tone={task.priority === 'high' ? 'signal' : 'neutral'}
                  label={t(
                    task.priority === 'high'
                      ? 'tasks.priorityHigh'
                      : 'tasks.priorityLow',
                  )}
                />
              ) : null}
              {subtasks.length > 0 ? (
                <Badge
                  label={t('tasks.subtaskCount', {
                    done: format.number(done),
                    total: format.number(subtasks.length),
                  })}
                />
              ) : null}
            </View>
          }
        />
      </View>
    </View>
  );
}

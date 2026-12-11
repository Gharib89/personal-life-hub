import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import {
  Badge,
  Checkbox,
  Icon,
  Text,
  useFocusRing,
  useTheme,
} from '../../../core/ui';
import type { IconName, Palette } from '../../../core/ui';
import { FREQ_KEY, PRIORITY_KEY, ruleFreq, wallClock } from '../model';
import type { SubtaskRecord, TaskRecord } from '../model';

/**
 * One Task in the Tasks screen's list: a tick box that completes or reopens it, then its title over a meta line,
 * which opens it in the editor. The meta line shows, in order: when it is due (the time alone on `today`, which every
 * view compares with, else the short date, in `danger` with an alert glyph once it is overdue), a Recurring Task's repeat, a priority
 * other than Normal, the Subtasks done and, given `listName`, the Task List it is in. A completed Task's title is
 * struck through, and the Task open in the editor is `selected`.
 */
export function TaskRow({
  task,
  subtasks,
  today,
  listName,
  selected,
  divider,
  onToggle,
  onOpen,
}: {
  task: TaskRecord;
  subtasks: SubtaskRecord[];
  /** The User's day (YYYY-MM-DD): a Task due on it shows its time alone, and an open one due before it is overdue. */
  today: string;
  listName?: string;
  selected?: boolean;
  divider?: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { t, format } = useI18n();
  const { colors, space, radius, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  const title = task.title ?? '';
  const done = Boolean(task.completed_at);
  const time = wallClock(task.due_time, format);
  const date =
    task.due_date && task.due_date !== today
      ? format.dayShort(task.due_date)
      : '';
  const due = date && time ? t('tasks.dueAt', { date, time }) : date || time;
  const overdue = !done && Boolean(task.due_date) && task.due_date! < today;
  const freq = ruleFreq(task.recurrence);
  const ticked = subtasks.filter((s) => s.completed).length;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: control.height,
        paddingVertical: space.sm,
        borderBottomWidth: divider && !selected ? control.hairline : 0,
        borderBottomColor: colors.border,
        ...(selected
          ? {
              backgroundColor: colors.accentSoft,
              marginHorizontal: -space.sm,
              paddingHorizontal: space.sm,
              borderRadius: radius.md,
            }
          : null),
      }}
    >
      <Checkbox
        hideLabel
        testID={`task-checkbox-${title}`}
        label={t('tasks.done', { title })}
        value={done}
        onValueChange={onToggle}
      />
      <Pressable
        testID={`task-row-${title}`}
        role="button"
        onPress={onOpen}
        {...handlers}
        style={{ flex: 1, minWidth: 0, ...ring }}
      >
        <Text
          tone={done ? 'textMuted' : 'text'}
          style={done ? { textDecorationLine: 'line-through' } : undefined}
        >
          {title}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: space.sm,
            rowGap: control.tasks.lineGap,
          }}
        >
          {due ? (
            <Meta
              icon={overdue ? 'alert' : undefined}
              tone={overdue ? 'danger' : 'textMuted'}
              testID={overdue ? `task-overdue-${title}` : undefined}
            >
              {due}
            </Meta>
          ) : null}
          {freq !== 'none' ? (
            <Meta icon="repeat" testID={`task-recurring-${title}`}>
              {t(FREQ_KEY[freq])}
            </Meta>
          ) : null}
          <PriorityBadge
            priority={task.priority}
            testID={`task-priority-${title}`}
          />
          {subtasks.length > 0 ? (
            <Meta icon="check">
              {t('tasks.subtaskCount', {
                done: format.number(ticked),
                total: format.number(subtasks.length),
              })}
            </Meta>
          ) : null}
          {listName ? <Meta icon="tasks">{listName}</Meta> : null}
        </View>
      </Pressable>
    </View>
  );
}

// One item of a row's meta line: an optional 14 px glyph before a caption, both in `tone`. The test id sits on the
// caption, so it reads the words alone.
function Meta({
  icon,
  tone = 'textMuted',
  testID,
  children,
}: {
  icon?: IconName;
  tone?: keyof Palette;
  testID?: string;
  children: ReactNode;
}) {
  const { space, control } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      {icon ? (
        <Icon name={icon} tone={tone} size={control.tasks.metaIcon} />
      ) : null}
      <Text variant="caption" tone={tone} testID={testID}>
        {children}
      </Text>
    </View>
  );
}

/** A high or low priority's badge; a normal priority shows none. */
export function PriorityBadge({
  priority,
  testID,
}: {
  priority: TaskRecord['priority'];
  testID?: string;
}) {
  const { t } = useI18n();
  if (priority !== 'high' && priority !== 'low') return null;
  return (
    <Badge
      testID={testID}
      tone={priority === 'high' ? 'signal' : 'neutral'}
      label={t(PRIORITY_KEY[priority])}
    />
  );
}

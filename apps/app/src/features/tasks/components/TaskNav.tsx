import { Pressable, View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import {
  Badge,
  Button,
  Icon,
  Text,
  useFocusRing,
  useTheme,
} from '../../../core/ui';
import type { IconName } from '../../../core/ui';
import type { Tasks } from '../hooks/useTasks';
import { TASK_VIEWS, VIEW_KEY } from '../model';
import type { TaskView } from '../model';

const VIEW_ICON: Record<TaskView, IconName> = {
  today: 'sun',
  overdue: 'alert',
  completed: 'check',
};

/**
 * The Tasks screen's views and Task Lists: Today, Overdue and Completed, each open view with its count, then each
 * Task List with its open Tasks' count and the Default Task List marked, then New Task List. `selected` is a view's
 * key or a Task List's id. It sits beside the list from 1024 px and in the header switcher's Sheet below that.
 */
export function TaskNav({
  tasks,
  selected,
  onSelect,
  onNewList,
}: {
  tasks: Tasks;
  selected: string;
  onSelect: (key: string) => void;
  onNewList: () => void;
}) {
  const { t, format } = useI18n();
  const { space, control } = useTheme();
  const count = (n: number) => format.number(n);
  return (
    <View style={{ gap: control.settings.listGap }}>
      <SectionLabel first label={t('tasks.views')} />
      {TASK_VIEWS.map((view) => (
        <NavLink
          key={view}
          testID={`tasks-view-${view}`}
          icon={VIEW_ICON[view]}
          label={t(VIEW_KEY[view])}
          count={
            view === 'completed' ? undefined : count(tasks.views[view].length)
          }
          current={selected === view}
          onPress={() => onSelect(view)}
        />
      ))}
      <SectionLabel label={t('tasks.taskLists')} />
      {tasks.lists.map((list) => (
        <NavLink
          key={list.id}
          testID={`task-list-item-${list.name}`}
          icon="tasks"
          label={list.name ?? ''}
          badge={
            list.id === tasks.defaultListId ? t('tasks.defaultList') : undefined
          }
          count={count(
            tasks.views.open.filter((x) => x.task_list_id === list.id).length,
          )}
          current={selected === list.id}
          onPress={() => onSelect(list.id)}
        />
      ))}
      <View style={{ paddingHorizontal: space.sm }}>
        <Button
          testID="task-list-new"
          kind="ghost"
          icon="plus"
          align="start"
          title={t('tasks.newList')}
          onPress={onNewList}
        />
      </View>
    </View>
  );
}

// A group's caption: `space.md` above it, except the first.
function SectionLabel({ label, first }: { label: string; first?: boolean }) {
  const { space } = useTheme();
  return (
    <Text
      variant="caption"
      weight="bold"
      tone="textMuted"
      role="heading"
      style={{
        paddingTop: first ? 0 : space.md,
        paddingBottom: space.xs,
        paddingHorizontal: space.sm,
      }}
    >
      {label}
    </Text>
  );
}

// One view or Task List, in the look of the SettingsLayout's list: the current one in `onAccentSoft` on
// `accentSoft`, its count at the end in `textMuted`.
function NavLink({
  icon,
  label,
  badge,
  count,
  current,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  badge?: string;
  count?: string;
  current: boolean;
  onPress: () => void;
  testID: string;
}) {
  const { colors, space, radius, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-current={current ? 'page' : undefined}
      onPress={onPress}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          minHeight: control.height,
          paddingVertical: space.xs,
          paddingHorizontal: space.sm,
          borderRadius: radius.md,
          backgroundColor: current ? colors.accentSoft : 'transparent',
          ...ring,
          opacity: pressed ? opacity.pressed : hovered ? opacity.hovered : 1,
        };
      }}
    >
      <Icon name={icon} tone={current ? 'onAccentSoft' : 'textMuted'} />
      <Text
        tone={current ? 'onAccentSoft' : 'text'}
        weight={current ? 'medium' : undefined}
        numberOfLines={1}
        style={{ flexShrink: 1 }}
      >
        {label}
      </Text>
      {badge ? <Badge label={badge} /> : null}
      <Text
        variant="caption"
        tone="textMuted"
        style={{ marginStart: 'auto', paddingStart: space.xs }}
      >
        {count ?? ''}
      </Text>
    </Pressable>
  );
}

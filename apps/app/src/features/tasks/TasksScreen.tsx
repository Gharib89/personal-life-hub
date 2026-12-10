import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Banner,
  Button,
  EmptyState,
  Icon,
  LoadingState,
  QuickAdd,
  Screen,
  Sheet,
  Text,
  message,
  useFocusRing,
  useGridColumns,
  useTheme,
} from '../../core/ui';
import { NameDialog, TaskListOptions } from './components/TaskListOptions';
import { TaskEditor } from './components/TaskEditor';
import { TaskNav } from './components/TaskNav';
import { TaskRow } from './components/TaskRow';
import { useTasks } from './hooks/useTasks';
import { TASK_VIEWS, VIEW_KEY } from './model';
import type { TaskView } from './model';

/**
 * The Tasks screen (DESIGN.md, Tasks screen): the views (Today, Overdue, Completed) and the Task Lists, beside the
 * list from 1024 px and in a header switcher's Sheet below that; the selected one's title, count and, for a Task
 * List, its options; quick add; its Tasks; and the Task editor, which from 1024 px is a side panel beside the list
 * and below that a full-height sheet. A Task List's completed Tasks stay folded under Show completed.
 */
export default function TasksScreen() {
  const tasks = useTasks();
  const { t, format } = useI18n();
  const { space, control } = useTheme();
  const wide = useGridColumns() === 4;
  // A view's key, or the id of the Task List selected.
  const [selected, setSelected] = useState<string>('today');
  const [switching, setSwitching] = useState(false);
  const [naming, setNaming] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [failed, setFailed] = useState<string>();

  // A write that fails locally is shown, never swallowed.
  const run = (write: Promise<unknown>) => {
    setFailed(undefined);
    write.catch((err: unknown) => setFailed(message(err)));
  };

  const list = tasks.lists.find((l) => l.id === selected);
  // A selected Task List can leave the device (a sync checkpoint drops a rejected or removed row): show Today.
  const view: TaskView = (TASK_VIEWS as readonly string[]).includes(selected)
    ? (selected as TaskView)
    : 'today';
  const inList = (x: { task_list_id: string | null }) =>
    x.task_list_id === list?.id;
  const open = list ? tasks.views.open.filter(inList) : tasks.views[view];
  const done = list ? tasks.views.completed.filter(inList) : [];
  const shown = showDone ? [...open, ...done] : open;
  const names = new Map(tasks.lists.map((l) => [l.id, l.name ?? '']));
  const editedTask = tasks.tasks.find((x) => x.id === editing);
  // Where a quick-added Task goes: the selected Task List, else the Default Task List, unknown until the
  // Preferences have arrived.
  const target = list?.id ?? tasks.defaultListId;

  const choose = (key: string) => {
    setSelected(key);
    setShowDone(false);
    setSwitching(false);
  };

  // A Task quick-added in Today is due today, so it shows where it was added; in a Task List it is filed there
  // with no date; in another view it goes to the Default Task List.
  const addTask = (title: string) => {
    if (!target) return;
    run(
      tasks.createTask(target, {
        title,
        ...(!list && view === 'today' ? { due_date: tasks.today } : {}),
      }),
    );
  };

  const count = format.number(list ? open.length : tasks.views[view].length);
  const heading = list ? (list.name ?? '') : t(VIEW_KEY[view]);
  const caption = list
    ? t('tasks.listOpen', { count })
    : view === 'today'
      ? t('tasks.dayOpen', { date: format.day(tasks.today), count })
      : t(view === 'completed' ? 'tasks.completedCount' : 'tasks.openCount', {
          count,
        });

  const nav = (
    <TaskNav
      tasks={tasks}
      selected={list?.id ?? view}
      onSelect={choose}
      onNewList={() => {
        setSwitching(false);
        setNaming(true);
      }}
    />
  );

  const body =
    tasks.lists.length === 0 ? (
      <LoadingState testID="tasks-waiting" label={t('tasks.waiting')} />
    ) : shown.length === 0 ? (
      <EmptyState
        testID="tasks-empty"
        title={t('tasks.emptyTitle')}
        body={t('tasks.emptyBody')}
      />
    ) : (
      <View>
        {shown.map((x, i) => (
          <TaskRow
            key={x.id}
            task={x}
            subtasks={tasks.subtasksFor(x.id)}
            today={tasks.today}
            listName={list ? undefined : names.get(x.task_list_id ?? '')}
            selected={x.id === editing}
            divider={i < shown.length - 1}
            onToggle={() =>
              run(
                x.completed_at
                  ? tasks.uncompleteTask(x.id)
                  : tasks.completeTask(x.id),
              )
            }
            onOpen={() => setEditing(x.id)}
          />
        ))}
      </View>
    );

  const main = (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        maxWidth: control.tasks.listMaxWidth,
        gap: space.md,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space.sm,
        }}
      >
        <View style={{ flexShrink: 1, gap: control.tasks.lineGap }}>
          {wide ? (
            <Text variant="title" role="heading" aria-level={1}>
              {heading}
            </Text>
          ) : (
            <Switcher
              title={heading}
              label={t('tasks.chooseView')}
              onPress={() => setSwitching(true)}
            />
          )}
          <Text variant="caption" tone="textMuted" testID="tasks-caption">
            {caption}
          </Text>
        </View>
        {list ? (
          <TaskListOptions key={list.id} tasks={tasks} list={list} run={run} />
        ) : null}
      </View>
      <QuickAdd
        testID="task-quick-add"
        label={
          list
            ? t('tasks.quickAddTo', { list: list.name ?? '' })
            : t('tasks.quickAdd')
        }
        onAdd={addTask}
        disabled={!target}
      />
      {failed ? (
        <Banner tone="error" testID="tasks-failed">
          {t('tasks.writeFailed', { reason: failed })}
        </Banner>
      ) : null}
      {body}
      {done.length > 0 ? (
        <Button
          testID="tasks-show-completed"
          kind="ghost"
          icon="chevronDown"
          align="start"
          title={
            showDone
              ? t('tasks.hideCompleted')
              : t('tasks.showCompleted', { count: format.number(done.length) })
          }
          expanded={showDone}
          onPress={() => setShowDone((on) => !on)}
        />
      ) : null}
    </View>
  );

  const screen = (
    <Screen>
      {wide ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: space.xl,
          }}
        >
          <View
            role="navigation"
            aria-label={t('tasks.chooseView')}
            style={{ width: control.tasks.navWidth }}
          >
            {nav}
          </View>
          {main}
        </View>
      ) : (
        main
      )}
      {wide ? null : (
        <Sheet
          visible={switching}
          title={t('tasks.chooseView')}
          closeLabel={t('tasks.close')}
          onClose={() => setSwitching(false)}
        >
          {nav}
        </Sheet>
      )}
      {naming ? (
        <NameDialog
          title={t('tasks.newList')}
          primary={t('tasks.create')}
          onSave={(name) =>
            run(
              tasks.createTaskList(
                name,
                Math.max(-1, ...tasks.lists.map((l) => l.position ?? 0)) + 1,
              ),
            )
          }
          onClose={() => setNaming(false)}
        />
      ) : null}
    </Screen>
  );
  const editor = editedTask ? (
    <TaskEditor
      key={editedTask.id}
      tasks={tasks}
      task={editedTask}
      docked={wide}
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

// Below 1024 px the header's title is a button that opens the views and Task Lists in a Sheet: the selected one's
// name in `title` and a chevron, `space.sm` of padding hung outside the column's edge so the text lines up with it.
function Switcher({
  title,
  label,
  onPress,
}: {
  title: string;
  label: string;
  onPress: () => void;
}) {
  const { space, radius, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID="tasks-switcher"
      role="button"
      aria-haspopup="dialog"
      aria-label={`${title}, ${label}`}
      onPress={onPress}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: space.xs,
          minHeight: control.height,
          marginStart: -space.sm,
          paddingHorizontal: space.sm,
          borderRadius: radius.md,
          ...ring,
          opacity: pressed ? opacity.pressed : hovered ? opacity.hovered : 1,
        };
      }}
    >
      <Text variant="title">{title}</Text>
      <Icon name="chevronDown" />
    </Pressable>
  );
}

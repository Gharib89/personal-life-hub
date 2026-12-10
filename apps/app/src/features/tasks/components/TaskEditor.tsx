import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../../core/i18n';
import {
  ActionBar,
  Button,
  Checkbox,
  DatePicker,
  Field,
  Labelled,
  SaveStatus,
  SegmentedTabs,
  Select,
  Text,
  TimePicker,
  ToastLayer,
  message,
  useDirProps,
  useGridColumns,
  useTheme,
  useToast,
} from '../../../core/ui';
import { useTasks } from '../hooks/useTasks';
import type { Tasks } from '../hooks/useTasks';
import {
  FREQ_KEY,
  PRIORITIES,
  PRIORITY_KEY,
  ruleFor,
  ruleFreq,
  ruleInterval,
} from '../model';
import type { Priority, RuleFreq, TaskRecord } from '../model';

const FREQS: RuleFreq[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

// The unit after the Every number, singular and plural, by frequency.
const UNIT_KEY = {
  daily: ['tasks.unitDay', 'tasks.unitDays'],
  weekly: ['tasks.unitWeek', 'tasks.unitWeeks'],
  monthly: ['tasks.unitMonth', 'tasks.unitMonths'],
  yearly: ['tasks.unitYear', 'tasks.unitYears'],
} as const;

/**
 * The editor for one Task: its fields, the Task List it is in, and its Subtasks, with Cancel and Save in an
 * ActionBar at its foot. Save writes the fields and the move; a Subtask is written as soon as it is added,
 * ticked or removed. A screen keys it by the Task, so opening another Task starts a fresh draft. A time and a repeat need a
 * due date, so they show only with one. A failed write shows a Toast with Try again, and a failed Save also shows
 * Not saved beside the actions until a Save succeeds; the editor stays open.
 *
 * It is a full-height sheet over a scrim, or, with `docked`, a side panel drawn in place for the Tasks screen to
 * lay beside its list. With `create` instead of `task` it is the editor for a new Task, starting in that Task List
 * (the Default one, which may not have arrived yet) and due that day; Save creates it, and Subtasks wait until it
 * exists. It needs the `ToastProvider` the root layout mounts; the full-height sheet's `ToastLayer` draws its Toasts
 * over the sheet.
 */
export function TaskEditor(props: TaskEditorProps) {
  const { t } = useI18n();
  const heading = t(props.task ? 'tasks.editTask' : 'tasks.newTask');
  return props.docked ? (
    <SidePanel title={heading}>
      <EditorPanel {...props} heading={heading} />
    </SidePanel>
  ) : (
    <FullSheet title={heading} onClose={props.onClose}>
      <EditorPanel {...props} heading={heading} />
    </FullSheet>
  );
}

type TaskEditorProps = {
  tasks: Tasks;
  /** Draws the editor as a side panel in place, not in a Modal. Without it, a full-height sheet. */
  docked?: boolean;
  onClose: () => void;
} & (
  | { /** The Task to edit. */ task: TaskRecord; create?: never }
  | {
      task?: never;
      /** A new Task's starting Task List and due date. */
      create: { listId?: string; dueDate: string };
    }
);

function EditorPanel({
  tasks,
  task,
  create,
  docked,
  onClose,
  heading,
}: TaskEditorProps & { heading: string }) {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const toast = useToast();
  const phone = useGridColumns() === 1;
  const [title, setTitle] = useState(task?.title ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [dueDate, setDueDate] = useState(
    task?.due_date ?? create?.dueDate ?? '',
  );
  const [dueTime, setDueTime] = useState((task?.due_time ?? '').slice(0, 5));
  const [priority, setPriority] = useState(task?.priority ?? 'normal');
  const [freq, setFreq] = useState(ruleFreq(task?.recurrence ?? null));
  const [interval, setInterval] = useState(
    String(ruleInterval(task?.recurrence ?? null)),
  );
  // Unpicked, a new Task follows the Default Task List, which may arrive after the editor opens.
  const [picked, setPicked] = useState(task?.task_list_id);
  const listId = picked ?? create?.listId ?? '';
  const [subtask, setSubtask] = useState('');
  // The Save that last failed, kept to retry it: set while Not saved shows.
  const [failedSave, setFailedSave] = useState<() => Promise<void>>();
  const [badInterval, setBadInterval] = useState(false);

  const subtasks = task ? tasks.subtasksFor(task.id) : [];
  const done = subtasks.filter((s) => s.completed).length;
  const dated = dueDate !== '';

  // Runs a Subtask write; a failure is a Toast whose Try again runs the same write again.
  const attempt = (write: () => Promise<unknown>): Promise<unknown> =>
    write().catch((err: unknown) =>
      toast.show({
        message: t('tasks.saveFailed', { reason: message(err) }),
        action: {
          label: t('feedback.tryAgain'),
          onPress: () => void attempt(write),
        },
      }),
    );

  const addSubtask = () => {
    const next = subtask.trim();
    if (!next || !task) return;
    void attempt(() => tasks.createSubtask(task.id, next, subtasks.length));
    setSubtask('');
  };

  // Each Save takes the next turn; a later Save or closing the editor ends it, so a docked editor's Toast, which
  // outlives it, cannot retry an older draft over a newer one or create a new Task twice.
  const turn = useRef(0);
  useEffect(
    () => () => {
      turn.current += 1;
    },
    [],
  );

  // Runs one Save's writes and closes; a failure is a Toast and Not saved, and Try again in either runs it again.
  const commit = async (write: () => Promise<void>): Promise<void> => {
    const mine = ++turn.current;
    try {
      await write();
    } catch (err: unknown) {
      if (mine !== turn.current) return;
      const retry = () =>
        mine === turn.current ? commit(write) : Promise.resolve();
      setFailedSave(() => retry);
      toast.show({
        message: t('tasks.saveFailed', { reason: message(err) }),
        action: { label: t('feedback.tryAgain'), onPress: () => void retry() },
      });
      return;
    }
    onClose();
  };

  function save() {
    const every = Number(interval);
    if (dated && freq !== 'none' && !(Number.isInteger(every) && every >= 1))
      return setBadInterval(true);
    // A rule is rewritten only when its frequency or interval was edited, so one made elsewhere stays as it is.
    const edited =
      freq !== ruleFreq(task?.recurrence ?? null) ||
      every !== ruleInterval(task?.recurrence ?? null);
    const fields = {
      title: title.trim(),
      notes,
      due_date: dated ? dueDate : null,
      due_time: dated && dueTime ? dueTime : null,
      priority: priority as Priority,
      recurrence: !dated
        ? null
        : edited
          ? ruleFor(freq, every)
          : (task?.recurrence ?? null),
    };
    return commit(async () => {
      if (!task) await tasks.createTask(listId, fields);
      else {
        await tasks.updateTask(task.id, fields);
        if (listId && listId !== task.task_list_id)
          await tasks.moveTask(task.id, listId);
      }
    });
  }

  const unit =
    freq === 'none'
      ? undefined
      : t(UNIT_KEY[freq][interval.trim() === '1' ? 0 : 1]);

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingTop: space.sm,
          paddingEnd: space.sm,
          paddingBottom: space.sm,
          paddingStart: space.lg,
        }}
      >
        <Text variant="title" role="heading" style={{ flex: 1 }}>
          {heading}
        </Text>
        <Button
          testID="task-editor-close"
          kind="ghost"
          icon="close"
          iconOnly
          title={t('tasks.close')}
          onPress={onClose}
        />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingBottom: space.lg,
          gap: space.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Field
          testID="task-editor-title"
          label={t('tasks.fieldTitle')}
          value={title}
          onChangeText={setTitle}
          autoCapitalize="sentences"
        />
        <Field
          testID="task-editor-notes"
          label={t('tasks.fieldNotes')}
          value={notes}
          onChangeText={setNotes}
          multiline
        />
        <TwoColumns>
          <DatePicker
            testID="task-editor-due-date"
            label={t('tasks.dueDate')}
            value={dueDate || null}
            onChange={(v) => setDueDate(v ?? '')}
          />
          {dated ? (
            <TimePicker
              testID="task-editor-due-time"
              label={t('tasks.dueTime')}
              value={dueTime || null}
              onChange={(v) => setDueTime(v ?? '')}
            />
          ) : null}
        </TwoColumns>
        <Labelled label={t('tasks.priority')}>
          <SegmentedTabs
            fill
            testID="task-editor-priority"
            label={t('tasks.priority')}
            value={priority}
            options={PRIORITIES.map((p) => ({
              value: p,
              label: t(PRIORITY_KEY[p]),
            }))}
            onChange={(v) => setPriority(v as Priority)}
          />
        </Labelled>
        {dated ? (
          <TwoColumns>
            <Select
              testID="task-editor-repeat"
              label={t('tasks.repeat')}
              icon="repeat"
              value={freq}
              options={FREQS.map((f) => ({ value: f, label: t(FREQ_KEY[f]) }))}
              // Select answers with one of the option values above, all frequencies.
              onChange={(v) => setFreq(v as RuleFreq)}
            />
            {unit ? (
              <Field
                testID="task-editor-interval"
                label={t('tasks.interval')}
                value={interval}
                onChangeText={(v) => {
                  setInterval(v);
                  setBadInterval(false);
                }}
                keyboardType="number-pad"
                suffix={unit}
                error={badInterval ? t('tasks.invalidInterval') : undefined}
              />
            ) : null}
          </TwoColumns>
        ) : null}
        <Select
          testID="task-editor-list"
          label={t('tasks.taskList')}
          icon="tasks"
          value={listId}
          options={tasks.lists.map((l) => ({
            value: l.id,
            label: l.name ?? '',
          }))}
          onChange={setPicked}
        />
        {task ? (
          <View>
            <Text variant="caption" weight="medium" tone="textMuted">
              {subtasks.length > 0
                ? t('tasks.subtasksCount', {
                    done: format.number(done),
                    total: format.number(subtasks.length),
                  })
                : t('tasks.subtasks')}
            </Text>
            {subtasks.map((s, i) => (
              <SubtaskRow
                key={s.id}
                last={i === subtasks.length - 1}
                title={s.title ?? ''}
                done={Boolean(s.completed)}
                onToggle={(next) =>
                  void attempt(() => tasks.setSubtaskCompleted(s.id, next))
                }
                onRemove={() => void attempt(() => tasks.deleteSubtask(s.id))}
              />
            ))}
            <View style={{ paddingTop: space.sm }}>
              <Field
                testID="subtask-new"
                label={t('tasks.newSubtask')}
                hideLabel
                icon="plus"
                placeholder={t('tasks.newSubtask')}
                value={subtask}
                onChangeText={setSubtask}
                onSubmitEditing={addSubtask}
                autoCapitalize="sentences"
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
      <SafeAreaFoot docked={docked}>
        <ActionBar
          fill={phone}
          primary={
            <Button
              testID="task-editor-save"
              title={t('tasks.save')}
              onPress={save}
              disabled={!title.trim() || (!task && !listId)}
            />
          }
        >
          {failedSave ? (
            <View style={phone ? { flexBasis: '100%' } : { marginEnd: 'auto' }}>
              <SaveStatus state="failed" onRetry={failedSave} />
            </View>
          ) : null}
          <Button
            testID="task-editor-cancel"
            kind="secondary"
            title={t('tasks.cancel')}
            onPress={onClose}
          />
        </ActionBar>
      </SafeAreaFoot>
    </>
  );
}

/** Two equal columns; an empty second one keeps the first from stretching across the row. */
function TwoColumns({ children }: { children: ReactNode[] }) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      <View style={{ flex: 1 }}>{children[0]}</View>
      <View style={{ flex: 1 }}>{children[1]}</View>
    </View>
  );
}

/**
 * One Subtask: a tick box named by its title, which reads muted and struck through once done, and a Remove button
 * at the row's end.
 */
function SubtaskRow({
  title,
  done,
  last,
  onToggle,
  onRemove,
}: {
  title: string;
  done: boolean;
  last: boolean;
  onToggle: (done: boolean) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const { colors, space, control } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: control.height,
        borderBottomWidth: last ? 0 : control.hairline,
        borderBottomColor: colors.border,
      }}
    >
      <Checkbox
        hideLabel
        testID={`subtask-checkbox-${title}`}
        label={title}
        value={done}
        onValueChange={onToggle}
      />
      <Text
        tone={done ? 'textMuted' : 'text'}
        style={{
          flex: 1,
          textDecorationLine: done ? 'line-through' : 'none',
        }}
      >
        {title}
      </Text>
      <Button
        testID={`subtask-remove-${title}`}
        kind="ghost"
        icon="close"
        iconOnly
        title={t('tasks.removeSubtask', { title })}
        onPress={onRemove}
      />
    </View>
  );
}

/** Keeps the foot of a sheet clear of the gesture bar; a docked panel sits inside the screen and needs none. */
function SafeAreaFoot({
  docked,
  children,
}: {
  docked?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        paddingBottom: docked ? 0 : bottom,
      }}
    >
      {children}
    </View>
  );
}

/**
 * The full-height sheet: a Modal over the scrim, its panel inset `space.lg` from the top (and the safe area) to the
 * bottom, no wider than a Sheet, with the keyboard making room as the kit Sheet's does.
 */
function FullSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors, scrim, space, radius, control } = useTheme();
  const { top } = useSafeAreaInsets();
  const dirProps = useDirProps();
  const corner = radius.lg + space.xs;
  return (
    <Modal
      visible
      transparent
      animationType="slide"
      aria-label={title}
      onRequestClose={onClose}
    >
      <View {...dirProps} style={{ flex: 1 }}>
        <ToastLayer>
          <KeyboardAvoidingView
            behavior="padding"
            style={{
              flex: 1,
              alignItems: 'center',
              paddingTop: top + space.lg,
              backgroundColor: scrim,
            }}
          >
            <View
              role="dialog"
              aria-label={title}
              style={{
                flex: 1,
                width: '100%',
                maxWidth: control.sheetMaxWidth,
                backgroundColor: colors.surface,
                borderTopStartRadius: corner,
                borderTopEndRadius: corner,
                overflow: 'hidden',
              }}
            >
              {children}
            </View>
          </KeyboardAvoidingView>
        </ToastLayer>
      </View>
    </Modal>
  );
}

/** The side panel: drawn in place at the sheet's width and the parent's full height, a hairline on its start edge. */
function SidePanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { colors, control } = useTheme();
  return (
    <View
      role="dialog"
      aria-label={title}
      style={{
        width: control.sheetMaxWidth,
        backgroundColor: colors.surface,
        borderStartWidth: control.hairline,
        borderStartColor: colors.border,
      }}
    >
      {children}
    </View>
  );
}

/** The editor for a new Task in the Default Task List, due today; it reads Tasks only while it is open. */
export function NewTaskEditor({ onClose }: { onClose: () => void }) {
  const tasks = useTasks();
  return (
    <TaskEditor
      tasks={tasks}
      create={{ listId: tasks.defaultListId, dueDate: tasks.today }}
      onClose={onClose}
    />
  );
}

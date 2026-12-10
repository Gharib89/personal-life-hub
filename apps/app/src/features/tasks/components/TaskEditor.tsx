import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import {
  Banner,
  Button,
  Checkbox,
  Field,
  message,
  Select,
  Sheet,
  Text,
  useTheme,
} from '../../../core/ui';
import { useTasks } from '../hooks/useTasks';
import type { Tasks } from '../hooks/useTasks';
import {
  FREQ_KEY,
  PRIORITIES,
  PRIORITY_KEY,
  isCalendarDate,
  isClockTime,
  ruleFor,
  ruleFreq,
  ruleInterval,
} from '../model';
import type { Priority, RuleFreq, TaskRecord } from '../model';

const FREQS: RuleFreq[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

/**
 * The editor for one Task, in a sheet: its fields, the Task List it is in, and its Subtasks. Save writes the
 * fields and the move; a Subtask is written as soon as it is added or ticked. A screen keys it by the Task, so
 * opening another Task starts a fresh draft. A time and a repeat need a due date, so they show only with one.
 * With `create` instead of `task` it is the editor for a new Task, starting in that Task List (the Default one,
 * which may not have arrived yet) and due that day; Save creates it, and Subtasks wait until it exists.
 */
export function TaskEditor({
  tasks,
  task,
  create,
  onClose,
}: {
  tasks: Tasks;
  onClose: () => void;
} & (
  | { /** The Task to edit. */ task: TaskRecord; create?: never }
  | {
      task?: never;
      /** A new Task's starting Task List and due date. */
      create: { listId?: string; dueDate: string };
    }
)) {
  const { t } = useI18n();
  const { space } = useTheme();
  const { height } = useWindowDimensions();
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
  const [error, setError] = useState<string>();

  const subtasks = task ? tasks.subtasksFor(task.id) : [];
  const dated = dueDate.trim() !== '';
  const failed = (err: unknown) =>
    setError(t('tasks.saveFailed', { reason: message(err) }));

  const addSubtask = () => {
    const next = subtask.trim();
    if (!next || !task) return;
    tasks.createSubtask(task.id, next, subtasks.length).catch(failed);
    setSubtask('');
  };

  async function save() {
    const date = dueDate.trim();
    const time = dueTime.trim();
    const every = Number(interval);
    if (date && !isCalendarDate(date)) return setError(t('tasks.invalidDate'));
    if (date && time && !isClockTime(time))
      return setError(t('tasks.invalidTime'));
    if (date && freq !== 'none' && !(Number.isInteger(every) && every >= 1))
      return setError(t('tasks.invalidInterval'));
    // A rule is rewritten only when its frequency or interval was edited, so one made elsewhere stays as it is.
    const edited =
      freq !== ruleFreq(task?.recurrence ?? null) ||
      every !== ruleInterval(task?.recurrence ?? null);
    const fields = {
      title: title.trim(),
      notes,
      due_date: date || null,
      due_time: date && time ? time : null,
      priority: priority as Priority,
      recurrence: !date
        ? null
        : edited
          ? ruleFor(freq, every)
          : (task?.recurrence ?? null),
    };
    try {
      if (!task) await tasks.createTask(listId, fields);
      else {
        await tasks.updateTask(task.id, fields);
        if (listId && listId !== task.task_list_id)
          await tasks.moveTask(task.id, listId);
      }
    } catch (err: unknown) {
      return failed(err);
    }
    onClose();
  }

  return (
    <Sheet
      visible
      title={t(task ? 'tasks.editTask' : 'tasks.newTask')}
      closeLabel={t('tasks.close')}
      onClose={onClose}
    >
      <ScrollView style={{ maxHeight: height * 0.6 }}>
        <View style={{ gap: space.sm }}>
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
            autoCapitalize="sentences"
            multiline
          />
          <Field
            testID="task-editor-due-date"
            label={t('tasks.dueDate')}
            value={dueDate}
            onChangeText={setDueDate}
          />
          {dated ? (
            <Field
              testID="task-editor-due-time"
              label={t('tasks.dueTime')}
              value={dueTime}
              onChangeText={setDueTime}
            />
          ) : null}
          <Select
            testID="task-editor-priority"
            label={t('tasks.priority')}
            value={priority}
            options={PRIORITIES.map((p) => ({
              value: p,
              label: t(PRIORITY_KEY[p]),
            }))}
            onChange={setPriority}
          />
          {dated ? (
            <Select
              testID="task-editor-repeat"
              label={t('tasks.repeat')}
              value={freq}
              options={FREQS.map((f) => ({ value: f, label: t(FREQ_KEY[f]) }))}
              // Select answers with one of the option values above, all frequencies.
              onChange={(v) => setFreq(v as RuleFreq)}
            />
          ) : null}
          {dated && freq !== 'none' ? (
            <Field
              testID="task-editor-interval"
              label={t('tasks.interval')}
              value={interval}
              onChangeText={setInterval}
              keyboardType="number-pad"
            />
          ) : null}
          <Select
            testID="task-editor-list"
            label={t('tasks.taskList')}
            value={listId}
            options={tasks.lists.map((l) => ({
              value: l.id,
              label: l.name ?? '',
            }))}
            onChange={setPicked}
          />
          {task ? (
            <>
              <Text variant="heading">{t('tasks.subtasks')}</Text>
              {subtasks.map((s) => (
                <Checkbox
                  key={s.id}
                  testID={`subtask-checkbox-${s.title}`}
                  label={s.title ?? ''}
                  value={Boolean(s.completed)}
                  onValueChange={(done) =>
                    tasks.setSubtaskCompleted(s.id, done).catch(failed)
                  }
                />
              ))}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: space.sm,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Field
                    testID="subtask-new"
                    label={t('tasks.newSubtask')}
                    value={subtask}
                    onChangeText={setSubtask}
                    onSubmitEditing={addSubtask}
                    autoCapitalize="sentences"
                  />
                </View>
                <Button
                  testID="subtask-add"
                  kind="secondary"
                  title={t('tasks.add')}
                  onPress={addSubtask}
                  disabled={!subtask.trim()}
                />
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
      {error ? (
        <Banner testID="task-editor-error" tone="error">
          {error}
        </Banner>
      ) : null}
      <Button
        testID="task-editor-save"
        align="start"
        title={t('tasks.save')}
        onPress={save}
        disabled={!title.trim() || (!task && !listId)}
      />
    </Sheet>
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

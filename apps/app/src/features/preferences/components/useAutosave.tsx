import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useI18n, useLanguageSwitch } from '../../../core/i18n';
import type { Language } from '../../../core/i18n';
import { message, SaveStatus, useToast } from '../../../core/ui';
import { toDraft } from '../model';
import type { Draft, PreferencesRecord } from '../model';

type Outcome =
  { state: 'saved' } | { state: 'failed'; retry: () => Promise<void> };

/** The Draft fields a text field edits, saved when the User leaves the field. */
type TextFieldName = 'displayName' | 'timeZone' | 'currency';

/**
 * Each change saves as it is made (DESIGN.md, Save status). A choice or a switch saves at once; a text field keeps
 * its typing in the draft and saves when the User leaves it. The row a save came from shows Saved, the last one
 * only, and a failed save shows a Toast with Try again and leaves Not saved with Try again beside its value until
 * a retry succeeds. The draft holds only what the User changed and has not seen saved, so a field another device
 * changes meanwhile shows that change rather than a value seen earlier.
 */
export function useAutosave(
  prefs: PreferencesRecord,
  save: (edits: Partial<Draft>) => Promise<void>,
) {
  const { t, language: inEffect } = useI18n();
  const toast = useToast();
  const languageSwitch = useLanguageSwitch();
  const [draft, setDraft] = useState<Partial<Draft>>({});
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  // Each row's latest save, so an older one's retry, from its Toast or its row, does nothing once a newer save of
  // the row has run.
  const latest = useRef(new Map<string, number>());
  const lastSaveId = useRef(0);
  // The text each text field is saving, so leaving a field twice before its save lands (Enter, then the blur it
  // causes) saves it once.
  const saving = useRef(new Map<TextFieldName, string>());
  // The language shown is the one the app is in: on mobile a language saved on another device applies only from
  // the next start, so until then choosing it is a switch that reloads.
  const row: Draft = { ...toDraft(prefs), language: inEffect };
  const shown: Draft = { ...row, ...draft };

  const settle = (key: string, outcome: Outcome) =>
    setOutcomes((current) => {
      // Saved shows beside the last save only; every Not saved stays until its retry succeeds.
      const kept = Object.fromEntries(
        Object.entries(current).filter(
          ([k, o]) => k !== key && o.state === 'failed',
        ),
      );
      return { ...kept, [key]: outcome };
    });

  async function attempt(
    key: string,
    write: () => Promise<void>,
    onSaved?: () => unknown,
  ): Promise<void> {
    const id = ++lastSaveId.current;
    latest.current.set(key, id);
    const current = () => latest.current.get(key) === id;
    try {
      await write();
    } catch (err: unknown) {
      if (!current()) return;
      const retry = () =>
        current() ? attempt(key, write, onSaved) : Promise.resolve();
      settle(key, { state: 'failed', retry });
      toast.show({
        message: t('preferences.saveFailed', { reason: message(err) }),
        action: { label: t('feedback.tryAgain'), onPress: () => void retry() },
      });
      return;
    }
    if (current()) settle(key, { state: 'saved' });
    await onSaved?.();
  }

  // Keep anything typed while a write was pending: drop only the fields `edits` wrote, as it wrote them.
  const dropWritten = (edits: Partial<Draft>) =>
    setDraft((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([field, value]) => edits[field as keyof Draft] !== value,
        ),
      ),
    );

  /** Saves `edits` for the row `key`, showing them until the save lands, and keeping them if it fails. */
  function commit(key: string, edits: Partial<Draft>): Promise<void> {
    setDraft((current) => ({ ...current, ...edits }));
    return attempt(
      key,
      () => save(edits),
      () => dropWritten(edits),
    );
  }

  function leave(key: string, field: TextFieldName) {
    const value = draft[field];
    const inFlight = saving.current.get(field);
    if (value === undefined || inFlight === value) return;
    // Typed back to what is saved, with no other text on its way: nothing to save, and a Not saved for the earlier
    // text no longer applies. With other text on its way, saving this puts it back after that lands.
    if (value === row[field] && inFlight === undefined) {
      latest.current.delete(key);
      dropWritten({ [field]: value });
      setOutcomes(({ [key]: _dropped, ...rest }) => rest);
      return;
    }
    saving.current.set(field, value);
    void commit(key, { [field]: value }).finally(() => {
      if (saving.current.get(field) === value) saving.current.delete(field);
    });
  }

  return {
    shown,
    /** A text field's props: its text, typed into the draft and saved when the User leaves it or presses Enter. */
    textField: (key: string, field: TextFieldName) => ({
      testID: key,
      value: shown[field],
      onChangeText: (text: string) =>
        setDraft((current) => ({ ...current, [field]: text })),
      onBlur: () => leave(key, field),
      onSubmitEditing: () => leave(key, field),
    }),
    commit: (key: string, edits: Partial<Draft>) => void commit(key, edits),
    /** A new language: on mobile it asks first, since it reloads the app, and applies only once it is saved. */
    chooseLanguage: async (language: Language) => {
      const switching = language !== inEffect;
      if (switching && !(await languageSwitch.confirm())) return;
      setDraft((current) => ({ ...current, language }));
      await attempt(
        'language',
        () => save({ language }),
        async () => {
          if (switching) await languageSwitch.apply(language);
          setDraft(({ language: _done, ...rest }) => rest);
        },
      );
    },
    /** Runs a save that is not a draft field, such as the AI switch's, under the same Saved and Not saved. */
    run: (key: string, write: () => Promise<void>) => void attempt(key, write),
    /** The row's Save status, if it has one. */
    status: (key: string): ReactNode => {
      const outcome = outcomes[key];
      if (!outcome) return undefined;
      return outcome.state === 'saved' ? (
        <SaveStatus state="saved" />
      ) : (
        <SaveStatus state="failed" onRetry={outcome.retry} />
      );
    },
  };
}

export type Autosave = ReturnType<typeof useAutosave>;

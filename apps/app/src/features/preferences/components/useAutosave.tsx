import { useState } from 'react';
import type { ReactNode } from 'react';
import { useI18n, useLanguageSwitch } from '../../../core/i18n';
import type { Language } from '../../../core/i18n';
import { message, SaveStatus, useToast } from '../../../core/ui';
import { toDraft } from '../model';
import type { Draft, PreferencesRecord } from '../model';

type Outcome =
  { state: 'saved' } | { state: 'failed'; retry: () => Promise<void> };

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
  // The language shown is the one the app is in: on mobile a language saved on another device applies only from
  // the next start, so until then choosing it is a switch that reloads.
  const row: Draft = { ...toDraft(prefs), language: inEffect };
  const shown: Draft = { ...row, ...draft };

  const settle = (key: string, outcome: Outcome) =>
    setOutcomes((current) => {
      // Saved shows beside the last save only; every Not saved stays until its retry succeeds.
      const kept = Object.fromEntries(
        Object.entries(current).filter(([, o]) => o.state === 'failed'),
      );
      return { ...kept, [key]: outcome };
    });

  async function attempt(
    key: string,
    write: () => Promise<void>,
    onSaved?: () => unknown,
  ): Promise<void> {
    try {
      await write();
    } catch (err: unknown) {
      const retry = () => attempt(key, write, onSaved);
      settle(key, { state: 'failed', retry });
      toast.show({
        message: t('preferences.saveFailed', { reason: message(err) }),
        action: { label: t('feedback.tryAgain'), onPress: () => void retry() },
      });
      return;
    }
    settle(key, { state: 'saved' });
    await onSaved?.();
  }

  /** Saves `edits` for the row `key`, showing them until the save lands, and keeping them if it fails. */
  function commit(key: string, edits: Partial<Draft>): Promise<void> {
    setDraft((current) => ({ ...current, ...edits }));
    return attempt(
      key,
      () => save(edits),
      // Keep anything typed while the write was pending: drop only the fields this save wrote, as it wrote them.
      () =>
        setDraft((current) =>
          Object.fromEntries(
            Object.entries(current).filter(
              ([field, value]) => edits[field as keyof Draft] !== value,
            ),
          ),
        ),
    );
  }

  return {
    shown,
    /** A text field's typing, saved by `leave`. */
    type: (edits: Partial<Draft>) =>
      setDraft((current) => ({ ...current, ...edits })),
    /** Saves a text field the User leaves, when its text differs from the row's. */
    leave: (key: string, field: keyof Draft) => {
      const value = draft[field];
      if (value === undefined || value === row[field]) return;
      void commit(key, { [field]: value });
    },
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

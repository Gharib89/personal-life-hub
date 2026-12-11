import { useState } from 'react';
import { useI18n, useLanguageSwitch } from '../../../core/i18n';
import type { Language } from '../../../core/i18n';
import {
  Banner,
  Button,
  Field,
  message,
  Select,
  Switch,
  Text,
} from '../../../core/ui';
import { useCurrencyOption } from '../../rates';
import { toDraft } from '../model';
import type { Draft, PreferencesRecord, TaskListOption } from '../model';

const LANGUAGES: Language[] = ['en', 'ar'];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const ADJUSTMENTS = [-2, -1, 0, 1, 2];

export function PreferencesForm({
  prefs,
  taskLists,
  currencies,
  save,
}: {
  prefs: PreferencesRecord;
  taskLists: TaskListOption[];
  currencies: string[];
  save: (edits: Partial<Draft>) => Promise<void>;
}) {
  const { t, format, language: inEffect } = useI18n();
  const languageSwitch = useLanguageSwitch();
  // The draft holds only the fields the User edited; the rest show the synced row as it changes. Saving only
  // those keeps a field another device changed meanwhile from being written back with the value seen earlier.
  const [draft, setDraft] = useState<Partial<Draft> | null>(null);
  // The language shown is the one the app is in: on mobile a language saved on another device applies only
  // from the next start, so until then choosing it is a switch that reloads.
  const shown = { ...toDraft(prefs), language: inEffect, ...draft };
  const edit = (patch: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  // The Base currency is one the rate table lists, so Rates can convert into it; a saved one the table no
  // longer lists, or one saved before the first snapshot synced, stays offered so the field still shows it.
  const currencyOption = useCurrencyOption();
  const baseCurrencies =
    shown.currency && !currencies.includes(shown.currency)
      ? [...currencies, shown.currency].sort()
      : currencies;

  // A failed save keeps the draft, so pressing Save again retries the same edits.
  const [error, setError] = useState<string | null>(null);

  async function onSave() {
    const saved: Partial<Draft> = draft ?? {};
    const language =
      saved.language !== undefined && saved.language !== inEffect
        ? saved.language
        : null;
    // On mobile a new language reloads the app, so it asks first; a cancelled switch keeps the draft.
    if (language && !(await languageSwitch.confirm())) return;
    setError(null);
    try {
      await save(saved);
    } catch (err: unknown) {
      setError(message(err));
      return;
    }
    if (language) await languageSwitch.apply(language);
    // Keep any edit made while the write was pending: drop only the fields this save wrote, as it wrote them.
    setDraft((current) => {
      const left = Object.entries(current ?? {}).filter(
        ([key, value]) => saved[key as keyof Draft] !== value,
      );
      return left.length > 0 ? Object.fromEntries(left) : null;
    });
  }

  return (
    <>
      <Field
        label={t('preferences.displayName')}
        value={shown.displayName}
        onChangeText={(v) => edit({ displayName: v })}
        autoCapitalize="words"
      />
      <Select
        testID="language"
        label={t('preferences.language')}
        value={shown.language}
        options={LANGUAGES.map((l) => ({
          value: l,
          label: t(`language.${l}`),
        }))}
        // Select answers with one of the option values above, all languages.
        onChange={(v) => edit({ language: v as Language })}
      />
      <Field
        label={t('preferences.timeZone')}
        value={shown.timeZone}
        onChangeText={(v) => edit({ timeZone: v })}
      />
      <Select
        testID="first-day"
        label={t('preferences.firstDay')}
        value={shown.firstDay}
        options={WEEKDAYS.map((d) => ({
          value: String(d),
          label: format.weekday(d),
        }))}
        onChange={(v) => edit({ firstDay: v })}
      />
      <Select
        testID="unit"
        label={t('preferences.unit')}
        value={shown.unit}
        options={[
          { value: 'celsius', label: t('preferences.celsius') },
          { value: 'fahrenheit', label: t('preferences.fahrenheit') },
        ]}
        onChange={(v) => edit({ unit: v })}
      />
      <Select
        testID="base-currency"
        label={t('preferences.currency')}
        search={{ label: t('rates.search'), close: t('rates.close') }}
        value={shown.currency}
        options={baseCurrencies.map(currencyOption)}
        onChange={(v) => edit({ currency: v })}
      />
      <Select
        testID="default-task-list"
        label={t('preferences.defaultTaskList')}
        value={shown.defaultTaskList}
        options={taskLists.map((l) => ({ value: l.id, label: l.name ?? '' }))}
        onChange={(v) => edit({ defaultTaskList: v })}
      />
      <Switch
        testID="hijri"
        label={t('preferences.hijri')}
        value={shown.hijriDisplay}
        onValueChange={(v) => edit({ hijriDisplay: v })}
      />
      {shown.hijriDisplay ? (
        <Select
          testID="hijri-adjustment"
          label={t('preferences.hijriAdjustment')}
          value={shown.hijriAdjustment}
          options={ADJUSTMENTS.map((n) => ({
            value: String(n),
            label: format.number(n, { signDisplay: 'exceptZero' }),
          }))}
          onChange={(v) => edit({ hijriAdjustment: v })}
        />
      ) : null}
      <Button
        testID="save"
        align="start"
        title={t('preferences.save')}
        onPress={onSave}
        disabled={draft === null}
      />
      {error ? (
        <Banner testID="save-error" tone="error">
          {t('preferences.saveFailed', { reason: error })}
        </Banner>
      ) : null}
      <Text variant="caption" tone="textMuted" testID="version">
        {t('preferences.version', { n: format.number(prefs.version ?? 0) })}
      </Text>
    </>
  );
}

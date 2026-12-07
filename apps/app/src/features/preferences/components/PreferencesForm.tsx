import { useState } from 'react';
import { Banner, Button, Field, message, Text } from '../../../core/ui';
import { toDraft } from '../model';
import type { Draft, PreferencesRecord } from '../model';

export function PreferencesForm({
  prefs,
  save,
}: {
  prefs: PreferencesRecord;
  save: (edits: Partial<Draft>) => Promise<void>;
}) {
  // The draft holds only the fields the User edited; the rest show the synced row as it changes. Saving only
  // those keeps a field another device changed meanwhile from being written back with the value seen earlier.
  const [draft, setDraft] = useState<Partial<Draft> | null>(null);
  const shown = { ...toDraft(prefs), ...draft };
  const edit = (patch: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  // A failed save keeps the draft, so pressing Save again retries the same edits.
  const [error, setError] = useState<string | null>(null);

  async function onSave() {
    const saved: Partial<Draft> = draft ?? {};
    setError(null);
    try {
      await save(saved);
    } catch (err: unknown) {
      setError(message(err));
      return;
    }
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
        label="Display name"
        value={shown.displayName}
        onChangeText={(v) => edit({ displayName: v })}
        autoCapitalize="words"
      />
      <Field
        label="Time zone"
        value={shown.timeZone}
        onChangeText={(v) => edit({ timeZone: v })}
      />
      <Field
        label="First day of week (0 = Sunday)"
        value={shown.firstDay}
        onChangeText={(v) => edit({ firstDay: v })}
        keyboardType="number-pad"
      />
      <Field
        label="Temperature unit (celsius / fahrenheit)"
        value={shown.unit}
        onChangeText={(v) => edit({ unit: v })}
      />
      <Field
        label="Base currency"
        value={shown.currency}
        onChangeText={(v) => edit({ currency: v })}
        autoCapitalize="characters"
      />
      <Button
        testID="save"
        title="Save"
        onPress={onSave}
        disabled={draft === null}
      />
      {error ? (
        <Banner testID="save-error" tone="error">
          {error}
        </Banner>
      ) : null}
      <Text variant="caption" tone="textMuted" testID="version">
        version {prefs.version}
      </Text>
    </>
  );
}

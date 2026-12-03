import { useState } from 'react';
import { Button, Field, Muted } from '../../../core/ui';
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

  async function onSave() {
    const saved: Partial<Draft> = draft ?? {};
    await save(saved);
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
      <Muted testID="version">version {prefs.version}</Muted>
    </>
  );
}

import { useQuery, useStatus } from '@powersync/react';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { message, signOut, useSessionState } from '../lib/session';
import { Button, Field, Muted, styles } from '../lib/ui';
import { powersync } from '../powersync/db';
import type { PreferencesRecord } from '../powersync/schema';

type Draft = { displayName: string; timeZone: string; firstDay: string; unit: string; currency: string };

const toDraft = (p: PreferencesRecord): Draft => ({
  displayName: p.display_name ?? '',
  timeZone: p.time_zone ?? '',
  firstDay: String(p.first_day_of_week ?? ''),
  unit: p.temperature_unit ?? '',
  currency: p.base_currency ?? '',
});

function SyncStatus() {
  const status = useStatus();
  const { syncError } = useSessionState();
  const label = status.dataFlowStatus.uploading
    ? 'uploading'
    : status.connected
      ? 'connected'
      : status.connecting
        ? 'connecting'
        : 'offline';
  return (
    <Muted testID="sync-status">
      sync: {label}
      {syncError ? ` (${syncError})` : ''}
    </Muted>
  );
}

function PreferencesForm({ prefs }: { prefs: PreferencesRecord }) {
  // The draft is the User's unsaved edits; null shows the synced row.
  const [draft, setDraft] = useState<Draft | null>(null);
  const shown = draft ?? toDraft(prefs);
  const edit = (patch: Partial<Draft>) => setDraft({ ...shown, ...patch });

  async function save() {
    // A local write; the connector uploads it with the row's version as its base. Validation is the backend's,
    // so an empty first day goes up as null (Number('') would be 0, a valid Sunday) and is rejected there.
    // The local version bump matches the one the backend makes on applying this change, so a second save
    // queued before the download lands is made against this one, not against the same base.
    const firstDay = shown.firstDay.trim() === '' ? null : Number(shown.firstDay);
    await powersync.execute(
      `UPDATE preferences SET display_name = ?, time_zone = ?, first_day_of_week = ?, temperature_unit = ?, base_currency = ?, version = version + 1 WHERE id = ?`,
      [shown.displayName, shown.timeZone, firstDay, shown.unit, shown.currency, prefs.id],
    );
    setDraft(null);
  }

  return (
    <>
      <Field label="Display name" value={shown.displayName} onChangeText={(v) => edit({ displayName: v })} autoCapitalize="words" />
      <Field label="Time zone" value={shown.timeZone} onChangeText={(v) => edit({ timeZone: v })} />
      <Field label="First day of week (0 = Sunday)" value={shown.firstDay} onChangeText={(v) => edit({ firstDay: v })} keyboardType="number-pad" />
      <Field label="Temperature unit (celsius / fahrenheit)" value={shown.unit} onChangeText={(v) => edit({ unit: v })} />
      <Field label="Base currency" value={shown.currency} onChangeText={(v) => edit({ currency: v })} autoCapitalize="characters" />
      <Button testID="save" title="Save" onPress={save} disabled={draft === null} />
      <Muted testID="version">version {prefs.version}</Muted>
    </>
  );
}

export default function Preferences() {
  const { data } = useQuery<PreferencesRecord>('SELECT * FROM preferences LIMIT 1');
  const prefs = data[0];
  // An offline sign-out fails and keeps the session; say so rather than doing nothing.
  const [signOutError, setSignOutError] = useState<string | null>(null);
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.title}>Preferences</Text>
      {prefs ? <PreferencesForm key={prefs.id} prefs={prefs} /> : <Muted testID="waiting">Waiting for the first sync...</Muted>}
      <View style={{ marginTop: 16 }}>
        <SyncStatus />
        <Button
          testID="sign-out"
          title="Sign out"
          onPress={() => {
            setSignOutError(null);
            signOut().catch((err: unknown) => setSignOutError(message(err)));
          }}
        />
        {signOutError ? <Muted testID="sign-out-error">{signOutError}</Muted> : null}
      </View>
    </ScrollView>
  );
}

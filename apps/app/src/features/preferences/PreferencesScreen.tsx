import { ScrollView, Text, View } from 'react-native';
import { Muted, styles } from '../../core/ui';
import { PreferencesForm } from './components/PreferencesForm';
import { SignOutButton } from './components/SignOutButton';
import { SyncStatus } from './components/SyncStatus';
import { usePreferences } from './hooks/usePreferences';

export default function PreferencesScreen() {
  const { prefs, save } = usePreferences();
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.title}>Preferences</Text>
      {prefs ? (
        <PreferencesForm key={prefs.id} prefs={prefs} save={save} />
      ) : (
        <Muted testID="waiting">Waiting for the first sync...</Muted>
      )}
      <View style={{ marginTop: 16 }}>
        <SyncStatus />
        <SignOutButton />
      </View>
    </ScrollView>
  );
}

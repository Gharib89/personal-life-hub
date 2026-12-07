import { View } from 'react-native';
import { LoadingState, Screen, Text, useTheme } from '../../core/ui';
import { AiSwitch } from './components/AiSwitch';
import { PreferencesForm } from './components/PreferencesForm';
import { SignOutButton } from './components/SignOutButton';
import { SyncStatus } from './components/SyncStatus';
import { usePreferences } from './hooks/usePreferences';

export default function PreferencesScreen() {
  const { prefs, save, setAi } = usePreferences();
  const { space } = useTheme();
  return (
    <Screen width="form" centered>
      <Text variant="title">Preferences</Text>
      {prefs ? (
        <>
          <PreferencesForm key={prefs.id} prefs={prefs} save={save} />
          <AiSwitch on={prefs.ai_enabled === 1} setAi={setAi} />
        </>
      ) : (
        <LoadingState testID="waiting" label="Waiting for the first sync..." />
      )}
      <View style={{ marginTop: space.md, gap: space.sm }}>
        <SyncStatus />
        <SignOutButton />
      </View>
    </Screen>
  );
}

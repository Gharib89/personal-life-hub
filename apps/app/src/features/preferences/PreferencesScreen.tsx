import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import { Button, LoadingState, Screen, Text, useTheme } from '../../core/ui';
import { AiSwitch } from './components/AiSwitch';
import { PreferencesForm } from './components/PreferencesForm';
import { SignOutButton } from './components/SignOutButton';
import { SyncStatus } from './components/SyncStatus';
import { Today } from './components/Today';
import { usePreferences } from './hooks/usePreferences';

export default function PreferencesScreen() {
  const { prefs, save, setAi } = usePreferences();
  const { space } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen width="form" centered>
      <View style={{ alignItems: 'flex-start' }}>
        <Button
          kind="ghost"
          icon="home"
          title={t('dashboard.title')}
          onPress={() => router.navigate('/')}
          testID="open-dashboard"
        />
      </View>
      <Text variant="title">{t('preferences.title')}</Text>
      <Today />
      {prefs ? (
        <>
          <PreferencesForm key={prefs.id} prefs={prefs} save={save} />
          <AiSwitch on={prefs.ai_enabled === 1} setAi={setAi} />
        </>
      ) : (
        <LoadingState testID="waiting" label={t('preferences.waiting')} />
      )}
      <View style={{ marginTop: space.md, gap: space.sm }}>
        <SyncStatus />
        <SignOutButton />
      </View>
    </Screen>
  );
}

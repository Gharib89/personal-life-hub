import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Button,
  Icon,
  ListRow,
  LoadingState,
  Screen,
  Text,
  useTheme,
} from '../../core/ui';
import { useSavedLocations } from '../locations';
import { AiSwitch } from './components/AiSwitch';
import { PreferencesForm } from './components/PreferencesForm';
import { SignOutButton } from './components/SignOutButton';
import { SyncStatus } from './components/SyncStatus';
import { Today } from './components/Today';
import { usePreferences } from './hooks/usePreferences';

export default function PreferencesScreen() {
  const { prefs, taskLists, currencies, save, setAi } = usePreferences();
  const { defaultLocation } = useSavedLocations();
  const { space } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  return (
    <Screen width="form" centered>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
      >
        <Button
          kind="ghost"
          icon="back"
          iconOnly
          title={t('preferences.back')}
          // Replace, not navigate: navigate would push Home over this screen and keep it mounted, hidden.
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/')
          }
          testID="back"
        />
        <Text variant="title">{t('preferences.title')}</Text>
      </View>
      <Today />
      {prefs ? (
        <>
          <PreferencesForm
            key={prefs.id}
            prefs={prefs}
            taskLists={taskLists}
            currencies={currencies}
            save={save}
          />
          {/* The Default Location is a Preference, kept with the Saved Locations it is one of. */}
          <ListRow
            testID="saved-locations"
            leading={<Icon name="pin" />}
            title={t('locations.title')}
            subtitle={
              defaultLocation
                ? t('locations.defaultIs', { name: defaultLocation.name ?? '' })
                : t('locations.noDefault')
            }
            onPress={() => router.push('/locations')}
            chevron
          />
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

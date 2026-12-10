import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSessionState } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import { useSyncStatus } from '../../core/sync';
import {
  Button,
  LoadingState,
  Screen,
  SettingsLayout,
  Text,
  useTheme,
} from '../../core/ui';
import type { SettingsSection } from '../../core/ui';
import { useSavedLocations } from '../locations';
import { PreferencesPage } from './components/PreferencesPage';
import {
  AboutSection,
  AccountSection,
  AiSection,
  ProfileSection,
  RegionSection,
  TasksSection,
  UnitsSection,
} from './components/Sections';
import { useAutosave } from './components/useAutosave';
import { usePreferences } from './hooks/usePreferences';
import type { Draft, PreferencesRecord, TaskListOption } from './model';

export default function PreferencesScreen() {
  const { prefs, taskLists, save, setAi } = usePreferences();
  const { space } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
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
      <Text variant="title" role="heading">
        {t('preferences.title')}
      </Text>
    </View>
  );
  return (
    <Screen>
      {prefs ? (
        <Settings
          key={prefs.id}
          header={header}
          prefs={prefs}
          taskLists={taskLists}
          save={save}
          setAi={setAi}
        />
      ) : (
        <View style={{ gap: space.lg }}>
          {header}
          <LoadingState testID="waiting" label={t('preferences.waiting')} />
        </View>
      )}
    </Screen>
  );
}

// The sections (DESIGN.md, SettingsLayout), once the first sync has brought the row.
function Settings({
  header,
  prefs,
  taskLists,
  save,
  setAi,
}: {
  header: ReactNode;
  prefs: PreferencesRecord;
  taskLists: TaskListOption[];
  save: (edits: Partial<Draft>) => Promise<void>;
  setAi: (on: boolean) => Promise<void>;
}) {
  const { t } = useI18n();
  const { grid } = useTheme();
  const form = useAutosave(prefs, save);
  const { defaultLocation } = useSavedLocations();
  const { session, syncError } = useSessionState();
  const sync = t(`sync.${useSyncStatus()}`);
  const [active, setActive] = useState<string | null>(null);
  // Below the grid's four-column width a section's page shows alone, so it heads itself with Back to the list.
  const alone = useWindowDimensions().width < grid.breakpoints.four;
  const { shown } = form;
  const ai = prefs.ai_enabled === 1;
  const email = session?.user.email ?? '';
  const version = Constants.expoConfig?.version ?? '';
  const taskList = taskLists.find((l) => l.id === shown.defaultTaskList);
  const savesAsMade = t('preferences.savesAsMade');

  const sections: (SettingsSection & { caption: string; page: ReactNode })[] = [
    {
      key: 'profile',
      label: t('preferences.profile'),
      icon: 'profile',
      subtitle: shown.displayName || undefined,
      caption: savesAsMade,
      page: <ProfileSection form={form} />,
    },
    {
      key: 'region',
      label: t('preferences.region'),
      icon: 'region',
      subtitle: t('preferences.regionSummary', {
        language: t(`language.${shown.language}`),
        // The time zone's place, as "Cairo" for Africa/Cairo.
        place: (shown.timeZone.split('/').at(-1) ?? '').replaceAll('_', ' '),
        hijri: t(
          shown.hijriDisplay ? 'preferences.hijriOn' : 'preferences.hijriOff',
        ),
      }),
      caption: savesAsMade,
      page: (
        <RegionSection
          form={form}
          defaultLocation={
            defaultLocation ? (defaultLocation.name ?? '') : null
          }
        />
      ),
    },
    {
      key: 'units',
      label: t('preferences.units'),
      icon: 'money',
      subtitle: t('preferences.unitsSummary', {
        unit: t(
          shown.unit === 'fahrenheit'
            ? 'preferences.fahrenheit'
            : 'preferences.celsius',
        ),
        currency: shown.currency,
      }),
      caption: savesAsMade,
      page: <UnitsSection form={form} />,
    },
    {
      key: 'tasks',
      label: t('preferences.tasks'),
      icon: 'tasks',
      subtitle: taskList
        ? t('preferences.defaultTaskListIs', { name: taskList.name ?? '' })
        : t('preferences.noTaskLists'),
      caption: savesAsMade,
      page: <TasksSection form={form} taskLists={taskLists} />,
    },
    {
      key: 'ai',
      label: t('preferences.ai'),
      icon: 'sun',
      subtitle: t(ai ? 'preferences.on' : 'preferences.off'),
      caption: savesAsMade,
      page: <AiSection form={form} on={ai} setAi={setAi} />,
    },
    {
      key: 'account',
      label: t('preferences.account'),
      icon: 'account',
      subtitle: email || undefined,
      caption: email,
      page: <AccountSection />,
    },
    {
      key: 'about',
      label: t('preferences.about'),
      icon: 'info',
      subtitle: t('preferences.aboutSummary', {
        version: t('preferences.version', { n: version }),
        sync,
      }),
      caption: '',
      page: (
        <AboutSection version={version} sync={sync} syncError={syncError} />
      ),
    },
  ];

  return (
    <SettingsLayout
      title={t('preferences.title')}
      header={header}
      sections={sections}
      active={active}
      onSelect={setActive}
      renderPage={(key) => {
        const section = sections.find((s) => s.key === key);
        if (!section) return null;
        return (
          <PreferencesPage
            title={section.label}
            caption={section.caption || undefined}
            onBack={alone ? () => setActive(null) : undefined}
          >
            {section.page}
          </PreferencesPage>
        );
      }}
    />
  );
}

import { Redirect, usePathname, useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useSessionState } from '../../core/auth';
import { translations, useI18n } from '../../core/i18n';
import { TabBar, TopBar, useGridColumns, useTheme } from '../../core/ui';
import {
  DESTINATIONS,
  MODULE_SCREENS,
  useDashboard,
  visibleDestinations,
} from '../dashboard';

/**
 * The layout of the signed-in screens: the top bar, the active destination, and below 768 px the bottom tab bar.
 * The destinations come from the dashboard's list, minus those of disabled Modules.
 */
export default function ShellLayout() {
  const { t, language } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const compact = useGridColumns() === 1;
  const { enabled } = useDashboard();
  const { onboarding } = useSessionState();

  const items = visibleDestinations(enabled).map((d) => ({
    key: d.key,
    label: t(d.labelKey),
    icon: d.icon,
  }));
  const active = DESTINATIONS.find((d) => d.href === pathname)?.key ?? 'home';
  const go = (key: string) => {
    const destination = DESTINATIONS.find((d) => d.key === key);
    if (destination) router.navigate(destination.href);
  };

  // The bars sit outside the screens, which would otherwise pad for the insets the bars already cover.
  const inner = { ...insets, top: 0, bottom: compact ? 0 : insets.bottom };

  // A new account opens onboarding before Home.
  if (onboarding) return <Redirect href="/onboarding" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar
        name={t('shell.brand')}
        // Under a translated name, the English one, as the brand is known by it (DESIGN.md, Top bar).
        subtitle={
          language === 'en' ? undefined : translations.en['shell.brand']
        }
        links={items}
        active={active}
        onNavigate={go}
        compact={compact}
        searchLabel={t('shell.search')}
        bellLabel={t('shell.notifications')}
        settingsLabel={t('preferences.title')}
        onSettings={() => router.push('/preferences')}
      />
      <View style={{ flex: 1 }}>
        <SafeAreaInsetsContext.Provider value={inner}>
          {/* The navigator renders only the routes declared here; each destination's route file is named after its
              href, and each screen a Module opens after its `name`. */}
          <Tabs screenOptions={{ headerShown: false }} tabBar={() => null}>
            {DESTINATIONS.map((d) => (
              <Tabs.Screen
                key={d.key}
                name={d.href === '/' ? 'index' : d.href.slice(1)}
              />
            ))}
            {MODULE_SCREENS.map((s) => (
              <Tabs.Screen key={s.name} name={s.name} />
            ))}
          </Tabs>
        </SafeAreaInsetsContext.Provider>
      </View>
      {compact ? (
        <TabBar items={items} active={active} onNavigate={go} />
      ) : null}
    </View>
  );
}

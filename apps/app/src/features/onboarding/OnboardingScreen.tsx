import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSessionState } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import { Button, Icon, Screen, Text, useTheme } from '../../core/ui';

/**
 * What a new account sees first: setting a location for the Modules that need one, or skipping it. Either way
 * onboarding is over; a skipped location stays a set-a-location card in those Modules.
 */
export default function OnboardingScreen() {
  const { setOnboarding } = useSessionState();
  const { t } = useI18n();
  const { space, typeScale } = useTheme();
  const router = useRouter();
  const finish = (href: '/' | '/locations') => {
    setOnboarding(false);
    router.replace(href);
  };
  return (
    <Screen width="form" centered>
      <View style={{ gap: space.md, alignItems: 'flex-start' }}>
        <Icon name="pin" size={typeScale.display.fontSize} tone="accent" />
        <Text variant="title" testID="onboarding-title">
          {t('onboarding.title')}
        </Text>
        <Text tone="textMuted">{t('onboarding.body')}</Text>
        <Button
          icon="pin"
          title={t('onboarding.setLocation')}
          onPress={() => finish('/locations')}
          testID="onboarding-set-location"
        />
        <Button
          kind="ghost"
          title={t('onboarding.skip')}
          onPress={() => finish('/')}
          testID="onboarding-skip"
        />
      </View>
    </Screen>
  );
}

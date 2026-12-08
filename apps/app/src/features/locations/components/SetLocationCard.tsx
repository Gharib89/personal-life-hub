import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Button, Text, useTheme } from '../../../core/ui';

/** A Module's body while the User has no Default Location: what is missing and the one step to fix it. */
export function SetLocationCard({
  module,
  testID,
}: {
  /** The Module's name, as shown. */
  module: string;
  testID?: string;
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  const router = useRouter();
  return (
    <View testID={testID} style={{ gap: space.sm, alignItems: 'flex-start' }}>
      <Text tone="textMuted">{t('locations.setBody', { module })}</Text>
      <Button
        kind="secondary"
        icon="pin"
        title={t('locations.set')}
        onPress={() => router.push('/locations')}
        testID={testID ? `${testID}-button` : undefined}
      />
    </View>
  );
}

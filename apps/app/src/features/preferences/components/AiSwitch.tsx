import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import {
  Banner,
  Button,
  message,
  Sheet,
  Switch,
  Text,
  useTheme,
} from '../../../core/ui';

/**
 * The AI switch. Turning AI on first shows what is sent and to whom, and saves only when the User accepts;
 * turning it off saves at once (BR-22).
 */
export function AiSwitch({
  on,
  setAi,
}: {
  on: boolean;
  setAi: (on: boolean) => Promise<void>;
}) {
  const { space } = useTheme();
  const { t } = useI18n();
  const [disclosing, setDisclosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(value: boolean) {
    setDisclosing(false);
    setError(null);
    try {
      await setAi(value);
    } catch (err: unknown) {
      setError(message(err));
    }
  }

  return (
    <>
      <Switch
        testID="ai-switch"
        label={t('preferences.ai')}
        value={on}
        onValueChange={(value) =>
          value ? setDisclosing(true) : void save(false)
        }
      />
      {error ? (
        <Banner testID="ai-error" tone="error">
          {t('preferences.aiFailed', { reason: error })}
        </Banner>
      ) : null}
      <Sheet
        visible={disclosing}
        title={t('ai.disclosureTitle')}
        closeLabel={t('ai.notNow')}
        onClose={() => setDisclosing(false)}
      >
        <View testID="ai-disclosure" style={{ gap: space.sm }}>
          <Text>{t('ai.disclosureWho')}</Text>
          <Text>{t('ai.disclosureCapture')}</Text>
          <Text>{t('ai.disclosureBriefing')}</Text>
          <Text>{t('ai.disclosureNever')}</Text>
          <Text>{t('ai.disclosureLog')}</Text>
        </View>
        <Button
          testID="ai-turn-on"
          align="start"
          title={t('ai.turnOn')}
          onPress={() => void save(true)}
        />
      </Sheet>
    </>
  );
}

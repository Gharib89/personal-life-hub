import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Button, Sheet, Switch, Text, useTheme } from '../../../core/ui';

/**
 * The AI switch, in a row that shows its label. Turning AI on first shows what is sent and to whom, and saves only
 * when the User accepts; turning it off saves at once (BR-22). The row shows how the save went.
 */
export function AiSwitch({
  on,
  setAi,
}: {
  on: boolean;
  setAi: (on: boolean) => void;
}) {
  const { space } = useTheme();
  const { t } = useI18n();
  const [disclosing, setDisclosing] = useState(false);

  return (
    <>
      <Switch
        testID="ai-switch"
        label={t('preferences.aiUse')}
        hideLabel
        value={on}
        onValueChange={(value) => (value ? setDisclosing(true) : setAi(false))}
      />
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
          onPress={() => {
            setDisclosing(false);
            setAi(true);
          }}
        />
      </Sheet>
    </>
  );
}

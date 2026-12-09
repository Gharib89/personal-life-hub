import { View } from 'react-native';
import { useI18n } from '../../i18n';
import { useTheme } from '../lib/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

/**
 * The status beside a setting that saves as it changes (DESIGN.md, Components): "Saved" once it saved, or "Not
 * saved" with a Try again button after a save failed, shown until the retry succeeds. The retry's promise keeps
 * its button busy.
 */
export function SaveStatus(
  props:
    { state: 'saved' } | { state: 'failed'; onRetry: () => Promise<unknown> },
) {
  const { space } = useTheme();
  const { t } = useI18n();
  const saved = props.state === 'saved';
  return (
    <View
      role={saved ? 'status' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
    >
      <Icon
        name={saved ? 'check' : 'alert'}
        tone={saved ? 'success' : 'danger'}
      />
      <Text
        variant="caption"
        weight="medium"
        tone={saved ? 'success' : 'danger'}
      >
        {t(saved ? 'feedback.saved' : 'feedback.notSaved')}
      </Text>
      {props.state === 'failed' ? (
        <Button
          title={t('feedback.tryAgain')}
          kind="ghost"
          onPress={props.onRetry}
        />
      ) : null}
    </View>
  );
}

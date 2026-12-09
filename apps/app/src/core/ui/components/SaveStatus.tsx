import { View } from 'react-native';
import { useI18n } from '../../i18n';
import { useAnnounce } from '../lib/announce';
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
  const look = LOOKS[props.state];
  const label = t(look.label);
  useAnnounce(label);
  return (
    // A status in both states, so a retry's change from "Not saved" to "Saved" is announced.
    <View
      role="status"
      aria-live="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
    >
      <Icon name={look.icon} tone={look.tone} />
      <Text variant="caption" weight="medium" tone={look.tone}>
        {label}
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

const LOOKS = {
  saved: { icon: 'check', tone: 'success', label: 'feedback.saved' },
  failed: { icon: 'alert', tone: 'danger', label: 'feedback.notSaved' },
} as const;

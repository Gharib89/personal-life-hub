import { useI18n, useMinuteClock } from '../../../core/i18n';
import { Text, useTheme } from '../../../core/ui';
import { View } from 'react-native';
import { usePreferences } from '../../preferences';
import { greetingKey } from '../model';

/**
 * Today's date (gregorian, then hijri when the User shows it) over a greeting by the time of day and the User's
 * display name (DESIGN.md, Greeting header). It owns the minute clock, so the tick re-renders only this.
 */
export function Greeting() {
  const { t, format } = useI18n();
  const { prefs } = usePreferences();
  const { space } = useTheme();
  const now = useMinuteClock();
  const greeting = t(greetingKey(format.hour(now)));
  const name = prefs?.display_name?.trim();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="caption" tone="textMuted" testID="date">
        {format.date(now)}
      </Text>
      <Text variant="display" testID="greeting">
        {name ? t('dashboard.greetingName', { greeting, name }) : greeting}
      </Text>
    </View>
  );
}

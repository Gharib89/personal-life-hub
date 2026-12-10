import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Button, Text, useTheme } from '../../../core/ui';

/**
 * One section's page: its title over a muted caption, then its FormSections. Shown alone on a phone or tablet it
 * heads itself with Back, which returns to the list of sections.
 */
export function PreferencesPage({
  title,
  caption,
  onBack,
  children,
}: {
  title: string;
  caption?: string;
  /** Set when the page shows alone. */
  onBack?: () => void;
  children: ReactNode;
}) {
  const { space } = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ gap: space.lg }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
      >
        {onBack ? (
          <Button
            kind="ghost"
            icon="back"
            iconOnly
            title={t('preferences.back')}
            onPress={onBack}
            testID="back"
          />
        ) : null}
        <View style={{ flex: 1 }}>
          <Text variant="title" role="heading">
            {title}
          </Text>
          {caption ? (
            <Text variant="caption" tone="textMuted">
              {caption}
            </Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

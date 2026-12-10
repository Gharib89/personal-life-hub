import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Button, Text, useTheme } from '../../../core/ui';

/** Back, when there is somewhere to go back to, beside a title over a muted caption. */
export function PageHead({
  title,
  caption,
  onBack,
  level = 1,
}: {
  title: string;
  caption?: string;
  onBack?: () => void;
  /** The title's heading level: 2 under the screen's own title. */
  level?: 1 | 2;
}) {
  const { space } = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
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
        <Text variant="title" role="heading" aria-level={level}>
          {title}
        </Text>
        {caption ? (
          <Text variant="caption" tone="textMuted">
            {caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * One section's page: its head, then its FormSections. Shown alone on a phone or tablet it heads itself with Back,
 * which returns to the list of sections; beside the list, its title sits under the screen's.
 */
export function PreferencesPage({
  title,
  caption,
  alone,
  onBack,
  children,
}: {
  title: string;
  caption?: string;
  alone: boolean;
  onBack: () => void;
  children: ReactNode;
}) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.lg }}>
      <PageHead
        title={title}
        caption={caption}
        onBack={alone ? onBack : undefined}
        level={alone ? 1 : 2}
      />
      {children}
    </View>
  );
}

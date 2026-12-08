import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Badge, Icon, Text, useTheme } from '../../../core/ui';
import type { Destination } from '../model';

/**
 * What Add can create, one row per destination that has something to create. Every row is disabled with a
 * "Coming soon" badge until that destination's feature exists.
 */
export function CreateRows({ destinations }: { destinations: Destination[] }) {
  const { t } = useI18n();
  const { space, opacity } = useTheme();
  return (
    <View testID="add-chooser" style={{ gap: space.xs }}>
      {destinations.map((d) =>
        d.addKey ? (
          <View
            key={d.key}
            testID={`create-${d.key}`}
            role="button"
            aria-disabled
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              paddingVertical: space.sm,
              opacity: opacity.disabled,
            }}
          >
            <Icon name={d.icon} tone="accent" />
            <Text style={{ flex: 1 }}>{t(d.addKey)}</Text>
            <Badge label={t('dashboard.placeholder')} />
          </View>
        ) : null,
      )}
    </View>
  );
}

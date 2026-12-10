import { View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Badge, Icon, useTheme } from '../../../core/ui';
import type { Destination, DestinationKey } from '../model';
import { MenuRow } from './MenuRow';

/**
 * What Add can create, one row per destination that has something to create. A destination whose feature exists
 * opens its editor (`onCreate`), with a chevron; the others are disabled with a "Coming soon" badge.
 */
export function CreateRows({
  destinations,
  creatable,
  onCreate,
}: {
  destinations: Destination[];
  /** The destinations Add can create now. */
  creatable: ReadonlySet<DestinationKey>;
  onCreate: (key: DestinationKey) => void;
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  return (
    <View testID="add-chooser" style={{ gap: space.xs }}>
      {destinations.map((d) =>
        d.addKey ? (
          <MenuRow
            key={d.key}
            testID={`create-${d.key}`}
            icon={d.icon}
            label={t(d.addKey)}
            disabled={!creatable.has(d.key)}
            onPress={() => onCreate(d.key)}
            trailing={
              creatable.has(d.key) ? (
                <Icon name="chevron" tone="textMuted" />
              ) : (
                <Badge label={t('dashboard.placeholder')} />
              )
            }
          />
        ) : null,
      )}
    </View>
  );
}

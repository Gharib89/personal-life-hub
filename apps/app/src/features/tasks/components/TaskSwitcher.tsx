import { Pressable } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { Icon, Text, useFocusRing, useTheme } from '../../../core/ui';

/**
 * Below 1024 px the header's title is a button that opens the views and Task Lists in a Sheet: the selected one's
 * name in `title` and a chevron, `space.sm` of padding hung outside the column's edge so the text lines up with it.
 */
export function TaskSwitcher({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const { space, radius, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID="tasks-switcher"
      role="button"
      aria-haspopup="dialog"
      aria-label={t('tasks.switcherLabel', {
        name: title,
        action: t('tasks.chooseView'),
      })}
      onPress={onPress}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: space.xs,
          minHeight: control.height,
          marginStart: -space.sm,
          paddingHorizontal: space.sm,
          borderRadius: radius.md,
          ...ring,
          opacity: pressed ? opacity.pressed : hovered ? opacity.hovered : 1,
        };
      }}
    >
      <Text variant="title">{title}</Text>
      <Icon name="chevronDown" />
    </Pressable>
  );
}

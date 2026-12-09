import { Pressable } from 'react-native';
import { useTheme } from '../lib/theme';
import type { Palette } from '../tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';

export type ButtonKind =
  'primary' | 'secondary' | 'ghost' | 'danger' | 'highlight';

// Each kind's fill and ink (its label colour), as palette keys; DESIGN.md keeps one primary button per view.
const KINDS: Record<
  ButtonKind,
  { fill: keyof Palette | null; ink: keyof Palette; outlined: boolean }
> = {
  primary: { fill: 'accent', ink: 'onAccent', outlined: false },
  secondary: { fill: 'surfaceAlt', ink: 'text', outlined: true },
  ghost: { fill: null, ink: 'accent', outlined: false },
  danger: { fill: 'danger', ink: 'surface', outlined: false },
  highlight: { fill: 'highlight', ink: 'onHighlight', outlined: false },
};

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  iconOnly,
  block,
  disabled,
  testID,
}: {
  /** The label; with `iconOnly`, read by a screen reader instead of shown. */
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  /** Shows only `icon`, for a header's settings or bell button (DESIGN.md, Top bar). */
  iconOnly?: boolean;
  /** Spans the width of its container, as a sheet's closing button does (DESIGN: mw-btn--block). */
  block?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors, space, radius, control, opacity, typeScale } = useTheme();
  const { fill, ink, outlined } = KINDS[kind];
  return (
    <Pressable
      testID={testID}
      role="button"
      accessibilityLabel={iconOnly ? title : undefined}
      disabled={disabled}
      onPress={onPress}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: block ? 'stretch' : 'flex-start',
          gap: space.xs,
          backgroundColor: fill ? colors[fill] : 'transparent',
          borderRadius: radius.md,
          borderWidth: outlined ? control.hairline : 0,
          borderColor: colors.border,
          paddingVertical: space.sm,
          paddingHorizontal: space.md,
          // An icon alone stands as tall as a label, so it lines up with the text buttons beside it.
          minHeight: iconOnly
            ? typeScale.body.lineHeight + 2 * space.sm
            : undefined,
          opacity: disabled
            ? opacity.disabled
            : pressed
              ? opacity.pressed
              : hovered
                ? opacity.hovered
                : 1,
        };
      }}
    >
      {icon ? <Icon name={icon} tone={ink} /> : null}
      {iconOnly ? null : (
        <Text weight="medium" tone={ink}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

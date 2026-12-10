import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import { useFocusRing } from '../lib/focus';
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

const ALIGN = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
} as const;

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  iconOnly,
  accessibilityLabel,
  align,
  block,
  flushEnd,
  disabled,
  busy,
  expanded,
  testID,
}: {
  /** The label; with `iconOnly`, read by a screen reader instead of shown. */
  title: string;
  /** An action that returns a promise keeps the Button busy until it settles. */
  onPress: () => void | Promise<unknown>;
  kind?: ButtonKind;
  icon?: IconName;
  /** Shows only `icon`, for a header's settings or search button (DESIGN.md, Top bar). */
  iconOnly?: boolean;
  /** What a screen reader reads when it should differ from a shortened `title`, such as All for All Tasks. */
  accessibilityLabel?: string;
  /** Where it sits across its parent; without it the parent's `alignItems` decides. */
  align?: keyof typeof ALIGN;
  /** Fills its parent's width. */
  block?: boolean;
  /**
   * Sits flush over a bordered box's end edge, as QuickAdd's does: square on its start side, rounded on its end,
   * and over the box's border on the top, bottom and end, so the box stays one control tall.
   */
  flushEnd?: boolean;
  disabled?: boolean;
  /** Shows it is busy and ignores presses, for an action whose progress the caller tracks. */
  busy?: boolean;
  /** For a Button that opens a Menu: whether it is open, read by a screen reader. */
  expanded?: boolean;
  testID?: string;
}) {
  const { colors, space, radius, control, opacity } = useTheme();
  const { fill, ink, outlined } = KINDS[kind];
  const { handlers, ring } = useFocusRing();
  const [running, setRunning] = useState(false);
  // A ref, not the state, refuses a second press: two presses can land before the state re-renders.
  const runningRef = useRef(false);
  const shownBusy = busy || running;
  const press = () => {
    if (busy || runningRef.current) return;
    const result = onPress();
    if (!(result instanceof Promise)) return;
    runningRef.current = true;
    setRunning(true);
    // The Button only stops being busy: a failure the action leaves unhandled still reaches the app.
    void result.finally(() => {
      runningRef.current = false;
      setRunning(false);
    });
  };
  return (
    <Pressable
      testID={testID}
      role="button"
      accessibilityLabel={accessibilityLabel ?? (iconOnly ? title : undefined)}
      aria-busy={shownBusy || undefined}
      aria-expanded={expanded}
      disabled={disabled}
      onPress={press}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: block ? 'stretch' : align ? ALIGN[align] : undefined,
          gap: space.xs,
          backgroundColor: fill ? colors[fill] : 'transparent',
          borderRadius: radius.md,
          ...(flushEnd
            ? {
                borderTopStartRadius: 0,
                borderBottomStartRadius: 0,
                marginVertical: -control.hairline,
                marginEnd: -control.hairline,
              }
            : null),
          borderWidth: outlined ? control.hairline : 0,
          borderColor: colors.border,
          paddingVertical: space.sm,
          // A ghost label lines up with the text above it; its 44 px target still reaches past the label.
          paddingHorizontal: kind === 'ghost' && !iconOnly ? 0 : space.md,
          minHeight: control.height,
          minWidth: control.height,
          ...ring,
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
      {shownBusy ? (
        // The Button itself says it is busy, so its spinner is hidden from a screen reader.
        <ActivityIndicator aria-hidden size="small" color={colors[ink]} />
      ) : icon ? (
        <Icon name={icon} tone={ink} />
      ) : null}
      {iconOnly ? null : (
        <Text weight="medium" tone={ink}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

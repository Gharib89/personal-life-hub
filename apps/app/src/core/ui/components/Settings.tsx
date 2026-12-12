import { Children, Fragment } from 'react';
import type { ReactNode } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import type { ViewStyle } from 'react-native';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import type { Theme } from '../lib/theme';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { ListRow } from './ListRow';
import { Text } from './Text';

export type SettingsSection = {
  key: string;
  label: string;
  icon: IconName;
  /** A summary of the section's values, shown under its label in the phone's list. */
  subtitle?: string;
};

// The card FormSection's rows and the phone's list of sections sit in.
const card = ({
  colors,
  space,
  radius,
  control,
  elevation,
}: Theme): ViewStyle => ({
  backgroundColor: colors.surface,
  borderWidth: control.hairline,
  borderColor: colors.border,
  borderRadius: radius.lg,
  paddingHorizontal: space.md,
  boxShadow: elevation.card,
});

/**
 * Settings split into sections (DESIGN.md, SettingsLayout). From the grid's four-column width, a 280 px list of the
 * sections sits beside the chosen section's page, the first section's while none is chosen. Below it the list shows
 * alone until a section is chosen, then that section's page shows alone; the screen's own back leads to the list
 * again by setting `active` to null. A `header`, such as the screen's back button and title, heads the list: in the
 * list's column beside the page, or above the list alone; a page shown alone draws its own, so `renderPage` is told
 * whether its page shows alone.
 */
export function SettingsLayout({
  title,
  header,
  sections,
  active,
  onSelect,
  renderPage,
}: {
  /** The list's accessible name. */
  title: string;
  header?: ReactNode;
  sections: SettingsSection[];
  active: string | null;
  onSelect: (key: string) => void;
  renderPage: (key: string, alone: boolean) => ReactNode;
}) {
  const theme = useTheme();
  const { space, control, grid } = theme;
  const wide = useWindowDimensions().width >= grid.breakpoints.four;
  const shown = active ?? (wide ? (sections[0]?.key ?? null) : null);

  if (!wide) {
    if (shown) return <>{renderPage(shown, true)}</>;
    return (
      <View style={{ gap: space.lg }}>
        {header}
        <View
          testID="settings-list"
          role="navigation"
          aria-label={title}
          style={card(theme)}
        >
          {sections.map((section, i) => (
            <ListRow
              key={section.key}
              title={section.label}
              subtitle={section.subtitle}
              leading={<Icon name={section.icon} tone="textMuted" />}
              chevron
              divider={i < sections.length - 1}
              onPress={() => onSelect(section.key)}
            />
          ))}
        </View>
      </View>
    );
  }
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.lg }}
    >
      <View style={{ width: control.settings.listWidth, gap: space.sm }}>
        {header}
        <View
          testID="settings-list"
          role="navigation"
          aria-label={title}
          style={{
            width: control.settings.listWidth,
            gap: control.settings.listGap,
          }}
        >
          {sections.map((section) => (
            <SectionLink
              key={section.key}
              section={section}
              current={section.key === shown}
              onPress={() => onSelect(section.key)}
            />
          ))}
        </View>
      </View>
      <View style={{ flex: 1, maxWidth: control.settings.pageMaxWidth }}>
        {shown ? renderPage(shown, false) : null}
      </View>
    </View>
  );
}

// One section in the desktop list: the current one in `onAccentSoft` on `accentSoft`.
function SectionLink({
  section,
  current,
  onPress,
}: {
  section: SettingsSection;
  current: boolean;
  onPress: () => void;
}) {
  const { colors, space, radius, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      role="button"
      aria-current={current ? 'page' : undefined}
      onPress={onPress}
      {...handlers}
      style={(state) => {
        const { pressed, hovered } = state as typeof state & {
          hovered?: boolean;
        };
        return {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          minHeight: control.height,
          paddingVertical: space.xs,
          paddingHorizontal: space.sm,
          borderRadius: radius.md,
          backgroundColor: current ? colors.accentSoft : 'transparent',
          ...ring,
          opacity: pressed ? opacity.pressed : hovered ? opacity.hovered : 1,
        };
      }}
    >
      <Icon name={section.icon} tone={current ? 'onAccentSoft' : 'textMuted'} />
      <Text tone={current ? 'onAccentSoft' : 'text'}>{section.label}</Text>
    </Pressable>
  );
}

/**
 * One setting (DESIGN.md, SettingsRow): its label and an optional muted caption, then its control at the end. A
 * control that shows a value to change (a Select) passes `wide` and takes up to 280 px; a Switch or a plain value
 * keeps its own width; below the grid's two-column width a `wide` control stacks under the label at full width. A
 * control inside writes no label of its own (a Switch's `hideLabel`). A `status`, such as a SaveStatus, shows under
 * the label and caption.
 */
export function SettingsRow({
  label,
  caption,
  status,
  wide,
  children,
  testID,
}: {
  label: string;
  caption?: string;
  status?: ReactNode;
  wide?: boolean;
  children: ReactNode;
  testID?: string;
}) {
  const { space, control, grid } = useTheme();
  const narrow = useWindowDimensions().width < grid.breakpoints.two;
  const stacked = !!wide && narrow;
  return (
    <View
      testID={testID}
      style={{
        flexDirection: stacked ? 'column' : 'row',
        alignItems: stacked ? 'stretch' : 'center',
        gap: stacked ? space.sm : space.md,
        paddingVertical: space.sm,
        // A row without a control stays as tall as one with a 44 px control.
        minHeight: control.height + 2 * space.sm,
      }}
    >
      <View style={stacked ? undefined : { flex: 1, minWidth: 0 }}>
        <Text>{label}</Text>
        {caption ? (
          <Text variant="caption" tone="textMuted">
            {caption}
          </Text>
        ) : null}
        {status}
      </View>
      <View
        style={
          wide && !stacked
            ? {
                flexGrow: 0,
                flexShrink: 1,
                flexBasis: control.settings.controlWidth,
              }
            : undefined
        }
      >
        {children}
      </View>
    </View>
  );
}

/** SettingsRows under a `heading`, in a card with a hairline between rows (DESIGN.md, FormSection). */
export function FormSection({
  title,
  children,
  testID,
}: {
  title: string;
  children: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const { colors, space, control } = theme;
  return (
    <View testID={testID} style={{ gap: space.sm }}>
      {/* Level 2, under the page's title, so headings never run back up the page. */}
      <Text variant="heading" role="heading" aria-level={2}>
        {title}
      </Text>
      <View style={card(theme)}>
        {Children.toArray(children).map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View
                testID="form-section-divider"
                style={{
                  height: control.hairline,
                  backgroundColor: colors.border,
                }}
              />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

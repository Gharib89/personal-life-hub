import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Text } from './Text';
import { Wordmark } from './Wordmark';

/** One destination of the shell's navigation, named by the caller. */
export type NavItem = { key: string; label: string; icon: IconName };

const noop = () => {};

/**
 * The shell's top bar (DESIGN.md, Top bar): the wordmark, then the destinations as links from two grid `columns`,
 * the search (a field at four columns, an icon button below), and the settings button at the end, all within the
 * content column's width. Search does nothing yet.
 */
export function TopBar({
  name,
  subtitle,
  links,
  active,
  onNavigate,
  columns,
  searchLabel,
  settingsLabel,
  onSettings,
}: {
  name: string;
  subtitle?: string;
  links: NavItem[];
  active: string;
  onNavigate: (key: string) => void;
  /** The grid's column count at the window's width (`useGridColumns`). */
  columns: number;
  /** The search field's placeholder, and the icon button's accessible label below four columns. */
  searchLabel: string;
  settingsLabel: string;
  onSettings: () => void;
}) {
  const { colors, space, radius, control, grid } = useTheme();
  const insets = useSafeAreaInsets();
  const compact = columns === 1;
  const searchField = columns >= 4;
  return (
    <View
      testID="top-bar"
      style={{
        backgroundColor: colors.surface,
        borderBottomWidth: control.hairline,
        borderBottomColor: colors.border,
        paddingTop: insets.top + space.sm,
        paddingBottom: space.sm,
      }}
    >
      {/* Its content lines up with the content column under it, padded inside the same capped width as Screen. */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          width: '100%',
          maxWidth: grid.maxContentWidth,
          alignSelf: 'center',
          // A landscape notch insets one side; both take it, as Screen does, since start/end cannot name a side.
          paddingHorizontal:
            (compact ? space.md : space.xl) +
            Math.max(insets.left, insets.right),
        }}
      >
        <Wordmark name={name} subtitle={subtitle} />
        {compact ? null : (
          <View
            role="navigation"
            style={{
              flexDirection: 'row',
              gap: space.xs,
              marginStart: space.md,
            }}
          >
            {links.map((link) => (
              <NavLink
                key={link.key}
                link={link}
                on={link.key === active}
                onPress={() => onNavigate(link.key)}
              />
            ))}
          </View>
        )}
        {/* Takes what the bar has left, so the search field (flexible up to its cap) sits against the buttons. */}
        <View
          style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }}
        >
          {searchField ? (
            <View
              testID="search-field"
              accessibilityLabel={searchLabel}
              style={{
                flex: 1,
                maxWidth: control.searchMaxWidth,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                backgroundColor: colors.surface,
                borderWidth: control.hairline,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: space.sm,
                minHeight: control.height,
              }}
            >
              <Icon name="search" tone="textMuted" />
              <Text tone="textMuted" numberOfLines={1} style={{ flex: 1 }}>
                {searchLabel}
              </Text>
            </View>
          ) : null}
        </View>
        {searchField ? null : (
          <Button
            kind="ghost"
            icon="search"
            iconOnly
            title={searchLabel}
            onPress={noop}
            testID="search"
          />
        )}
        <Button
          kind="ghost"
          icon="settings"
          iconOnly
          title={settingsLabel}
          onPress={onSettings}
          testID="open-preferences"
        />
      </View>
    </View>
  );
}

function NavLink({
  link,
  on,
  onPress,
}: {
  link: NavItem;
  on: boolean;
  onPress: () => void;
}) {
  const { colors, space, radius, control } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      testID={`nav-${link.key}`}
      role="link"
      aria-current={on ? 'page' : undefined}
      onPress={onPress}
      {...handlers}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingHorizontal: space.sm,
        minHeight: control.height,
        minWidth: control.height,
        borderRadius: radius.md,
        backgroundColor: on ? colors.accentSoft : 'transparent',
        ...ring,
      }}
    >
      <Icon name={link.icon} tone={on ? 'accent' : 'textMuted'} />
      <Text weight="medium" tone={on ? 'accent' : 'textMuted'}>
        {link.label}
      </Text>
    </Pressable>
  );
}

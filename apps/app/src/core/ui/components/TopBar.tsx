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
 * The shell's top bar (DESIGN.md, Top bar): the wordmark, then from 768 px the destinations as links and the
 * search field, and the bell and settings buttons at the end. `compact` drops the links and shrinks the search
 * field to an icon. Search and the bell do nothing yet.
 */
export function TopBar({
  name,
  subtitle,
  links,
  active,
  onNavigate,
  compact,
  searchLabel,
  bellLabel,
  settingsLabel,
  onSettings,
}: {
  name: string;
  subtitle?: string;
  links: NavItem[];
  active: string;
  onNavigate: (key: string) => void;
  compact: boolean;
  /** The search field's placeholder, and the icon button's accessible label when compact. */
  searchLabel: string;
  bellLabel: string;
  settingsLabel: string;
  onSettings: () => void;
}) {
  const { colors, space, radius, control } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="top-bar"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        backgroundColor: colors.surface,
        borderBottomWidth: control.hairline,
        borderBottomColor: colors.border,
        paddingTop: insets.top + space.sm,
        paddingBottom: space.sm,
        // A landscape notch insets one side; both take it, as Screen does, since start/end cannot name a side.
        paddingHorizontal:
          (compact ? space.md : space.xl) + Math.max(insets.left, insets.right),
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
        {compact ? null : (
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
        )}
      </View>
      {compact ? (
        <Button
          kind="ghost"
          icon="search"
          iconOnly
          title={searchLabel}
          onPress={noop}
          testID="search"
        />
      ) : null}
      <Button
        kind="ghost"
        icon="bell"
        iconOnly
        title={bellLabel}
        onPress={noop}
        testID="bell"
      />
      <Button
        kind="ghost"
        icon="settings"
        iconOnly
        title={settingsLabel}
        onPress={onSettings}
        testID="open-preferences"
      />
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

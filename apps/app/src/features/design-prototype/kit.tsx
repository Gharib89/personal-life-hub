// PROTOTYPE (#103), throwaway: one kit read from whichever direction's tokens are active, so the three
// directions differ by tokens and by layout, the way the real `core/ui` kit will. Web only.
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { COPY } from './copy';
import type { Lang } from './copy';
import type { Direction, Palette } from './tokens';

type Theme = {
  d: Direction;
  p: Palette;
  rtl: boolean;
  lang: Lang;
  t: (typeof COPY)['en'];
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({
  value,
  children,
}: {
  value: Omit<Theme, 't'>;
  children: ReactNode;
}) {
  return (
    <ThemeContext.Provider value={{ ...value, t: COPY[value.lang] }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme outside ThemeProvider');
  return theme;
}

// One semantic name per icon, mapped into each direction's family.
const ICONS = {
  Feather: {
    sun: 'sun',
    sunrise: 'sunrise',
    sunset: 'sunset',
    calendar: 'calendar',
    tasks: 'check-square',
    note: 'file-text',
    cloud: 'cloud',
    money: 'dollar-sign',
    chevron: 'chevron-right',
    chevronDown: 'chevron-down',
    arrow: 'arrow-right',
    plus: 'plus',
    settings: 'settings',
    search: 'search',
    bell: 'bell',
    close: 'x',
    home: 'home',
    grid: 'grid',
    alert: 'alert-triangle',
    inbox: 'inbox',
    check: 'check',
    moon: 'moon',
    drop: 'droplet',
  },
  Ionicons: {
    sun: 'sunny-outline',
    sunrise: 'sunny-outline',
    sunset: 'moon-outline',
    calendar: 'calendar-outline',
    tasks: 'checkbox-outline',
    note: 'document-text-outline',
    cloud: 'partly-sunny-outline',
    money: 'cash-outline',
    chevron: 'chevron-forward',
    chevronDown: 'chevron-down',
    arrow: 'arrow-forward',
    plus: 'add',
    settings: 'settings-outline',
    search: 'search-outline',
    bell: 'notifications-outline',
    close: 'close',
    home: 'home-outline',
    grid: 'grid-outline',
    alert: 'warning-outline',
    inbox: 'file-tray-outline',
    check: 'checkmark',
    moon: 'moon-outline',
    drop: 'water-outline',
  },
  MaterialCommunityIcons: {
    sun: 'weather-sunny',
    sunrise: 'weather-sunset-up',
    sunset: 'weather-sunset-down',
    calendar: 'calendar-blank',
    tasks: 'checkbox-marked-outline',
    note: 'note-text-outline',
    cloud: 'weather-partly-cloudy',
    money: 'cash',
    chevron: 'chevron-right',
    chevronDown: 'chevron-down',
    arrow: 'arrow-right',
    plus: 'plus',
    settings: 'cog-outline',
    search: 'magnify',
    bell: 'bell-outline',
    close: 'close',
    home: 'home-outline',
    grid: 'view-grid-outline',
    alert: 'alert-outline',
    inbox: 'inbox-outline',
    check: 'check',
    moon: 'weather-night',
    drop: 'water-outline',
  },
} as const;

export type IconName = keyof (typeof ICONS)['Feather'];
const DIRECTIONAL: IconName[] = ['chevron', 'arrow'];

export function Icon({
  name,
  size,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const { d, p, rtl } = useTheme();
  const glyph = ICONS[d.iconFamily][name];
  const props = {
    size: size ?? d.type.body + 3,
    color: color ?? p.text,
    style:
      rtl && DIRECTIONAL.includes(name)
        ? { transform: [{ scaleX: -1 }] }
        : undefined,
  };
  if (d.iconFamily === 'Feather')
    return <Feather name={glyph as 'sun'} {...props} />;
  if (d.iconFamily === 'Ionicons')
    return <Ionicons name={glyph as 'add'} {...props} />;
  return <MaterialCommunityIcons name={glyph as 'plus'} {...props} />;
}

type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'caption';

export function Txt({
  v = 'body',
  muted,
  color,
  weight,
  style,
  children,
  numberOfLines,
}: {
  v?: TextVariant;
  muted?: boolean;
  color?: string;
  weight?: 'regular' | 'medium' | 'bold';
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}) {
  const { d, p } = useTheme();
  const defaultWeight =
    v === 'display' || v === 'title' || v === 'heading' ? 'bold' : 'regular';
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: d.font,
          fontSize: d.type[v],
          lineHeight: Math.round(d.type[v] * (v === 'display' ? 1.2 : 1.45)),
          fontWeight: d.weight[weight ?? defaultWeight],
          color: color ?? (muted ? p.textMuted : p.text),
          textAlign: 'auto',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Card({
  title,
  icon,
  action,
  children,
  style,
  flat,
}: {
  title?: string;
  icon?: IconName;
  action?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  flat?: boolean;
}) {
  const { d, p } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: p.surface,
          borderRadius: d.radius.lg,
          borderWidth: 1,
          borderColor: p.border,
          padding: d.space.md,
          gap: d.space.sm,
          overflow: 'hidden',
          boxShadow: flat ? 'none' : d.elevation.card,
        },
        style,
      ]}
    >
      {title ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: d.space.sm,
          }}
        >
          {icon ? <Icon name={icon} color={p.accent} /> : null}
          <Txt v="heading" style={{ flex: 1 }}>
            {title}
          </Txt>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Button({
  label,
  kind = 'primary',
  icon,
  onPress,
  small,
}: {
  label: string;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  onPress?: () => void;
  small?: boolean;
}) {
  const { d, p } = useTheme();
  const bg = {
    primary: p.accent,
    secondary: p.surfaceAlt,
    ghost: 'transparent',
    danger: p.danger,
  }[kind];
  const fg = {
    primary: p.onAccent,
    secondary: p.text,
    ghost: p.accent,
    danger: p.surface,
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({
        hovered,
        pressed,
      }: {
        hovered?: boolean;
        pressed: boolean;
      }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: d.space.xs,
        backgroundColor: bg,
        borderRadius: d.key === 'warm' ? d.radius.pill : d.radius.md,
        borderWidth: kind === 'secondary' ? 1 : 0,
        borderColor: p.border,
        paddingVertical: small ? d.space.xs : d.space.sm,
        paddingHorizontal: small ? d.space.sm : d.space.md + 2,
        opacity: pressed ? 0.8 : hovered ? 0.92 : 1,
        alignSelf: 'flex-start',
      })}
    >
      {icon ? <Icon name={icon} color={fg} size={d.type.body + 1} /> : null}
      <Txt weight="medium" color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function TextField({
  label,
  placeholder,
  icon,
}: {
  label?: string;
  placeholder: string;
  icon?: IconName;
}) {
  const { d, p } = useTheme();
  const [value, setValue] = useState('');
  return (
    <View style={{ gap: d.space.xs }}>
      {label ? (
        <Txt v="caption" muted weight="medium">
          {label}
        </Txt>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: d.space.sm,
          backgroundColor: p.surface,
          borderWidth: 1,
          borderColor: p.border,
          borderRadius: d.key === 'warm' ? d.radius.pill : d.radius.md,
          paddingHorizontal: d.space.md,
        }}
      >
        {icon ? <Icon name={icon} color={p.textMuted} /> : null}
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder={placeholder}
          placeholderTextColor={p.textMuted}
          accessibilityLabel={label ?? placeholder}
          style={
            {
              flex: 1,
              fontFamily: d.font,
              fontSize: d.type.body,
              color: p.text,
              paddingVertical: d.space.sm,
              textAlign: 'auto',
              outlineStyle: 'none',
            } as unknown as TextStyle
          }
        />
      </View>
    </View>
  );
}

export function Select({
  label,
  options,
  initial,
}: {
  label: string;
  options: string[];
  initial: string;
}) {
  const { d, p } = useTheme();
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const radius = d.key === 'warm' ? d.radius.md : d.radius.md;
  return (
    <View style={{ gap: d.space.xs }}>
      <Txt v="caption" muted weight="medium">
        {label}
      </Txt>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(!open)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: p.surface,
          borderWidth: 1,
          borderColor: open ? p.accent : p.border,
          borderRadius: radius,
          paddingHorizontal: d.space.md,
          paddingVertical: d.space.sm,
        }}
      >
        <Txt>{value}</Txt>
        <Icon name="chevronDown" color={p.textMuted} />
      </Pressable>
      {open ? (
        <View
          style={{
            backgroundColor: p.surface,
            borderWidth: 1,
            borderColor: p.border,
            borderRadius: radius,
            overflow: 'hidden',
          }}
        >
          {options.map((o) => (
            <Pressable
              key={o}
              onPress={() => {
                setValue(o);
                setOpen(false);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: d.space.sm,
                paddingHorizontal: d.space.md,
                paddingVertical: d.space.sm,
                backgroundColor: o === value ? p.accentSoft : 'transparent',
              }}
            >
              <Txt
                color={o === value ? p.onAccentSoft : p.text}
                style={{ flex: 1 }}
              >
                {o}
              </Txt>
              {o === value ? (
                <Icon name="check" color={p.onAccentSoft} />
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function Toggle({
  label,
  initial = false,
}: {
  label: string;
  initial?: boolean;
}) {
  const { d, p } = useTheme();
  const [on, setOn] = useState(initial);
  const w = d.key === 'crisp' ? 32 : 44;
  const h = d.key === 'crisp' ? 18 : 26;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      onPress={() => setOn(!on)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: d.space.sm }}
    >
      <Txt style={{ flex: 1 }}>{label}</Txt>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: h / 2,
          padding: 3,
          backgroundColor: on ? p.accent : p.border,
          alignItems: on ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          style={{
            width: h - 6,
            height: h - 6,
            borderRadius: (h - 6) / 2,
            backgroundColor: on ? p.onAccent : p.surface,
          }}
        />
      </View>
    </Pressable>
  );
}

export function Checkbox({
  label,
  initial = false,
}: {
  label: string;
  initial?: boolean;
}) {
  const { d, p } = useTheme();
  const [on, setOn] = useState(initial);
  const size = d.key === 'crisp' ? 16 : 20;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={() => setOn(!on)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: d.space.sm }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: d.key === 'warm' ? size / 2 : d.radius.sm,
          borderWidth: 1.5,
          borderColor: on ? p.accent : p.textMuted,
          backgroundColor: on ? p.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on ? <Icon name="check" size={size - 4} color={p.onAccent} /> : null}
      </View>
      <Txt style={{ flex: 1 }}>{label}</Txt>
    </Pressable>
  );
}

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'accent' | 'signal' | 'success';
}) {
  const { d, p } = useTheme();
  const fg = {
    neutral: p.textMuted,
    accent: p.onAccentSoft,
    signal: p.signal,
    success: p.success,
  }[tone];
  const bg = tone === 'accent' ? p.accentSoft : p.surfaceAlt;
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: d.key === 'crisp' ? d.radius.sm : d.radius.pill,
        paddingHorizontal: d.space.sm,
        paddingVertical: 2,
        alignSelf: 'flex-start',
      }}
    >
      <Txt v="caption" weight="medium" color={fg}>
        {label}
      </Txt>
    </View>
  );
}

export function Banner({
  text,
  tone,
}: {
  text: string;
  tone: 'info' | 'error';
}) {
  const { d, p } = useTheme();
  const color = tone === 'error' ? p.danger : p.onAccentSoft;
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: d.space.sm,
        alignItems: 'flex-start',
        padding: d.space.md,
        borderRadius: d.radius.md,
        backgroundColor: tone === 'error' ? p.surfaceAlt : p.accentSoft,
        borderStartWidth: 4,
        borderStartColor: tone === 'error' ? p.danger : p.accent,
      }}
    >
      <Icon name={tone === 'error' ? 'alert' : 'cloud'} color={color} />
      <Txt
        color={tone === 'error' ? p.text : p.onAccentSoft}
        style={{ flex: 1 }}
      >
        {text}
      </Txt>
    </View>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const { d, p } = useTheme();
  const pill = d.key === 'warm';
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: p.surfaceAlt,
        borderRadius: pill ? d.radius.pill : d.radius.md,
        padding: 3,
        alignSelf: 'flex-start',
      }}
    >
      {options.map((o) => {
        const active = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o)}
            style={{
              paddingHorizontal: d.space.md,
              paddingVertical: d.space.xs,
              borderRadius: pill ? d.radius.pill : d.radius.sm,
              backgroundColor: active ? p.surface : 'transparent',
              boxShadow: active ? '0 1px 2px rgba(0,0,0,0.12)' : 'none',
            }}
          >
            <Txt
              v="caption"
              weight={active ? 'bold' : 'medium'}
              muted={!active}
            >
              {o}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  trailing,
  chevron,
  divider = true,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  chevron?: boolean;
  divider?: boolean;
}) {
  const { d, p } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: d.space.md,
        paddingVertical: d.space.sm,
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: p.border,
      }}
    >
      {icon}
      <View style={{ flex: 1, gap: 1 }}>
        <Txt numberOfLines={1}>{title}</Txt>
        {subtitle ? (
          <Txt v="caption" muted numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevron" color={p.textMuted} /> : null}
    </View>
  );
}

export function EmptyState() {
  const { d, p, t } = useTheme();
  return (
    <View
      style={{ alignItems: 'center', gap: d.space.sm, padding: d.space.lg }}
    >
      <Icon name="inbox" size={d.type.display} color={p.textMuted} />
      <Txt v="heading">{t.emptyTitle}</Txt>
      <Txt muted style={{ textAlign: 'center' }}>
        {t.emptyBody}
      </Txt>
    </View>
  );
}

export function LoadingState() {
  const { d, p, t } = useTheme();
  return (
    <View
      style={{ alignItems: 'center', gap: d.space.sm, padding: d.space.lg }}
    >
      <ActivityIndicator color={p.accent} />
      <Txt muted>{t.loading}</Txt>
    </View>
  );
}

export function ErrorState() {
  const { d, p, t } = useTheme();
  return (
    <View
      style={{ alignItems: 'center', gap: d.space.sm, padding: d.space.lg }}
    >
      <Icon name="alert" size={d.type.title + 4} color={p.danger} />
      <Txt v="heading">{t.errorTitle}</Txt>
      <Button label={t.retry} kind="secondary" small />
    </View>
  );
}

export function Sheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { d, p, t } = useTheme();
  if (!open) return null;
  return (
    <View
      style={{
        position: 'fixed' as 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'flex-end',
        alignItems: 'center',
        zIndex: 50,
      }}
    >
      <Pressable
        accessibilityLabel={t.close}
        onPress={onClose}
        style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}
      />
      <View
        style={{
          width: '100%',
          maxWidth: 560,
          backgroundColor: p.surface,
          borderTopStartRadius: d.radius.lg + 4,
          borderTopEndRadius: d.radius.lg + 4,
          padding: d.space.lg,
          paddingBottom: d.space.xl + 40,
          gap: d.space.md,
        }}
      >
        <View
          style={{
            alignSelf: 'center',
            width: 40,
            height: 4,
            borderRadius: 2,
            backgroundColor: p.border,
          }}
        />
        <Txt v="title">{t.sheetTitle}</Txt>
        <Txt muted>{t.sheetBody}</Txt>
        <ListRow
          icon={<Icon name="calendar" color={p.accent} />}
          title={t.agenda}
          chevron
        />
        <ListRow
          icon={<Icon name="tasks" color={p.accent} />}
          title={t.addTask}
          chevron
        />
        <ListRow
          icon={<Icon name="note" color={p.accent} />}
          title={t.notes}
          chevron
          divider={false}
        />
        <Button label={t.close} kind="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

/** Every kit component, in a block each variant places in its own layout. */
export function KitShowcase({ columns }: { columns: number }) {
  const { d, t } = useTheme();
  const [seg, setSeg] = useState(t.today);
  const [sheet, setSheet] = useState(false);
  const cellWidth = columns >= 3 ? '31%' : columns === 2 ? '48%' : '100%';
  const cell = { width: cellWidth, minWidth: 260, flexGrow: 1 } as ViewStyle;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d.grid.gap }}>
      <Card title={t.buttons} style={cell} flat>
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d.space.sm }}
        >
          <Button label={t.primary} icon="check" />
          <Button label={t.secondary} kind="secondary" />
          <Button label={t.ghost} kind="ghost" icon="arrow" />
          <Button label={t.danger} kind="danger" />
        </View>
        <Segmented
          options={[t.today, t.week, t.month]}
          value={seg}
          onChange={setSeg}
        />
        <Button
          label={t.sheet}
          kind="secondary"
          icon="plus"
          onPress={() => setSheet(true)}
        />
      </Card>
      <Card title={t.inputs} style={cell} flat>
        <TextField label={t.nameLabel} placeholder={t.namePlaceholder} />
        <Select
          label={t.selectLabel}
          options={t.selectOptions}
          initial={t.selectValue}
        />
        <Toggle label={t.switchLabel} initial />
        <Checkbox label={t.checkLabel} />
      </Card>
      <Card title={t.badges} style={cell} flat>
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d.space.sm }}
        >
          <Badge label={t.badgeNew} tone="accent" />
          <Badge label={t.badgeDue} tone="signal" />
          <Badge label={t.badgeDone} tone="success" />
          <Badge label="+3" />
        </View>
        <Banner tone="info" text={t.bannerInfo} />
        <Banner tone="error" text={t.bannerError} />
      </Card>
      <Card title={t.states} style={{ width: '100%' }} flat>
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d.space.md }}
        >
          <View style={{ flex: 1, minWidth: 220 }}>
            <EmptyState />
          </View>
          <View style={{ flex: 1, minWidth: 220 }}>
            <LoadingState />
          </View>
          <View style={{ flex: 1, minWidth: 220 }}>
            <ErrorState />
          </View>
        </View>
      </Card>
      <Sheet open={sheet} onClose={() => setSheet(false)} />
    </View>
  );
}

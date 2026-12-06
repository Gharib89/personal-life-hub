// PROTOTYPE (#103), throwaway. Crisp dense: a sidebar (a top strip below 768 px), a toolbar, a KPI strip,
// then a tight grid of flat, bordered Modules. The primary affordance is navigation and scanning; the kit
// is a sidebar item.
import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { todayDates } from './copy';
import {
  Badge,
  Button,
  Card,
  Icon,
  KitShowcase,
  TextField,
  Txt,
  useTheme,
} from './kit';
import type { IconName } from './kit';
import { Wordmark } from './Logo';
import {
  AgendaBody,
  ModuleGrid,
  NoteBody,
  RatesBody,
  TasksBody,
  WeatherBody,
  useColumns,
} from './modules';

type Section = 'home' | 'kit';

export function CrispVariant() {
  const { d, p, t, lang, rtl } = useTheme();
  const cols = useColumns();
  const { width } = useWindowDimensions();
  const sidebar = width >= 768;
  const [section, setSection] = useState<Section>('home');
  const dates = todayDates(lang);
  const nav: {
    key: Section | 'x';
    icon: IconName;
    label: string;
    count?: string;
  }[] = [
    { key: 'home', icon: 'home', label: t.home },
    { key: 'x', icon: 'calendar', label: t.agenda, count: '3' },
    { key: 'x', icon: 'tasks', label: t.tasks, count: '2' },
    { key: 'x', icon: 'note', label: t.notes },
    { key: 'x', icon: 'money', label: t.rates },
    { key: 'kit', icon: 'grid', label: t.kit },
    { key: 'x', icon: 'settings', label: t.settings },
  ];
  const navItems = nav.map((n) => {
    const active = n.key === section;
    return (
      <Pressable
        key={n.label}
        onPress={() => n.key !== 'x' && setSection(n.key)}
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: d.space.sm,
          paddingHorizontal: d.space.sm,
          paddingVertical: d.space.sm - 1,
          borderRadius: d.radius.md,
          backgroundColor: active
            ? p.accentSoft
            : hovered
              ? p.surfaceAlt
              : 'transparent',
        })}
      >
        <Icon name={n.icon} size={16} color={active ? p.text : p.textMuted} />
        <Txt
          weight={active ? 'bold' : 'medium'}
          muted={!active}
          style={sidebar ? { flex: 1 } : undefined}
        >
          {n.label}
        </Txt>
        {n.count && sidebar ? (
          <Txt v="caption" muted>
            {n.count}
          </Txt>
        ) : null}
      </Pressable>
    );
  });

  return (
    <View
      style={{
        flex: 1,
        flexDirection: sidebar ? 'row' : 'column',
        backgroundColor: p.bg,
      }}
    >
      {sidebar ? (
        <View
          style={{
            width: 216,
            borderEndWidth: 1,
            borderEndColor: p.border,
            backgroundColor: p.surface,
            padding: d.space.md,
            gap: d.space.lg,
          }}
        >
          <Wordmark size={28} />
          <View style={{ gap: 2 }}>{navItems}</View>
        </View>
      ) : (
        <View
          style={{
            backgroundColor: p.surface,
            borderBottomWidth: 1,
            borderBottomColor: p.border,
            padding: d.space.md,
            gap: d.space.sm,
          }}
        >
          <Wordmark size={26} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 2 }}>{navItems}</View>
          </ScrollView>
        </View>
      )}

      <ScrollView style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: d.space.md,
            paddingHorizontal: d.space.lg,
            paddingVertical: d.space.md,
            borderBottomWidth: 1,
            borderBottomColor: p.border,
          }}
        >
          <View style={{ flex: 1, minWidth: 200 }}>
            <Txt v="title">{section === 'kit' ? t.kit : t.today}</Txt>
            <Txt v="caption" muted>
              {dates.gregorian} · {dates.hijri}
            </Txt>
          </View>
          <View style={{ width: 260 }}>
            <TextField placeholder={t.search} icon="search" />
          </View>
          <Button label={t.addTask} icon="plus" small />
        </View>

        <View
          style={{ padding: d.space.lg, gap: d.space.lg, paddingBottom: 120 }}
        >
          {section === 'home' ? (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  borderWidth: 1,
                  borderColor: p.border,
                  borderRadius: d.radius.md,
                  backgroundColor: p.surface,
                }}
              >
                <Kpi
                  label={t.agenda}
                  value="3"
                  hint={rtl ? '09:30 ←' : '09:30 →'}
                />
                <Kpi label={t.tasks} value="2 / 3" hint={t.badgeDue} signal />
                <Kpi label={t.weather} value="24°" hint={t.clear} />
                <Kpi label={t.usdEgp} value="48.92" hint="+0.3%" last />
              </View>
              <ModuleGrid
                items={[
                  {
                    key: 'agenda',
                    span: 2,
                    rows: 3,
                    node: (
                      <Mod title={t.agenda} count="3">
                        <AgendaBody dense />
                      </Mod>
                    ),
                  },
                  {
                    key: 'tasks',
                    span: 1,
                    rows: 3,
                    node: (
                      <Mod title={t.tasks} count="2">
                        <TasksBody />
                      </Mod>
                    ),
                  },
                  {
                    key: 'weather',
                    span: 1,
                    rows: 2,
                    node: (
                      <Mod title={t.weather}>
                        <WeatherBody compact />
                      </Mod>
                    ),
                  },
                  {
                    key: 'rates',
                    span: 1,
                    rows: 2,
                    node: (
                      <Mod title={t.rates}>
                        <RatesBody />
                      </Mod>
                    ),
                  },
                  {
                    key: 'note',
                    span: 2,
                    rows: 2,
                    node: (
                      <Mod title={t.notes}>
                        <NoteBody />
                      </Mod>
                    ),
                  },
                ]}
              />
              <Txt v="caption" muted>
                {t.gridNote(cols)}
              </Txt>
            </>
          ) : (
            <KitShowcase columns={cols >= 4 ? 3 : cols} />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Kpi({
  label,
  value,
  hint,
  signal,
  last,
}: {
  label: string;
  value: string;
  hint: string;
  signal?: boolean;
  last?: boolean;
}) {
  const { d, p } = useTheme();
  return (
    <View
      style={{
        flexGrow: 1,
        minWidth: 150,
        padding: d.space.md,
        gap: 2,
        borderEndWidth: last ? 0 : 1,
        borderEndColor: p.border,
      }}
    >
      <Txt v="caption" muted weight="medium" numberOfLines={1}>
        {label}
      </Txt>
      <Txt v="title" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Txt>
      <Txt v="caption" color={signal ? p.signal : p.textMuted}>
        {hint}
      </Txt>
    </View>
  );
}

function Mod({
  title,
  count,
  children,
}: {
  title: string;
  count?: string;
  children: React.ReactNode;
}) {
  const { d, p } = useTheme();
  return (
    <Card
      flat
      style={{ flex: 1, padding: d.space.md, gap: d.space.sm }}
      action={
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: d.space.xs,
          }}
        >
          {count ? <Badge label={count} /> : null}
          <Icon name="chevron" size={16} color={p.textMuted} />
        </View>
      }
      title={title}
    >
      {children}
    </Card>
  );
}

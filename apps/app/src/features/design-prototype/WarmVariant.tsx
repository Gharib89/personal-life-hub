// PROTOTYPE (#103), throwaway. Warm regional: a teal hero band that carries the day (both calendars,
// sun times), Module chips, soft rounded cards, and a floating pill nav with an add button. The primary
// affordance is the add button; the kit lives behind the nav's Kit tab.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { todayDates } from './copy';
import { Card, Icon, KitShowcase, Sheet, Txt, useTheme } from './kit';
import type { IconName } from './kit';
import { Mark } from './Logo';
import {
  AgendaBody,
  ModuleGrid,
  NoteBody,
  RatesBody,
  TasksBody,
  WeatherBody,
  useColumns,
} from './modules';

export function WarmVariant() {
  const { d, p, t, lang } = useTheme();
  const cols = useColumns();
  const [tab, setTab] = useState<'home' | 'kit'>('home');
  const [sheet, setSheet] = useState(false);
  const dates = todayDates(lang);
  const pad = cols === 1 ? d.space.md : d.space.xl;
  // In dark, a full-strength teal band glares; the hero drops to the soft accent instead.
  const dark = p === d.palettes.dark;
  const heroBg = dark ? p.accentSoft : p.accent;
  const onHero = dark ? p.onAccentSoft : p.onAccent;
  const chips = [t.agenda, t.tasks, t.weather, t.rates, t.notes, t.habits];
  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <ScrollView style={{ flex: 1 }}>
        <View
          style={{
            backgroundColor: heroBg,
            borderBottomStartRadius: d.radius.lg + 12,
            borderBottomEndRadius: d.radius.lg + 12,
            paddingHorizontal: pad,
            paddingTop: d.space.lg,
            paddingBottom: d.space.xl + 8,
            gap: d.space.lg,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: d.space.sm,
            }}
          >
            <View
              style={{
                padding: 3,
                borderRadius: 999,
                backgroundColor: onHero,
              }}
            >
              <Mark size={30} />
            </View>
            <Txt v="title" color={onHero} style={{ flex: 1 }}>
              {lang === 'ar' ? 'مورو' : 'Morrow'}
            </Txt>
            <Icon name="bell" color={onHero} />
          </View>
          <View
            style={{
              gap: d.space.xs,
              maxWidth: 1100,
              width: '100%',
              alignSelf: 'center',
            }}
          >
            <Txt color={onHero} style={{ opacity: 0.85 }}>
              {dates.gregorian}
            </Txt>
            <Txt v="display" color={onHero}>
              {t.greeting}
            </Txt>
            <Txt color={onHero} style={{ opacity: 0.85 }}>
              {dates.hijri}
            </Txt>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: d.space.sm,
                marginTop: d.space.sm,
              }}
            >
              <HeroChip icon="sunrise" text={`${t.sunrise} 06:31`} />
              <HeroChip icon="sunset" text={`${t.sunset} 16:59`} />
              <HeroChip icon="sun" text="24° · Cairo" />
            </View>
          </View>
        </View>

        <View
          style={{
            width: '100%',
            maxWidth: 1100 + pad * 2,
            alignSelf: 'center',
            paddingHorizontal: pad,
            paddingTop: d.space.lg,
            paddingBottom: 180,
            gap: d.space.lg,
          }}
        >
          {tab === 'home' ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: d.space.sm }}>
                  {chips.map((c, i) => (
                    <View
                      key={c}
                      style={{
                        paddingHorizontal: d.space.md,
                        paddingVertical: d.space.xs + 2,
                        borderRadius: d.radius.pill,
                        backgroundColor: i === 0 ? p.text : p.surface,
                        borderWidth: 1,
                        borderColor: i === 0 ? p.text : p.border,
                      }}
                    >
                      <Txt
                        v="caption"
                        weight="medium"
                        color={i === 0 ? p.bg : p.text}
                      >
                        {c}
                      </Txt>
                    </View>
                  ))}
                </View>
              </ScrollView>
              <ModuleGrid
                items={[
                  {
                    key: 'agenda',
                    span: 2,
                    rows: 3,
                    node: (
                      <Mod title={t.agenda} icon="calendar">
                        <AgendaBody />
                      </Mod>
                    ),
                  },
                  {
                    key: 'tasks',
                    span: 2,
                    rows: 3,
                    node: (
                      <Mod title={t.tasks} icon="tasks">
                        <TasksBody />
                      </Mod>
                    ),
                  },
                  {
                    key: 'rates',
                    span: 1,
                    rows: 2,
                    node: (
                      <Mod title={t.rates} icon="money">
                        <RatesBody />
                      </Mod>
                    ),
                  },
                  {
                    key: 'weather',
                    span: 1,
                    rows: 2,
                    node: (
                      <Mod title={t.weather} icon="cloud">
                        <WeatherBody compact />
                      </Mod>
                    ),
                  },
                  {
                    key: 'note',
                    span: 2,
                    rows: 2,
                    node: (
                      <Mod title={t.notes} icon="note">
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
            <>
              <Txt v="title">{t.kit}</Txt>
              <KitShowcase columns={cols >= 4 ? 3 : cols} />
            </>
          )}
        </View>
      </ScrollView>

      <View
        style={{
          position: 'fixed' as 'absolute',
          bottom: 72,
          alignSelf: 'center',
          flexDirection: 'row',
          alignItems: 'center',
          gap: d.space.xs,
          padding: d.space.xs,
          borderRadius: d.radius.pill,
          backgroundColor: p.surface,
          borderWidth: 1,
          borderColor: p.border,
          boxShadow: '0 10px 30px rgba(40,25,5,0.18)',
          zIndex: 20,
        }}
      >
        <NavTab
          icon="home"
          label={t.home}
          active={tab === 'home'}
          onPress={() => setTab('home')}
        />
        <Pressable
          accessibilityLabel={t.addTask}
          onPress={() => setSheet(true)}
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: p.signal,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="plus" color={p.surface} size={26} />
        </Pressable>
        <NavTab
          icon="grid"
          label={t.kit}
          active={tab === 'kit'}
          onPress={() => setTab('kit')}
        />
      </View>
      <Sheet open={sheet} onClose={() => setSheet(false)} />
    </View>
  );
}

function HeroChip({ icon, text }: { icon: IconName; text: string }) {
  const { d, p } = useTheme();
  const color = p === d.palettes.dark ? p.onAccentSoft : p.onAccent;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: d.space.xs,
        paddingHorizontal: d.space.md,
        paddingVertical: d.space.xs,
        borderRadius: d.radius.pill,
        backgroundColor: 'rgba(255,255,255,0.14)',
      }}
    >
      <Icon name={icon} color={color} size={16} />
      <Txt v="caption" color={color} weight="medium">
        {text}
      </Txt>
    </View>
  );
}

function NavTab({
  icon,
  label,
  active,
  onPress,
}: {
  icon: IconName;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { d, p } = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: d.space.xs,
        paddingHorizontal: d.space.md,
        paddingVertical: d.space.sm,
        borderRadius: d.radius.pill,
        backgroundColor: active ? p.accentSoft : 'transparent',
      }}
    >
      <Icon name={icon} color={active ? p.onAccentSoft : p.textMuted} />
      <Txt
        v="caption"
        weight="medium"
        color={active ? p.onAccentSoft : p.textMuted}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

function Mod({
  title,
  icon,
  children,
}: {
  title: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  const { d, p } = useTheme();
  return (
    <Card
      style={{ flex: 1, borderWidth: 0 }}
      title={title}
      action={
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: p.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size={d.type.body + 1} color={p.onAccentSoft} />
        </View>
      }
    >
      {children}
    </Card>
  );
}

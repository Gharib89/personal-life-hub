// PROTOTYPE (#103), throwaway. Calm: a top bar, an airy centred column, a big greeting, then the grid
// and the kit below it. The primary affordance is reading; actions stay quiet.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { todayDates } from './copy';
import {
  Button,
  Card,
  Icon,
  KitShowcase,
  Segmented,
  TextField,
  Txt,
  useTheme,
} from './kit';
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

export function CalmVariant() {
  const { d, p, t, lang } = useTheme();
  const cols = useColumns();
  const [range, setRange] = useState(t.today);
  const dates = todayDates(lang);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: p.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: d.space.lg,
          paddingHorizontal: d.space.xl,
          paddingVertical: d.space.md,
          borderBottomWidth: 1,
          borderBottomColor: p.border,
          backgroundColor: p.surface,
        }}
      >
        <Wordmark />
        <View
          style={{
            flex: 1,
            maxWidth: 420,
            display: cols === 1 ? 'none' : 'flex',
          }}
        >
          <TextField placeholder={t.search} icon="search" />
        </View>
        <View style={{ flex: cols === 1 ? 1 : 0 }} />
        <Pressable accessibilityLabel="bell">
          <Icon name="bell" color={p.textMuted} />
        </Pressable>
        <Pressable accessibilityLabel={t.settings}>
          <Icon name="settings" color={p.textMuted} />
        </Pressable>
      </View>

      <View
        style={{
          width: '100%',
          maxWidth: 1200,
          alignSelf: 'center',
          paddingHorizontal: cols === 1 ? d.space.md : d.space.xl,
          paddingTop: d.space.xl,
          paddingBottom: 120,
          gap: d.space.xl,
        }}
      >
        <View style={{ gap: d.space.sm }}>
          <Txt muted>
            {dates.gregorian} · {dates.hijri}
          </Txt>
          <Txt v="display" weight="regular">
            {t.greeting}
          </Txt>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: d.space.md,
              marginTop: d.space.sm,
            }}
          >
            <Segmented
              options={[t.today, t.week, t.month]}
              value={range}
              onChange={setRange}
            />
            <View style={{ flexDirection: 'row', gap: d.space.sm }}>
              <Button label={t.arrange} kind="ghost" icon="grid" />
              <Button label={t.addTask} icon="plus" />
            </View>
          </View>
        </View>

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
              key: 'weather',
              span: 2,
              rows: 2,
              node: (
                <Mod title={t.weather} icon="cloud">
                  <WeatherBody />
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
              key: 'note',
              span: 1,
              rows: 2,
              node: (
                <Mod title={t.notes} icon="note">
                  <NoteBody />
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
          ]}
        />
        <Txt v="caption" muted>
          {t.gridNote(cols)}
        </Txt>

        <View style={{ gap: d.space.md }}>
          <Txt v="title">{t.kit}</Txt>
          <KitShowcase columns={cols >= 4 ? 3 : cols} />
        </View>
      </View>
    </ScrollView>
  );
}

function Mod({
  title,
  icon,
  children,
}: {
  title: string;
  icon: 'calendar' | 'cloud' | 'money' | 'note' | 'tasks';
  children: React.ReactNode;
}) {
  return (
    <Card title={title} icon={icon} style={{ flex: 1 }}>
      {children}
    </Card>
  );
}

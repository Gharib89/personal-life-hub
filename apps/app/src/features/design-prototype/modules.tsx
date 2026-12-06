// PROTOTYPE (#103), throwaway: the ADR 0015 grid and placeholder Module bodies with sample data.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Badge, Checkbox, Icon, ListRow, Txt, useTheme } from './kit';

/** ADR 0015: 4 columns at >= 1024 px, 2 at 768-1023, 1 below. */
export function useColumns() {
  const { width } = useWindowDimensions();
  return width >= 1024 ? 4 : width >= 768 ? 2 : 1;
}

export type GridItem = {
  key: string;
  span: number;
  rows: number;
  node: ReactNode;
};

/** A Layout flows its Modules in order; a span clamps to the columns available; rows are 80 px. */
export function ModuleGrid({ items }: { items: GridItem[] }) {
  const { d } = useTheme();
  const cols = useColumns();
  const [width, setWidth] = useState(0);
  const gap = d.grid.gap;
  const colW = (width - gap * (cols - 1)) / cols;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}
    >
      {width > 0
        ? items.map((m) => {
            const span = Math.min(m.span, cols);
            return (
              <View
                key={m.key}
                style={{
                  width: span * colW + (span - 1) * gap,
                  height: m.rows * d.grid.rowHeight + (m.rows - 1) * gap,
                }}
              >
                {m.node}
              </View>
            );
          })
        : null}
    </View>
  );
}

export function AgendaBody({ dense }: { dense?: boolean }) {
  const { d, p, t } = useTheme();
  return (
    <View>
      {t.events.map((e, i) => (
        <ListRow
          key={e.time}
          divider={i < t.events.length - 1}
          icon={
            <View
              style={{
                width: dense ? 44 : 52,
                paddingVertical: 2,
                borderRadius: d.radius.sm,
                backgroundColor: i === 0 ? p.accentSoft : p.surfaceAlt,
                alignItems: 'center',
              }}
            >
              <Txt
                v="caption"
                weight="bold"
                color={i === 0 ? p.onAccentSoft : p.text}
              >
                {e.time}
              </Txt>
            </View>
          }
          title={e.title}
          subtitle={e.place}
          chevron={!dense}
        />
      ))}
    </View>
  );
}

export function TasksBody() {
  const { d, t } = useTheme();
  return (
    <View style={{ gap: d.space.sm }}>
      {t.taskList.map((task) => (
        <View
          key={task.title}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: d.space.sm,
          }}
        >
          <View style={{ flex: 1 }}>
            <Checkbox label={task.title} initial={task.done} />
          </View>
          <Badge
            label={task.tag}
            tone={
              task.done
                ? 'success'
                : task.tag === t.taskList[0].tag
                  ? 'signal'
                  : 'neutral'
            }
          />
        </View>
      ))}
    </View>
  );
}

export function WeatherBody({ compact }: { compact?: boolean }) {
  const { d, p, t } = useTheme();
  return (
    <View style={{ gap: d.space.sm }}>
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: d.space.sm }}
      >
        <Icon name="sun" size={d.type.display} color={p.signal} />
        <Txt v="display">24°</Txt>
        <Txt muted style={{ flex: 1 }}>
          {t.clear}
        </Txt>
      </View>
      {compact ? null : (
        <View
          style={{ flexDirection: 'row', gap: d.space.md, flexWrap: 'wrap' }}
        >
          <Stat icon="sunrise" label={t.sunrise} value="06:31" />
          <Stat icon="sunset" label={t.sunset} value="16:59" />
          <Stat icon="drop" label={t.humidity} value="48%" />
        </View>
      )}
    </View>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: 'sunrise' | 'sunset' | 'drop';
  label: string;
  value: string;
}) {
  const { d, p } = useTheme();
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: d.space.xs }}
    >
      <Icon name={icon} color={p.textMuted} size={d.type.body} />
      <Txt v="caption" muted>
        {label}
      </Txt>
      <Txt v="caption" weight="bold">
        {value}
      </Txt>
    </View>
  );
}

export function RatesBody() {
  const { d, p, t } = useTheme();
  const rows = [
    { label: t.usdEgp, value: '48.92', delta: '+0.3%', up: true },
    { label: t.gold21, value: '4,215', delta: '−0.8%', up: false },
  ];
  return (
    <View style={{ gap: d.space.sm }}>
      {rows.map((r) => (
        <View
          key={r.label}
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            gap: d.space.sm,
          }}
        >
          <Txt v="caption" muted style={{ flex: 1 }} numberOfLines={1}>
            {r.label}
          </Txt>
          <Txt weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
            {r.value}
          </Txt>
          <Txt v="caption" color={r.up ? p.success : p.danger}>
            {r.delta}
          </Txt>
        </View>
      ))}
    </View>
  );
}

export function NoteBody() {
  const { d, t } = useTheme();
  return (
    <View style={{ gap: d.space.xs }}>
      <Txt weight="medium">{t.noteTitle}</Txt>
      <Txt muted numberOfLines={3}>
        {t.noteBody}
      </Txt>
    </View>
  );
}

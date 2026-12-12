import type { TranslationKey } from '../../core/i18n';
import type { IconName, ModuleSize } from '../../core/ui';
import type { LayoutRecord, ModuleRecord } from '../../core/sync';
import { PRAYER_SIZES } from '../prayer/sizes';
import { RATES_SIZES } from '../rates';

export type { LayoutRecord, ModuleRecord };

export type ModuleKey =
  'calendar' | 'tasks' | 'notes' | 'weather' | 'prayer_times' | 'rates';

/** What the dashboard needs to place a Module: its name, icon and the sizes its feature declares (ADR 0015). */
export type ModuleDefinition = {
  key: ModuleKey;
  titleKey: `module.${ModuleKey}`;
  icon: IconName;
  minSize: ModuleSize;
  defaultSize: ModuleSize;
  /** Which Saved Locations the Module reads, if it needs a place (ADR 0003): every one, or the Default. */
  reads?: 'every' | 'default';
};

// Placeholders, 1x2 at least and 2x3 by default, until each Module's feature ticket replaces its own
// with the sizes its entry point declares. The order is the default Layout's.
const placeholder = (key: ModuleKey, icon: IconName): ModuleDefinition => ({
  key,
  titleKey: `module.${key}`,
  icon,
  minSize: { span: 1, rows: 2 },
  defaultSize: { span: 2, rows: 3 },
});

export const MODULES: readonly ModuleDefinition[] = [
  placeholder('calendar', 'calendar'),
  placeholder('tasks', 'tasks'),
  placeholder('notes', 'note'),
  { ...placeholder('weather', 'cloud'), reads: 'every' },
  {
    ...placeholder('prayer_times', 'sunrise'),
    ...PRAYER_SIZES,
    reads: 'default',
  },
  { key: 'rates', titleKey: 'module.rates', icon: 'money', ...RATES_SIZES },
];

const byKey = new Map(MODULES.map((m) => [m.key, m]));
export const moduleDefinition = (key: ModuleKey) => byKey.get(key)!;

export type DestinationKey = 'home' | 'calendar' | 'tasks' | 'notes';

/**
 * Where the app's navigation goes: the one list the tab bar, the top bar's links and the Add chooser read.
 * `module` is the Module whose being disabled hides the destination (Home has none); `addKey` names what Add
 * creates there, and is null where nothing can be created.
 */
export type Destination = {
  key: DestinationKey;
  href: '/' | '/calendar' | '/tasks' | '/notes';
  icon: IconName;
  labelKey: TranslationKey;
  module: ModuleKey | null;
  addKey: TranslationKey | null;
};

/**
 * The screens a Module opens from its card, which are not destinations: each shows inside the shell with Home
 * current in the top bar and tab bar, and Back returns to Home. `name` is its route file in the shell group.
 */
export const MODULE_SCREENS: readonly { module: ModuleKey; name: string }[] = [
  { module: 'prayer_times', name: 'prayer' },
];

export const DESTINATIONS: readonly Destination[] = [
  {
    key: 'home',
    href: '/',
    icon: 'home',
    labelKey: 'dashboard.title',
    module: null,
    addKey: null,
  },
  {
    key: 'calendar',
    href: '/calendar',
    icon: 'calendar',
    labelKey: 'module.calendar',
    module: 'calendar',
    addKey: 'dashboard.addEvent',
  },
  {
    key: 'tasks',
    href: '/tasks',
    icon: 'tasks',
    labelKey: 'module.tasks',
    module: 'tasks',
    addKey: 'dashboard.addTask',
  },
  {
    key: 'notes',
    href: '/notes',
    icon: 'note',
    labelKey: 'module.notes',
    module: 'notes',
    addKey: 'dashboard.addNote',
  },
];

/** Which greeting an hour of the User's day (0 to 23) gets: morning before 12:00, afternoon before 17:00. */
export const greetingKey = (
  hour: number,
): 'dashboard.morning' | 'dashboard.afternoon' | 'dashboard.evening' =>
  hour < 12
    ? 'dashboard.morning'
    : hour < 17
      ? 'dashboard.afternoon'
      : 'dashboard.evening';

/** The destinations whose Module is enabled, Home always among them. */
export const visibleDestinations = (
  enabled: ReadonlySet<ModuleKey>,
): Destination[] =>
  DESTINATIONS.filter((d) => d.module === null || enabled.has(d.module));

/** The grid's largest Module: every column by 8 rows (ADR 0015). */
export const MAX_SIZE: ModuleSize = { span: 4, rows: 8 };

/** One stored Layout entry, as the backend validates it. */
export type LayoutItem = ModuleSize & { module: ModuleKey; hidden: boolean };
export type ShownModule = ModuleSize & { module: ModuleKey };

export type LayoutPlatform = 'web' | 'mobile';

/** A browser, a phone's included, shows the web Layout; the Android and iOS apps the mobile one. */
export const platformOf = (os: string): LayoutPlatform =>
  os === 'web' ? 'web' : 'mobile';

/** A Layout row's synced JSON text; anything unreadable is the default Layout. */
export function parseItems(text: string | null | undefined): LayoutItem[] {
  try {
    const parsed: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is LayoutItem =>
        typeof i === 'object' &&
        i !== null &&
        byKey.has(i.module) &&
        typeof i.span === 'number' &&
        typeof i.rows === 'number' &&
        typeof i.hidden === 'boolean',
    );
  } catch {
    return [];
  }
}

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(n)));

function clampSize(key: ModuleKey, { span, rows }: ModuleSize): ModuleSize {
  const { minSize } = moduleDefinition(key);
  return {
    span: clamp(span, minSize.span, MAX_SIZE.span),
    rows: clamp(rows, minSize.rows, MAX_SIZE.rows),
  };
}

// The stored entries, each Module once, then every enabled Module with no entry at its default size, so an
// empty Layout is the default one. A disabled Module's entry stays where it is, unseen.
function complete(
  items: LayoutItem[],
  enabled: ReadonlySet<ModuleKey>,
): LayoutItem[] {
  const seen = new Set<ModuleKey>();
  const full = items.filter((i) => !seen.has(i.module) && seen.add(i.module));
  for (const m of MODULES)
    if (enabled.has(m.key) && !seen.has(m.key))
      full.push({ module: m.key, ...m.defaultSize, hidden: false });
  return full;
}

/** What a Layout shows, in order and clamped to each Module's sizes, and the enabled Modules it hides. */
export function arrange(
  items: LayoutItem[],
  enabled: ReadonlySet<ModuleKey>,
): { shown: ShownModule[]; hidden: ModuleKey[] } {
  const full = complete(items, enabled).filter((i) => enabled.has(i.module));
  return {
    shown: full
      .filter((i) => !i.hidden)
      .map((i) => ({ module: i.module, ...clampSize(i.module, i) })),
    hidden: full.filter((i) => i.hidden).map((i) => i.module),
  };
}

export type LayoutAction =
  | { kind: 'move'; module: ModuleKey; by: number }
  | { kind: 'resize'; module: ModuleKey; size: ModuleSize }
  | { kind: 'hide' | 'remove' | 'add'; module: ModuleKey }
  | { kind: 'reset' };

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * How many places a card dragged by `by` moves among the shown cards at `rects`: to the card its centre lands
 * on, or the nearest one when it lands between cards.
 */
export function dropMove(
  rects: Rect[],
  from: number,
  by: { x: number; y: number },
): number {
  const own = rects[from];
  if (!own) return 0;
  const x = own.x + own.width / 2 + by.x;
  const y = own.y + own.height / 2 + by.y;
  const distance = (r: Rect) =>
    Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y);
  let to = rects.findIndex(
    (r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height,
  );
  if (to < 0)
    to = rects.reduce(
      (best, r, i) => (distance(r) < distance(rects[best]!) ? i : best),
      0,
    );
  return to - from;
}

/**
 * The size to store when a resize on `columns` columns asks for `next`, worked out from the width the grid shows
 * (a stored span clamped to `columns`), so a step or drag starts from what the User sees. A stored span wider than
 * the screen is never rewritten while the Module still fills it (ADR 0015): a change of height alone, a widening
 * the screen cannot show, or a narrowing below the Module's minimum span keeps it.
 */
function resized(
  { module, ...stored }: ShownModule,
  columns: number,
  change: (shown: ModuleSize) => ModuleSize,
): ModuleSize {
  const next = clampSize(
    module,
    change({ ...stored, span: Math.min(stored.span, columns) }),
  );
  const fills = next.span >= columns && stored.span >= columns;
  return { span: fills ? stored.span : next.span, rows: next.rows };
}

/**
 * The size a resize handle dragged by `by` asks for, in whole columns and rows of `cell` px each (gap
 * included) on a grid of `cell.columns`; the handle sits at the card's end, so in right-to-left a drag to the
 * left widens it.
 */
export function dragResize(
  stored: ShownModule,
  by: { x: number; y: number },
  cell: { columns: number; column: number; row: number },
  rtl: boolean,
): ModuleSize {
  return resized(stored, cell.columns, ({ span, rows }) => ({
    span: span + Math.round(((rtl ? -1 : 1) * by.x) / cell.column),
    rows: rows + Math.round(by.y / cell.row),
  }));
}

/**
 * The arranging actions a screen reader offers on a Module in Arrange mode, the card being one accessibility
 * element there: every one-step move and resize, and hiding and removing it.
 */
export const ARRANGE_STEPS = [
  'moveEarlier',
  'moveLater',
  'wider',
  'narrower',
  'taller',
  'shorter',
  'hide',
  'remove',
] as const;
export type ArrangeStep = (typeof ARRANGE_STEPS)[number];

/** The action one step asks for on `stored`, shown on `columns` columns. */
export function arrangeStep(
  step: ArrangeStep,
  stored: ShownModule,
  columns: number,
): LayoutAction {
  const { module } = stored;
  if (step === 'moveEarlier') return { kind: 'move', module, by: -1 };
  if (step === 'moveLater') return { kind: 'move', module, by: 1 };
  if (step === 'hide' || step === 'remove') return { kind: step, module };
  const size = resized(stored, columns, ({ span, rows }) => ({
    span: span + (step === 'wider' ? 1 : step === 'narrower' ? -1 : 0),
    rows: rows + (step === 'taller' ? 1 : step === 'shorter' ? -1 : 0),
  }));
  return { kind: 'resize', module, size };
}

/** Whether a step changes anything: a resize the grid or the Module's size bounds refuse leaves its size as stored. */
export function arrangeStepChanges(
  step: ArrangeStep,
  stored: ShownModule,
  columns: number,
): boolean {
  const action = arrangeStep(step, stored, columns);
  return (
    action.kind !== 'resize' ||
    action.size.span !== stored.span ||
    action.size.rows !== stored.rows
  );
}

/**
 * The Layout after one arranging action, written out in full. A move steps past shown Modules only; hide keeps
 * a Module's place and size for when it is added back, and remove forgets them, so it comes back last at its
 * default size. Reset is the empty, default Layout. An action that changes nothing returns `items` itself,
 * so the caller writes nothing and a no-op never meets another device's arrangement as a Sync Conflict.
 */
export function applyLayoutAction(
  items: LayoutItem[],
  enabled: ReadonlySet<ModuleKey>,
  action: LayoutAction,
): LayoutItem[] {
  if (action.kind === 'reset') return items.length === 0 ? items : [];
  const full = complete(items, enabled);
  const at = full.findIndex((i) => i.module === action.module);
  if (at < 0) return items;
  const current = full[at]!;
  const replace = (next: LayoutItem) =>
    full.map((i) => (i === current ? next : i));
  switch (action.kind) {
    case 'move': {
      const visible = full.filter((i) => enabled.has(i.module) && !i.hidden);
      const target = visible[visible.indexOf(current) + action.by];
      if (action.by === 0 || !target) return items;
      const rest = full.filter((i) => i !== current);
      const to = rest.indexOf(target) + (action.by > 0 ? 1 : 0);
      return [...rest.slice(0, to), current, ...rest.slice(to)];
    }
    case 'resize': {
      const size = clampSize(current.module, action.size);
      if (size.span === current.span && size.rows === current.rows)
        return items;
      return replace({ ...current, ...size });
    }
    case 'hide':
    case 'add': {
      const hidden = action.kind === 'hide';
      return current.hidden === hidden
        ? items
        : replace({ ...current, hidden });
    }
    case 'remove': {
      const { span, rows } = moduleDefinition(current.module).defaultSize;
      const removed = { module: current.module, span, rows, hidden: true };
      // Already removed: stored last, hidden, at its default size, with no Module appended after it.
      const alreadyRemoved =
        full.length === items.length &&
        at === full.length - 1 &&
        current.hidden &&
        current.span === span &&
        current.rows === rows;
      return alreadyRemoved
        ? items
        : [...full.filter((i) => i !== current), removed];
    }
  }
}

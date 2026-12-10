import { describe, expect, it } from 'vitest';
import {
  ARRANGE_STEPS,
  DESTINATIONS,
  MODULES,
  greetingKey,
  visibleDestinations,
  arrange,
  arrangeStep,
  arrangeStepChanges,
  dragResize,
  dropMove,
  applyLayoutAction,
  parseItems,
  platformOf,
} from '../model';
import type { LayoutAction, LayoutItem, ModuleKey } from '../model';

const all = new Set<ModuleKey>(MODULES.map((m) => m.key));
const item = (
  module: ModuleKey,
  span = 2,
  rows = 3,
  hidden = false,
): LayoutItem => ({ module, span, rows, hidden });
const shownKeys = (items: LayoutItem[], enabled = all) =>
  arrange(items, enabled).shown.map((m) => m.module);

describe('platformOf', () => {
  it('gives the web Layout to a browser and the mobile Layout to a phone app', () => {
    expect(platformOf('web')).toBe('web');
    expect(platformOf('android')).toBe('mobile');
    expect(platformOf('ios')).toBe('mobile');
  });
});

describe('parseItems', () => {
  it('reads the synced JSON text, and treats anything unreadable as the default Layout', () => {
    expect(parseItems(JSON.stringify([item('notes')]))).toEqual([
      item('notes'),
    ]);
    expect(parseItems('not json')).toEqual([]);
    expect(parseItems(null)).toEqual([]);
  });
});

describe('arrange', () => {
  it('shows every enabled Module in catalog order at its default size on the default Layout', () => {
    const { shown, hidden } = arrange([], all);
    expect(shown).toEqual(
      MODULES.map((m) => ({ module: m.key, ...m.defaultSize })),
    );
    expect(hidden).toEqual([]);
  });

  it('places Prayer Times at 2 columns by 2 rows on the default Layout, the size its design is drawn at', () => {
    const { shown } = arrange([], all);
    expect(shown.find((m) => m.module === 'prayer_times')).toEqual({
      module: 'prayer_times',
      span: 2,
      rows: 2,
    });
  });

  it('follows the stored order and sizes, and puts an enabled Module with no entry last', () => {
    const { shown } = arrange(
      [item('weather', 4, 2), item('notes', 1, 5)],
      all,
    );
    expect(shown.slice(0, 2)).toEqual([
      { module: 'weather', span: 4, rows: 2 },
      { module: 'notes', span: 1, rows: 5 },
    ]);
    expect(shown.map((m) => m.module)).toEqual([
      'weather',
      'notes',
      'calendar',
      'tasks',
      'prayer_times',
      'rates',
    ]);
  });

  it('shows each Module at most once', () => {
    const { shown } = arrange([item('notes'), item('notes', 4)], all);
    expect(shown.filter((m) => m.module === 'notes')).toHaveLength(1);
  });

  it('keeps a hidden Module enabled but off the Layout', () => {
    const { shown, hidden } = arrange([item('tasks', 2, 3, true)], all);
    expect(shown.map((m) => m.module)).not.toContain('tasks');
    expect(hidden).toEqual(['tasks']);
  });

  it('never shows a disabled Module, on either Layout, whatever its entry says', () => {
    const enabled = new Set<ModuleKey>(['calendar', 'tasks']);
    const { shown, hidden } = arrange(
      [item('weather'), item('notes', 1, 2, true), item('tasks')],
      enabled,
    );
    expect(shown.map((m) => m.module)).toEqual(['tasks', 'calendar']);
    expect(hidden).toEqual([]);
  });

  it('clamps a stored size to the Module minimum and the grid maximum', () => {
    const { shown } = arrange([{ ...item('notes'), span: 9, rows: 1 }], all);
    expect(shown[0]).toEqual({ module: 'notes', span: 4, rows: 2 });
  });
});

describe('applyLayoutAction', () => {
  const web = [item('calendar'), item('tasks'), item('notes')];

  it('moves a Module earlier and later past the shown Modules only', () => {
    const hiddenMiddle = [
      item('calendar'),
      item('tasks', 2, 3, true),
      item('notes'),
    ];
    const later = applyLayoutAction(hiddenMiddle, all, {
      kind: 'move',
      module: 'calendar',
      by: 1,
    });
    expect(shownKeys(later).slice(0, 2)).toEqual(['notes', 'calendar']);
    const earlier = applyLayoutAction(web, all, {
      kind: 'move',
      module: 'notes',
      by: -1,
    });
    expect(shownKeys(earlier).slice(0, 3)).toEqual([
      'calendar',
      'notes',
      'tasks',
    ]);
  });

  it('returns the stored Layout itself for an action that changes nothing, so nothing is written', () => {
    const atMax = [item('tasks', 4, 8)];
    const hidden = [item('tasks', 2, 3, true)];
    const removed = applyLayoutAction(web, all, {
      kind: 'remove',
      module: 'tasks',
    });
    const empty: LayoutItem[] = [];
    const cases: [LayoutItem[], LayoutAction][] = [
      [web, { kind: 'move', module: 'calendar', by: -1 }],
      [web, { kind: 'move', module: 'rates', by: 1 }],
      [web, { kind: 'move', module: 'tasks', by: 0 }],
      [atMax, { kind: 'resize', module: 'tasks', size: { span: 9, rows: 9 } }],
      [web, { kind: 'add', module: 'tasks' }],
      [hidden, { kind: 'hide', module: 'tasks' }],
      [removed, { kind: 'remove', module: 'tasks' }],
      [empty, { kind: 'reset' }],
    ];
    for (const [items, action] of cases)
      expect(applyLayoutAction(items, all, action)).toBe(items);
  });

  it('moves a Module that had no entry yet, writing the whole order down', () => {
    const moved = applyLayoutAction([], all, {
      kind: 'move',
      module: 'tasks',
      by: -1,
    });
    expect(shownKeys(moved)).toEqual([
      'tasks',
      'calendar',
      'notes',
      'weather',
      'prayer_times',
      'rates',
    ]);
  });

  it('resizes within the Module minimum and every column by 8 rows', () => {
    const grown = applyLayoutAction(web, all, {
      kind: 'resize',
      module: 'tasks',
      size: { span: 7, rows: 12 },
    });
    expect(arrange(grown, all).shown[1]).toEqual({
      module: 'tasks',
      span: 4,
      rows: 8,
    });
    const shrunk = applyLayoutAction(web, all, {
      kind: 'resize',
      module: 'tasks',
      size: { span: 0, rows: 0 },
    });
    expect(arrange(shrunk, all).shown[1]).toEqual({
      module: 'tasks',
      span: 1,
      rows: 2,
    });
  });

  it('hides a Module in place, and adding it back restores its place and size', () => {
    const sized = applyLayoutAction(web, all, {
      kind: 'resize',
      module: 'tasks',
      size: { span: 4, rows: 6 },
    });
    const hidden = applyLayoutAction(sized, all, {
      kind: 'hide',
      module: 'tasks',
    });
    expect(arrange(hidden, all).hidden).toEqual(['tasks']);
    const back = applyLayoutAction(hidden, all, {
      kind: 'add',
      module: 'tasks',
    });
    expect(arrange(back, all).shown[1]).toEqual({
      module: 'tasks',
      span: 4,
      rows: 6,
    });
  });

  it('removes a Module, so adding it back puts it last at its default size', () => {
    const sized = applyLayoutAction(web, all, {
      kind: 'resize',
      module: 'calendar',
      size: { span: 4, rows: 6 },
    });
    const removed = applyLayoutAction(sized, all, {
      kind: 'remove',
      module: 'calendar',
    });
    expect(arrange(removed, all).hidden).toEqual(['calendar']);
    const back = applyLayoutAction(removed, all, {
      kind: 'add',
      module: 'calendar',
    });
    const shown = arrange(back, all).shown;
    expect(shown.at(-1)).toEqual({ module: 'calendar', span: 2, rows: 3 });
  });

  it('resets to the default Layout', () => {
    expect(applyLayoutAction(web, all, { kind: 'reset' })).toEqual([]);
  });

  it("keeps a disabled Module's entry, so enabling it again restores its place", () => {
    const enabled = new Set<ModuleKey>([
      'calendar',
      'tasks',
      'weather',
      'prayer_times',
    ]);
    const stored = [item('notes', 4, 6), item('calendar'), item('tasks')];
    const moved = applyLayoutAction(stored, enabled, {
      kind: 'move',
      module: 'tasks',
      by: -1,
    });
    expect(arrange(moved, all).shown.slice(0, 3)).toEqual([
      { module: 'notes', span: 4, rows: 6 },
      { module: 'tasks', span: 2, rows: 3 },
      { module: 'calendar', span: 2, rows: 3 },
    ]);
  });
});

describe('dropMove', () => {
  // Two 100x100 cards on the first row and one below them.
  const rects = [
    { x: 0, y: 0, width: 100, height: 100 },
    { x: 120, y: 0, width: 100, height: 100 },
    { x: 0, y: 120, width: 220, height: 100 },
  ];

  it('moves a dragged card to the place of the card it is dropped on', () => {
    expect(dropMove(rects, 0, { x: 130, y: 10 })).toBe(1);
    expect(dropMove(rects, 0, { x: 40, y: 150 })).toBe(2);
    expect(dropMove(rects, 2, { x: -40, y: -150 })).toBe(-2);
  });

  it('moves nothing when dropped where it started, and to the nearest card when dropped between cards', () => {
    expect(dropMove(rects, 1, { x: 5, y: 5 })).toBe(0);
    expect(dropMove(rects, 0, { x: 2, y: 400 })).toBe(2);
  });
});

describe('dragResize', () => {
  it('turns a resize drag into whole columns and rows, along the reading direction', () => {
    const cell = { columns: 4, column: 100, row: 80 };
    const size = { module: 'tasks' as const, span: 2, rows: 3 };
    expect(dragResize(size, { x: 160, y: 90 }, cell, false)).toEqual({
      span: 4,
      rows: 4,
    });
    expect(dragResize(size, { x: 90, y: -90 }, cell, true)).toEqual({
      span: 1,
      rows: 2,
    });
  });
});

describe('arrangeStepChanges', () => {
  it('says a resize the grid or the size bounds refuse changes nothing, so its menu item can be disabled', () => {
    const wide = { module: 'tasks' as const, span: 4, rows: 3 };
    expect(arrangeStepChanges('wider', wide, 1)).toBe(false);
    expect(arrangeStepChanges('narrower', wide, 1)).toBe(false);
    expect(arrangeStepChanges('taller', wide, 1)).toBe(true);
    expect(arrangeStepChanges('narrower', wide, 2)).toBe(true);
    expect(arrangeStepChanges('hide', wide, 1)).toBe(true);
  });
});

describe('arrangeStep', () => {
  const tasks = { module: 'tasks' as const, span: 2, rows: 3 };

  it('offers a screen reader a move earlier and later, one step wider, narrower, taller and shorter, and hide and remove', () => {
    expect(ARRANGE_STEPS).toEqual([
      'moveEarlier',
      'moveLater',
      'wider',
      'narrower',
      'taller',
      'shorter',
      'hide',
      'remove',
    ]);
    expect(ARRANGE_STEPS.map((step) => arrangeStep(step, tasks, 4))).toEqual([
      { kind: 'move', module: 'tasks', by: -1 },
      { kind: 'move', module: 'tasks', by: 1 },
      { kind: 'resize', module: 'tasks', size: { span: 3, rows: 3 } },
      { kind: 'resize', module: 'tasks', size: { span: 1, rows: 3 } },
      { kind: 'resize', module: 'tasks', size: { span: 2, rows: 4 } },
      { kind: 'resize', module: 'tasks', size: { span: 2, rows: 2 } },
      { kind: 'hide', module: 'tasks' },
      { kind: 'remove', module: 'tasks' },
    ]);
  });

  it('steps from the width the grid shows, so narrower on two columns visibly narrows a four-column Module', () => {
    const wide = { module: 'tasks' as const, span: 4, rows: 3 };
    expect(arrangeStep('narrower', wide, 2)).toEqual({
      kind: 'resize',
      module: 'tasks',
      size: { span: 1, rows: 3 },
    });
    expect(
      dragResize(
        wide,
        { x: -160, y: 0 },
        { columns: 2, column: 160, row: 80 },
        false,
      ),
    ).toEqual({ span: 1, rows: 3 });
    expect(arrangeStep('wider', { ...wide, span: 1 }, 2)).toEqual({
      kind: 'resize',
      module: 'tasks',
      size: { span: 2, rows: 3 },
    });
  });

  it('keeps the stored width when a resize on a narrower screen leaves the Module filling it (ADR 0015)', () => {
    const wide = { module: 'tasks' as const, span: 4, rows: 3 };
    expect(arrangeStep('taller', wide, 1)).toEqual({
      kind: 'resize',
      module: 'tasks',
      size: { span: 4, rows: 4 },
    });
    expect(arrangeStep('wider', wide, 2)).toEqual({
      kind: 'resize',
      module: 'tasks',
      size: { span: 4, rows: 3 },
    });
    expect(
      dragResize(
        { module: 'tasks', span: 2, rows: 3 },
        { x: 0, y: 200 },
        { columns: 1, column: 400, row: 80 },
        false,
      ),
    ).toEqual({ span: 2, rows: 6 });
  });

  it('keeps the stored width when a narrowing on one column asks for less than the Module can be', () => {
    const wide = { module: 'tasks' as const, span: 4, rows: 3 };
    expect(arrangeStep('narrower', wide, 1)).toEqual({
      kind: 'resize',
      module: 'tasks',
      size: { span: 4, rows: 3 },
    });
    expect(
      dragResize(
        wide,
        { x: -2000, y: 0 },
        { columns: 1, column: 400, row: 80 },
        false,
      ),
    ).toEqual({ span: 4, rows: 3 });
  });
});

describe('destinations', () => {
  const keys = (enabled: ReadonlySet<ModuleKey>) =>
    visibleDestinations(enabled).map((d) => d.key);

  it('lists Home, Calendar, Tasks and Notes with their routes and what Add creates', () => {
    expect(DESTINATIONS.map((d) => [d.key, d.href, d.module])).toEqual([
      ['home', '/', null],
      ['calendar', '/calendar', 'calendar'],
      ['tasks', '/tasks', 'tasks'],
      ['notes', '/notes', 'notes'],
    ]);
    expect(DESTINATIONS.map((d) => d.addKey)).toEqual([
      null,
      'dashboard.addEvent',
      'dashboard.addTask',
      'dashboard.addNote',
    ]);
  });

  it('drops the destination of a disabled Module, and never Home', () => {
    expect(keys(all)).toEqual(['home', 'calendar', 'tasks', 'notes']);
    expect(keys(new Set<ModuleKey>(['tasks', 'weather']))).toEqual([
      'home',
      'tasks',
    ]);
    expect(keys(new Set())).toEqual(['home']);
  });
});

describe('greetingKey', () => {
  it('is morning before 12:00, afternoon before 17:00, evening after', () => {
    expect([0, 11, 12, 16, 17, 23].map(greetingKey)).toEqual([
      'dashboard.morning',
      'dashboard.morning',
      'dashboard.afternoon',
      'dashboard.afternoon',
      'dashboard.evening',
      'dashboard.evening',
    ]);
  });
});

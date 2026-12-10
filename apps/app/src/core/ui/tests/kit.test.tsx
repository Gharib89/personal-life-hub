// @vitest-environment happy-dom
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Dimensions, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Badge,
  Banner,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  Fab,
  Field,
  Menu,
  TabBar,
  TopBar,
  Wordmark,
  gridColumns,
  Icon,
  ListRow,
  LoadingState,
  moduleFrameSize,
  Screen,
  SegmentedTabs,
  Select,
  Sheet,
  Switch,
  Text,
} from '../index';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { control, mark, palettes, radius } from '../tokens';
import { rnWebColour } from './rn-web';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let unmount: (() => Promise<void>) | undefined;

async function render(element: ReactNode) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(element));
  unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return container;
}

afterEach(async () => {
  await unmount?.();
  unmount = undefined;
});

const byTestId = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement;
const click = (el: HTMLElement) => act(async () => el.click());
// The colour of the innermost element holding `text`, which is the Text itself.
const inkOf = (root: ParentNode, text: string) =>
  [...root.querySelectorAll<HTMLElement>('*')]
    .filter((el) => el.textContent === text)
    .at(-1)?.style.color;

// react-native-web resolves start/end against the nearest `dir`, as the web build does under `dir="rtl"`.
const Dir = ({
  dir,
  children,
}: {
  dir: 'ltr' | 'rtl';
  children: ReactNode;
}) => <View {...({ dir } as ViewProps)}>{children}</View>;

describe('theme', () => {
  // The dark case is in theme-dark.test.tsx: react-native-web reads the device setting once, as it loads.
  it('follows the device: light tokens when it does not prefer dark', async () => {
    const root = await render(<Screen testID="screen">{null}</Screen>);
    expect(byTestId(root, 'screen').style.backgroundColor).toBe(
      rnWebColour(palettes.light.bg),
    );
  });

  it('sets text in IBM Plex Sans with IBM Plex Sans Arabic behind it', async () => {
    const root = await render(<Text testID="t">مورو Morrow</Text>);
    const family = byTestId(root, 't').style.fontFamily;
    expect(family).toContain('IBMPlexSans_400Regular');
    expect(family).toContain('IBMPlexSansArabic_400Regular');
  });
});

describe('right-to-left', () => {
  it('mirrors directional icons only in right-to-left', async () => {
    const rtl = await render(
      <Dir dir="rtl">
        <Icon name="chevron" />
        <Icon name="calendar" />
      </Dir>,
    );
    expect(byTestId(rtl, 'icon-chevron-right').style.transform).toContain(
      'scaleX(-1)',
    );
    expect(byTestId(rtl, 'icon-calendar').style.transform).toBe('');
    await unmount?.();

    const ltr = await render(
      <Dir dir="ltr">
        <Icon name="chevron" />
      </Dir>,
    );
    expect(byTestId(ltr, 'icon-chevron-right').style.transform).toBe('');
  });

  it('mirrors the back icon only in right-to-left', async () => {
    const rtl = await render(
      <Dir dir="rtl">
        <Icon name="back" />
      </Dir>,
    );
    expect(byTestId(rtl, 'icon-chevron-left').style.transform).toContain(
      'scaleX(-1)',
    );
    await unmount?.();

    const ltr = await render(
      <Dir dir="ltr">
        <Icon name="back" />
      </Dir>,
    );
    expect(byTestId(ltr, 'icon-chevron-left').style.transform).toBe('');
  });

  it('puts start-side edges on the right under dir="rtl"', async () => {
    const rtl = await render(
      <Dir dir="rtl">
        <Banner testID="banner" tone="info">
          Sync is paused
        </Banner>
      </Dir>,
    );
    const banner = byTestId(rtl, 'banner');
    expect(banner.style.borderRightWidth).toBe('4px');
    expect(banner.style.borderLeftWidth).toBe('');
  });
});

describe('controls', () => {
  it('Button calls onPress, and not when disabled', async () => {
    const onPress = vi.fn();
    const root = await render(
      <>
        <Button testID="on" title="Save" onPress={onPress} />
        <Button testID="off" title="Save" onPress={onPress} disabled />
      </>,
    );
    await click(byTestId(root, 'on'));
    await click(byTestId(root, 'off'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(byTestId(root, 'off').getAttribute('aria-disabled')).toBe('true');
  });

  it('Button highlight fills with `highlight` and writes its label in `onHighlight`', async () => {
    const root = await render(
      <Button testID="add" kind="highlight" title="Add" onPress={() => {}} />,
    );
    expect(byTestId(root, 'add').style.backgroundColor).toBe(
      rnWebColour(palettes.light.highlight),
    );
    expect(inkOf(byTestId(root, 'add'), 'Add')).toBe(
      rnWebColour(palettes.light.onHighlight),
    );
  });

  it('Field labels its input', async () => {
    const root = await render(
      <Field label="Display name" value="Mona" onChangeText={() => {}} />,
    );
    expect(root.textContent).toContain('Display name');
    expect(root.querySelector('input')?.getAttribute('aria-label')).toBe(
      'Display name',
    );
  });

  it('Switch and Checkbox report their state and toggle', async () => {
    function Both() {
      const [on, setOn] = useState(false);
      const [checked, setChecked] = useState(true);
      return (
        <>
          <Switch
            testID="switch"
            label="Show hijri dates"
            value={on}
            onValueChange={setOn}
          />
          <Checkbox
            testID="check"
            label="Remind me"
            value={checked}
            onValueChange={setChecked}
          />
        </>
      );
    }
    const root = await render(<Both />);
    expect(byTestId(root, 'switch').getAttribute('aria-checked')).toBe('false');
    await click(byTestId(root, 'switch'));
    expect(byTestId(root, 'switch').getAttribute('aria-checked')).toBe('true');

    expect(byTestId(root, 'check').getAttribute('aria-checked')).toBe('true');
    await click(byTestId(root, 'check'));
    expect(byTestId(root, 'check').getAttribute('aria-checked')).toBe('false');
  });

  it('Select opens its options and picks one', async () => {
    const onChange = vi.fn();
    const root = await render(
      <Select
        testID="tz"
        label="Time zone"
        value="Africa/Cairo"
        options={[
          { value: 'Africa/Cairo', label: 'Africa/Cairo' },
          { value: 'Asia/Riyadh', label: 'Asia/Riyadh' },
        ]}
        onChange={onChange}
      />,
    );
    expect(root.textContent).not.toContain('Asia/Riyadh');
    await click(byTestId(root, 'tz'));
    // ARIA allows an option only inside a listbox.
    const listbox = root.querySelector('[role="listbox"]');
    expect(
      listbox?.querySelector('[role="option"][aria-selected="true"]')
        ?.textContent,
    ).toBe('Africa/Cairo');
    await click(byTestId(root, 'tz-option-Asia/Riyadh'));
    expect(onChange).toHaveBeenCalledWith('Asia/Riyadh');
    expect(root.textContent).not.toContain('Asia/Riyadh');
  });

  it('Select with a search opens its options in a sheet, narrowed to those whose label contains the text, in any case', async () => {
    const onChange = vi.fn();
    const root = await render(
      <Select
        testID="cur"
        label="Currency"
        search={{ label: 'Search currencies', close: 'Close' }}
        value="EUR"
        options={['EUR', 'EGP', 'GBP', 'USD'].map((c) => ({
          value: c,
          label: c,
        }))}
        onChange={onChange}
      />,
    );
    await click(byTestId(root, 'cur'));
    // The sheet's Modal portals out of the component, so its content is under the body.
    const options = () =>
      [...document.body.querySelectorAll('[role="option"]')].map(
        (o) => o.textContent,
      );
    expect(
      document.body
        .querySelector('[role="dialog"]')
        ?.getAttribute('aria-label'),
    ).toBe('Currency');
    expect(options()).toEqual(['EUR', 'EGP', 'GBP', 'USD']);

    const search = byTestId(document.body, 'cur-search') as HTMLInputElement;
    expect(search.getAttribute('aria-label')).toBe('Search currencies');
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set?.call(search, 'e');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(options()).toEqual(['EUR', 'EGP']);

    await click(byTestId(document.body, 'cur-option-EGP'));
    expect(onChange).toHaveBeenCalledWith('EGP');
    expect(byTestId(root, 'cur').getAttribute('aria-expanded')).toBe('false');
    // Opening it again starts from the whole list.
    await click(byTestId(root, 'cur'));
    expect(options()).toEqual(['EUR', 'EGP', 'GBP', 'USD']);
  });

  it('Select with a search opens under its field from 768 px and in a sheet below, its search the kit’s Text input', async () => {
    const width = document.documentElement.clientWidth;
    const setWidth = (value: number) =>
      act(async () => {
        Object.defineProperty(document.documentElement, 'clientWidth', {
          configurable: true,
          value,
        });
        window.dispatchEvent(new Event('resize'));
      });
    const select = (
      <Select
        testID="cur"
        label="Currency"
        search={{ label: 'Search currencies', close: 'Close' }}
        value="EUR"
        options={[{ value: 'EUR', label: 'EUR' }]}
        onChange={() => {}}
      />
    );
    try {
      await setWidth(390);
      let root = await render(select);
      await click(byTestId(root, 'cur'));
      expect(byTestId(document.body, 'sheet-close')).not.toBeNull();
      await unmount?.();

      await setWidth(768);
      root = await render(select);
      await click(byTestId(root, 'cur'));
      expect(byTestId(document.body, 'sheet-close')).toBeNull();
      expect(document.body.querySelector('[role="listbox"]')).not.toBeNull();
      // The Text input's box: the control height, a hairline border and the medium radius.
      const box = byTestId(document.body, 'cur-search').parentElement!;
      expect(box.style.minHeight).toBe(`${control.height}px`);
      expect(box.style.borderTopWidth).toBe(`${control.hairline}px`);
      expect(box.style.borderTopLeftRadius).toBe(`${radius.md}px`);
      // Its label stays visible over the field.
      expect(root.textContent).toContain('Currency');
      await unmount?.();

      // In Arabic the list hangs from the field's right edge, measured from the window's right.
      root = await render(<Dir dir="rtl">{select}</Dir>);
      await click(byTestId(root, 'cur'));
      const panel =
        document.body.querySelector('[role="listbox"]')!.parentElement!;
      expect(panel.style.left).toBe('');
      expect(panel.style.right).not.toBe('');
    } finally {
      await setWidth(width);
    }
  });

  it('Select with a hidden label shows no caption but keeps the label as its name', async () => {
    const root = await render(
      <Select
        testID="into"
        label="Into"
        hideLabel
        value="USD"
        options={[{ value: 'USD', label: 'USD' }]}
        onChange={() => {}}
      />,
    );
    expect(root.textContent).toBe('USD');
    expect(byTestId(root, 'into').getAttribute('aria-label')).toBe('Into');
  });

  it('SegmentedTabs marks the selected tab and reports a press', async () => {
    const onChange = vi.fn();
    const root = await render(
      <SegmentedTabs
        testID="range"
        value="today"
        options={[
          { value: 'today', label: 'Today' },
          { value: 'week', label: 'Week' },
        ]}
        onChange={onChange}
      />,
    );
    expect(byTestId(root, 'range-today').getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(byTestId(root, 'range-week').getAttribute('aria-selected')).toBe(
      'false',
    );
    await click(byTestId(root, 'range-week'));
    expect(onChange).toHaveBeenCalledWith('week');
  });

  it('Sheet shows its content only while visible', async () => {
    const onClose = vi.fn();
    await render(
      <Sheet visible={false} title="Add to today" onClose={onClose}>
        <Text>Pick one</Text>
      </Sheet>,
    );
    expect(document.body.textContent).not.toContain('Add to today');
    await unmount?.();

    await render(
      <Sheet visible title="Add to today" onClose={onClose} closeLabel="Close">
        <Text>Pick one</Text>
      </Sheet>,
    );
    expect(document.body.textContent).toContain('Add to today');
    expect(document.body.textContent).toContain('Pick one');
    await click(byTestId(document.body, 'sheet-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('ends in a secondary Close at its own width on the end edge, never a full-width block', async () => {
    await render(
      <Sheet
        visible
        title="Add to today"
        onClose={() => {}}
        closeLabel="Close"
      />,
    );
    expect(byTestId(document.body, 'sheet-close').style.alignSelf).toBe(
      'flex-end',
    );
  });
});

describe('navigation', () => {
  const items = [
    { key: 'home', label: 'Home', icon: 'home' as const },
    { key: 'tasks', label: 'Tasks', icon: 'tasks' as const },
  ];
  const bar = (columns: number, onSettings = () => {}) => (
    <TopBar
      name="Morrow"
      links={items}
      active="tasks"
      onNavigate={() => {}}
      columns={columns}
      searchLabel="Search Events, Tasks and Notes"
      settingsLabel="Settings"
      onSettings={onSettings}
    />
  );

  it('TopBar shows the links and the search field at four columns, the active link in accent on accentSoft', async () => {
    const root = await render(bar(4));
    expect(byTestId(root, 'nav-home').textContent).toBe('Home');
    expect(byTestId(root, 'nav-tasks').textContent).toBe('Tasks');
    expect(byTestId(root, 'search-field').textContent).toBe(
      'Search Events, Tasks and Notes',
    );
    expect(byTestId(root, 'search')).toBeNull();
    expect(byTestId(root, 'nav-tasks').getAttribute('aria-current')).toBe(
      'page',
    );
    expect(byTestId(root, 'nav-home').getAttribute('aria-current')).toBeNull();
    expect(byTestId(root, 'nav-tasks').style.backgroundColor).toBe(
      rnWebColour(palettes.light.accentSoft),
    );
    expect(inkOf(byTestId(root, 'nav-tasks'), 'Tasks')).toBe(
      rnWebColour(palettes.light.accent),
    );
    expect(byTestId(root, 'top-bar').style.backgroundColor).toBe(
      rnWebColour(palettes.light.surface),
    );
  });

  it('TopBar keeps the links but shows search as an icon button at two columns, as on a tablet', async () => {
    const root = await render(bar(2));
    expect(byTestId(root, 'nav-home').textContent).toBe('Home');
    expect(byTestId(root, 'search-field')).toBeNull();
    expect(byTestId(root, 'search').getAttribute('aria-label')).toBe(
      'Search Events, Tasks and Notes',
    );
  });

  it('TopBar drops the links and swaps the search field for an icon button at one column', async () => {
    const root = await render(bar(1));
    expect(byTestId(root, 'nav-home')).toBeNull();
    expect(byTestId(root, 'search-field')).toBeNull();
    expect(byTestId(root, 'search').getAttribute('aria-label')).toBe(
      'Search Events, Tasks and Notes',
    );
  });

  it.each([1, 2, 4])('TopBar has no bell at %i columns', async (columns) => {
    const root = await render(bar(columns));
    expect(byTestId(root, 'bell')).toBeNull();
    expect(root.querySelector('[aria-label="Notifications"]')).toBeNull();
  });

  it('TopBar reports a link press and calls the settings handler', async () => {
    const onSettings = vi.fn();
    const onNavigate = vi.fn();
    const root = await render(
      <TopBar
        name="Morrow"
        links={items}
        active="home"
        onNavigate={onNavigate}
        columns={4}
        searchLabel="Search"
        settingsLabel="Settings"
        onSettings={onSettings}
      />,
    );
    await click(byTestId(root, 'nav-tasks'));
    expect(onNavigate).toHaveBeenCalledWith('tasks');
    await click(byTestId(root, 'open-preferences'));
    expect(onSettings).toHaveBeenCalledOnce();
  });

  it('TabBar lists its items, marks the active one and reports a press', async () => {
    const onNavigate = vi.fn();
    const root = await render(
      <SafeAreaInsetsContext.Provider
        value={{ top: 0, bottom: 34, left: 0, right: 44 }}
      >
        <TabBar items={items} active="tasks" onNavigate={onNavigate} />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(byTestId(root, 'tab-home').textContent).toBe('Home');
    expect(byTestId(root, 'tab-tasks').getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(byTestId(root, 'tab-home').getAttribute('aria-selected')).toBe(
      'false',
    );
    expect(inkOf(byTestId(root, 'tab-tasks'), 'Tasks')).toBe(
      rnWebColour(palettes.light.accent),
    );
    expect(inkOf(byTestId(root, 'tab-home'), 'Home')).toBe(
      rnWebColour(palettes.light.textMuted),
    );
    // It stands clear of the gesture bar, and of a landscape notch on either side.
    expect(byTestId(root, 'tab-bar').style.paddingBottom).toBe('34px');
    expect(byTestId(root, 'tab-bar').style.paddingLeft).toBe('44px');
    expect(byTestId(root, 'tab-bar').style.paddingRight).toBe('44px');
    await click(byTestId(root, 'tab-home'));
    expect(onNavigate).toHaveBeenCalledWith('home');
  });

  it('Menu shows its title and content only while visible, and its scrim closes it', async () => {
    const onClose = vi.fn();
    const anchor = {
      current: {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => cb(100, 50, 80, 40),
      },
    } as never;
    await render(
      <Menu visible={false} anchor={anchor} onClose={onClose} title="Create">
        <Text>Event</Text>
      </Menu>,
    );
    expect(document.body.textContent).not.toContain('Create');
    await unmount?.();

    await render(
      <Menu
        visible
        anchor={anchor}
        onClose={onClose}
        title="Create"
        closeLabel="Close"
      >
        <Text>Event</Text>
      </Menu>,
    );
    expect(document.body.textContent).toContain('Create');
    expect(document.body.textContent).toContain('Event');
    // The scrim is read as closing the menu, not as a second copy of its title.
    expect(
      byTestId(document.body, 'menu-scrim').getAttribute('aria-label'),
    ).toBe('Close');
    await click(byTestId(document.body, 'menu-scrim'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('Menu draws no panel until its trigger is measured, on every open', async () => {
    let measured: (() => void) | undefined;
    const anchor = {
      current: {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => {
          measured = () => cb(100, 50, 80, 40);
        },
      },
    } as never;
    const panel = () => document.querySelector('[data-testid="menu-panel"]');
    let setVisible: (visible: boolean) => void = () => {};
    function Host() {
      const [visible, set] = useState(true);
      setVisible = set;
      return (
        <Menu
          visible={visible}
          anchor={anchor}
          onClose={() => {}}
          title="Create"
        />
      );
    }
    await render(<Host />);
    expect(panel()).toBeNull();
    await act(async () => measured?.());
    expect(panel()).not.toBeNull();
    // Reopened, it waits for a fresh measure rather than drawing at the last position.
    await act(async () => setVisible(false));
    await act(async () => setVisible(true));
    expect(panel()).toBeNull();
    await act(async () => measured?.());
    expect(panel()).not.toBeNull();
  });

  it('Menu sits under its trigger, on the trigger end edge: the window edge in left-to-right, the trigger start in right-to-left', async () => {
    const trigger = (
      cb: (x: number, y: number, w: number, h: number) => void,
    ) => cb(100, 50, 80, 40);
    const anchor = { current: { measureInWindow: trigger } };
    const panel = () =>
      document.querySelector<HTMLElement>(
        '[data-testid="menu-panel"]',
      ) as HTMLElement;
    const menu = (
      <Menu
        visible
        anchor={anchor as never}
        onClose={() => {}}
        title="Create"
      />
    );
    const width = document.documentElement.clientWidth;
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: 1280,
    });
    await act(async () => window.dispatchEvent(new Event('resize')));

    await render(<Dir dir="ltr">{menu}</Dir>);
    expect(panel().style.top).toBe('96px');
    // 1280 - 100 - 80: the trigger's end edge, measured from the window's end.
    expect(panel().style.right).toBe('1100px');
    await unmount?.();

    await render(<Dir dir="rtl">{menu}</Dir>);
    expect(panel().style.top).toBe('96px');
    expect(panel().style.left).toBe('100px');

    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: width,
    });
    await act(async () => window.dispatchEvent(new Event('resize')));
  });

  it('Menu drops a measure that lands after it closed, so the next open never draws at that stale position', async () => {
    let answer: ((...n: number[]) => void) | undefined;
    const anchor = {
      current: {
        measureInWindow: (cb: (...n: number[]) => void) => {
          answer = cb;
        },
      },
    };
    const menu = (visible: boolean) => (
      <Menu
        visible={visible}
        anchor={anchor as never}
        onClose={() => {}}
        title="Create"
      />
    );
    const panel = () => document.querySelector('[data-testid="menu-panel"]');
    const root = createRoot(document.createElement('div'));
    try {
      await act(async () => root.render(menu(true)));
      const late = answer!;
      await act(async () => root.render(menu(false)));
      await act(async () => late(10, 10, 80, 40));
      answer = undefined;
      await act(async () => root.render(menu(true)));
      // The new measure has not answered yet.
      expect(panel()).toBeNull();
    } finally {
      await act(async () => root.unmount());
    }
  });

  it('Menu and Sheet lay out in the direction around them, though their Modal portals out of it', async () => {
    const anchor = {
      current: {
        measureInWindow: (cb: (...n: number[]) => void) => cb(0, 0, 10, 10),
      },
    };
    for (const dir of ['rtl', 'ltr'] as const) {
      await render(
        <Dir dir={dir}>
          <Menu
            visible
            anchor={anchor as never}
            onClose={() => {}}
            title="Create"
          />
          <Sheet visible title="Add to today" onClose={() => {}} />
        </Dir>,
      );
      // By label, innermost: react-native-web's Modal is a dialog element of its own, named by the same title.
      for (const label of ['Create', 'Add to today'])
        expect(
          [...document.querySelectorAll(`[aria-label="${label}"]`)]
            .at(-1)
            ?.closest('[dir]')
            ?.getAttribute('dir'),
        ).toBe(dir);
      await unmount?.();
    }
  });

  it('Wordmark writes the Arabic name with the Latin one under it, and draws the Module-grid mark', async () => {
    const root = await render(<Wordmark name="مورو" subtitle="Morrow" />);
    expect(root.textContent).toBe('موروMorrow');
    const image = root.querySelector('[role="img"]');
    expect(image?.getAttribute('aria-label')).toBe('مورو');
    expect(inkOf(root, 'Morrow')).toBe(rnWebColour(palettes.light.textMuted));
    expect(byTestId(root, 'wordmark-mark').style.backgroundColor).toBe(
      rnWebColour(mark.square),
    );
    // Three tiles, the first full and the other two faded, then the sun in the fourth cell.
    const tiles = [
      ...root.querySelectorAll<HTMLElement>('[data-testid="wordmark-tile"]'),
    ];
    expect(tiles.map((t) => t.style.backgroundColor)).toEqual(
      Array(3).fill(rnWebColour(mark.tile)),
    );
    expect(tiles.map((t) => t.style.opacity)).toEqual([
      '',
      String(mark.fadedTile),
      String(mark.fadedTile),
    ]);
    expect(byTestId(root, 'wordmark-sun').style.backgroundColor).toBe(
      rnWebColour(mark.sun),
    );
  });

  it('Wordmark sets its name at 0.62 times the mark, in weight 600 with 0.2 letter spacing', async () => {
    const root = await render(<Wordmark name="Morrow" />);
    const name = [...root.querySelectorAll<HTMLElement>('*')]
      .filter((el) => el.textContent === 'Morrow')
      .at(-1) as HTMLElement;
    expect(name.style.fontSize).toBe(`${0.62 * 32}px`);
    expect(name.style.letterSpacing).toBe('0.2px');
    expect(name.style.fontFamily).toMatch(/^IBMPlexSans_600SemiBold\b/);
  });

  it('Wordmark keeps an Arabic name at the heading size with no letter spacing', async () => {
    const root = await render(<Wordmark name="مورو" />);
    const name = [...root.querySelectorAll<HTMLElement>('*')]
      .filter((el) => el.textContent === 'مورو')
      .at(-1) as HTMLElement;
    expect(name.style.fontSize).toBe('17px');
    expect(name.style.letterSpacing).toBe('');
  });

  it('Wordmark has no subtitle line when none is given', async () => {
    const root = await render(<Wordmark name="Morrow" />);
    expect(root.textContent).toBe('Morrow');
  });

  it('Fab is a labelled button that reports a press', async () => {
    const onPress = vi.fn();
    const root = await render(
      <Fab testID="fab" label="Add" onPress={onPress} />,
    );
    expect(byTestId(root, 'fab').getAttribute('aria-label')).toBe('Add');
    expect(byTestId(root, 'fab').style.backgroundColor).toBe(
      rnWebColour(palettes.light.highlight),
    );
    await click(byTestId(root, 'fab'));
    expect(onPress).toHaveBeenCalledOnce();
  });
});

describe('ListRow', () => {
  it('is a button only when it can be pressed', async () => {
    const onPress = vi.fn();
    const root = await render(
      <View>
        <ListRow testID="static" title="Stand-up" />
        <ListRow testID="link" title="Settings" onPress={onPress} />
      </View>,
    );
    const still = byTestId(root, 'static');
    expect(still.getAttribute('role')).toBeNull();
    expect(still.getAttribute('aria-disabled')).toBeNull();
    expect(byTestId(root, 'link').getAttribute('role')).toBe('button');
    await click(byTestId(root, 'link'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('display', () => {
  it('renders the rest of the kit', async () => {
    const root = await render(
      <Screen>
        <Text variant="display">Good morning</Text>
        <Badge label="Due today" tone="signal" />
        <Banner tone="error">We couldn't save</Banner>
        <ListRow title="Stand-up" subtitle="Online" chevron />
        <EmptyState title="Nothing planned" body="Your day is clear." />
        <LoadingState label="Loading your day" />
        <ErrorState
          title="Couldn't load rates"
          retryLabel="Try again"
          onRetry={() => {}}
        />
      </Screen>,
    );
    for (const text of [
      'Good morning',
      'Due today',
      "We couldn't save",
      'Stand-up',
      'Online',
      'Nothing planned',
      'Loading your day',
      "Couldn't load rates",
      'Try again',
    ]) {
      expect(root.textContent).toContain(text);
    }
  });

  it("names landmarks and progress for assistive technology: Screen's main, LoadingState's spinner", async () => {
    const root = await render(
      <Screen>
        <LoadingState label="Loading your day" />
      </Screen>,
    );
    expect(root.querySelectorAll('main, [role="main"]')).toHaveLength(1);
    expect(
      root.querySelector('[role="progressbar"]')?.getAttribute('aria-label'),
    ).toBe('Loading your day');
  });

  it('Card sizes itself as a Module frame from the grid tokens', async () => {
    // The frame follows the window's column count; grid.test.ts covers each count.
    const columns = gridColumns(Dimensions.get('window').width);
    const root = await render(
      <Card
        testID="card"
        title="Today's agenda"
        icon="calendar"
        frame={{ size: { span: 2, rows: 3 }, gridWidth: 1000 }}
      >
        <Text>Stand-up</Text>
      </Card>,
    );
    const card = byTestId(root, 'card');
    const frame = moduleFrameSize(
      { span: 2, rows: 3 },
      { columns, width: 1000 },
    );
    expect(card.style.width).toBe(`${frame.width}px`);
    expect(card.style.height).toBe(`${3 * 80 + 2 * 20}px`);
    expect(root.textContent).toContain("Today's agenda");
  });

  it('an inverse Card sits on `inverse` and writes its title in `onInverse`', async () => {
    const root = await render(
      <Card testID="card" title="Daily briefing" tone="inverse">
        <Text tone="onInverse">Two meetings today.</Text>
      </Card>,
    );
    const card = byTestId(root, 'card');
    expect(card.style.backgroundColor).toBe(
      rnWebColour(palettes.light.inverse),
    );
    // The innermost element holding the title is the Text; the rows around it hold the same text content.
    const title = [...card.querySelectorAll<HTMLElement>('*')]
      .filter((el) => el.textContent === 'Daily briefing')
      .at(-1);
    expect(title?.style.color).toBe(rnWebColour(palettes.light.onInverse));
  });
});

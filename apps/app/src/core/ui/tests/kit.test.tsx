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
  Field,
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
import { palettes } from '../tokens';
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

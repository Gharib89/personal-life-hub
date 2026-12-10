// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Button,
  Card,
  Checkbox,
  Fab,
  Field,
  ListRow,
  MenuRow,
  Row,
  SegmentedTabs,
  Select,
  Switch,
  Text,
} from '../index';
import { palettes } from '../tokens';

// DESIGN.md, Components: every control is 44 px tall, every tappable control is at least 44 by 44 px, and a
// control focused from the keyboard shows a 2 px outline 2 px off its edge.

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let unmount: (() => Promise<void>) | undefined;

// Attached to the document, since an element outside it cannot take focus.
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
const focus = (el: HTMLElement) => act(async () => el.focus());
const blur = (el: HTMLElement) => act(async () => el.blur());

const noop = () => {};

// The bordered box around Field's input, which carries its size and outline.
const fieldBox = (root: ParentNode) =>
  root.querySelector('input')?.parentElement as HTMLElement;

describe('control size', () => {
  it('Button, input, select and the toggle rows are 44 px tall and at least 44 px wide', async () => {
    const root = await render(
      <>
        <Button testID="button" title="Save" onPress={noop} />
        <Button
          testID="icon-button"
          kind="ghost"
          icon="bell"
          iconOnly
          title="Notifications"
          onPress={noop}
        />
        <Field label="Display name" value="Mona" onChangeText={noop} />
        <Select
          testID="select"
          label="Time zone"
          value="Africa/Cairo"
          options={[{ value: 'Africa/Cairo', label: 'Africa/Cairo' }]}
          onChange={noop}
        />
        <Switch
          testID="switch"
          label="Show hijri dates"
          value={false}
          onValueChange={noop}
        />
        <Checkbox
          testID="checkbox"
          label="Done"
          hideLabel
          value={false}
          onValueChange={noop}
        />
        <ListRow testID="row" title="Settings" onPress={noop} />
        <MenuRow testID="menu-row" label="Move up" onPress={noop} />
      </>,
    );
    const controls = {
      button: byTestId(root, 'button'),
      iconButton: byTestId(root, 'icon-button'),
      field: fieldBox(root),
      select: byTestId(root, 'select'),
      switch: byTestId(root, 'switch'),
      checkbox: byTestId(root, 'checkbox'),
      row: byTestId(root, 'row'),
    };
    for (const [name, el] of Object.entries(controls)) {
      expect({ name, minHeight: el.style.minHeight }).toEqual({
        name,
        minHeight: '44px',
      });
      expect({ name, minWidth: el.style.minWidth }).toEqual({
        name,
        minWidth: '44px',
      });
    }
  });

  it("an open Select's options are each at least 44 px tall", async () => {
    const root = await render(
      <Select
        testID="tz"
        label="Time zone"
        value="Africa/Cairo"
        options={[
          { value: 'Africa/Cairo', label: 'Africa/Cairo' },
          { value: 'Asia/Riyadh', label: 'Asia/Riyadh' },
        ]}
        onChange={noop}
      />,
    );
    await act(async () => byTestId(root, 'tz').click());
    expect(byTestId(root, 'tz-option-Asia/Riyadh').style.minHeight).toBe(
      '44px',
    );
  });
});

describe('Button alignment', () => {
  it('leaves its alignment to its parent unless given one', async () => {
    const root = await render(
      <>
        <Button testID="none" title="Save" onPress={noop} />
        <Button testID="start" title="Save" align="start" onPress={noop} />
        <Button testID="center" title="Save" align="center" onPress={noop} />
        <Button testID="end" title="Save" align="end" onPress={noop} />
        <Button testID="block" title="Save" block onPress={noop} />
      </>,
    );
    expect(byTestId(root, 'none').style.alignSelf).toBe('');
    expect(byTestId(root, 'start').style.alignSelf).toBe('flex-start');
    expect(byTestId(root, 'center').style.alignSelf).toBe('center');
    expect(byTestId(root, 'end').style.alignSelf).toBe('flex-end');
    expect(byTestId(root, 'block').style.alignSelf).toBe('stretch');
  });

  it("lines a ghost Button's label up with the text above it, with no side padding", async () => {
    const root = await render(
      <>
        <Button testID="primary" title="Save" onPress={noop} />
        <Button testID="ghost" kind="ghost" title="Reset" onPress={noop} />
      </>,
    );
    const sides = (el: HTMLElement) => [
      el.style.paddingLeft,
      el.style.paddingRight,
    ];
    expect(sides(byTestId(root, 'primary'))).toEqual(['16px', '16px']);
    expect(sides(byTestId(root, 'ghost'))).toEqual(['0px', '0px']);
  });
});

describe('focus outline', () => {
  const ring = (el: HTMLElement) => ({
    width: el.style.outlineWidth,
    offset: el.style.outlineOffset,
    style: el.style.outlineStyle,
    colour: el.style.outlineColor,
  });
  const accentRing = {
    width: '2px',
    offset: '2px',
    style: 'solid',
    // react-native-web passes an outline colour through as written.
    colour: palettes.light.accent,
  };

  it('outlines a focused Button in `accent`, 2 px wide and 2 px off its edge, until it loses focus', async () => {
    const root = await render(
      <Button testID="save" title="Save" onPress={noop} />,
    );
    const button = byTestId(root, 'save');
    expect(button.style.outlineWidth).not.toBe('2px');
    await focus(button);
    expect(ring(button)).toEqual(accentRing);
    await blur(button);
    expect(button.style.outlineWidth).not.toBe('2px');
  });

  it("outlines every focusable control's own box", async () => {
    const root = await render(
      <>
        <Field label="Display name" value="Mona" onChangeText={noop} />
        <Select
          testID="select"
          label="Time zone"
          value="Africa/Cairo"
          options={[{ value: 'Africa/Cairo', label: 'Africa/Cairo' }]}
          onChange={noop}
        />
        <Switch
          testID="switch"
          label="Show hijri dates"
          value={false}
          onValueChange={noop}
        />
        <Checkbox
          testID="checkbox"
          label="Done"
          value={false}
          onValueChange={noop}
        />
        <ListRow testID="row" title="Settings" onPress={noop} />
        <MenuRow testID="menu-row" label="Move up" onPress={noop} />
      </>,
    );
    await focus(root.querySelector('input') as HTMLElement);
    expect(ring(fieldBox(root))).toEqual(accentRing);
    for (const id of ['select', 'switch', 'checkbox', 'row', 'menu-row']) {
      await focus(byTestId(root, id));
      expect({ id, ...ring(byTestId(root, id)) }).toEqual({
        id,
        ...accentRing,
      });
    }
  });

  it("keeps a Field's own focus and blur handlers", async () => {
    const calls: string[] = [];
    const root = await render(
      <Field
        label="Display name"
        value="Mona"
        onChangeText={noop}
        onFocus={() => calls.push('focus')}
        onBlur={() => calls.push('blur')}
      />,
    );
    const input = root.querySelector('input') as HTMLElement;
    await focus(input);
    await blur(input);
    expect(calls).toEqual(['focus', 'blur']);
  });

  it("uses the card's text colour, `onInverse`, on an inverse card", async () => {
    const root = await render(
      <Card tone="inverse" title="Daily briefing">
        <Text tone="onInverse">Two meetings today.</Text>
        <Button testID="open" kind="ghost" title="Open" onPress={noop} />
      </Card>,
    );
    const button = byTestId(root, 'open');
    await focus(button);
    expect(ring(button)).toEqual({
      ...accentRing,
      colour: palettes.light.onInverse,
    });
  });
});

describe('other tappable controls', () => {
  it('give a segmented tab a 44 px target and outline it and the Fab when focused', async () => {
    const root = await render(
      <>
        <SegmentedTabs
          testID="range"
          value="today"
          options={[{ value: 'today', label: 'Today' }]}
          onChange={noop}
        />
        <Fab testID="add" label="Add" onPress={noop} />
      </>,
    );
    const tab = byTestId(root, 'range-today');
    expect([tab.style.minHeight, tab.style.minWidth]).toEqual(['44px', '44px']);
    for (const id of ['range-today', 'add']) {
      await focus(byTestId(root, id));
      expect({ id, width: byTestId(root, id).style.outlineWidth }).toEqual({
        id,
        width: '2px',
      });
    }
  });
});

describe('SegmentedTabs fill and label', () => {
  const options = [
    { value: 'low', label: 'Low' },
    { value: 'high', label: 'High' },
  ];
  it('stretches to its container, each tab sharing the width, with `fill`', async () => {
    const root = await render(
      <>
        <SegmentedTabs
          testID="plain"
          value="low"
          options={options}
          onChange={noop}
        />
        <SegmentedTabs
          testID="wide"
          fill
          value="low"
          options={options}
          onChange={noop}
        />
      </>,
    );
    expect(byTestId(root, 'plain').style.alignSelf).toBe('flex-start');
    expect(byTestId(root, 'wide').style.alignSelf).toBe('stretch');
    expect(byTestId(root, 'wide-low').style.flexGrow).toBe('1');
    expect(byTestId(root, 'plain-low').style.flexGrow).not.toBe('1');
  });

  it('names the group with `label`', async () => {
    const root = await render(
      <SegmentedTabs
        testID="p"
        label="Priority"
        value="low"
        options={options}
        onChange={noop}
      />,
    );
    expect(byTestId(root, 'p').getAttribute('aria-label')).toBe('Priority');
  });
});

describe('Row', () => {
  it('lays its children side by side with the kit gap, wrapping on a narrow screen', async () => {
    const root = await render(
      <Row testID="row">
        <Button title="Save" onPress={noop} />
        <Button kind="ghost" title="Cancel" onPress={noop} />
      </Row>,
    );
    const row = byTestId(root, 'row');
    expect(row.style.flexDirection).toBe('row');
    expect(row.style.flexWrap).toBe('wrap');
    expect(row.style.alignItems).toBe('center');
    expect(row.style.gap).toBe('10px');
    expect(row.textContent).toBe('SaveCancel');
  });
});

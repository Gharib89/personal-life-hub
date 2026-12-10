// @vitest-environment happy-dom
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Dimensions, Platform, View } from 'react-native';
import type { ViewProps } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ActionBar,
  Button,
  Chip,
  Dialog,
  FormSection,
  SettingsLayout,
  SettingsRow,
  Switch,
  Text,
} from '../index';
import { palettes } from '../tokens';
import { rnWebColour } from './rn-web';

// DESIGN.md, Components: the pieces screens are drawn with (Dialog and ActionBar, SettingsLayout, SettingsRow,
// FormSection and Chip).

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
  vi.restoreAllMocks();
});

const byTestId = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement;
// The innermost element holding `text`, which is the Text itself.
const byText = (root: ParentNode, text: string) =>
  [...root.querySelectorAll<HTMLElement>('*')]
    .filter((el) => el.textContent === text)
    .at(-1) as HTMLElement;
const button = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLElement>('[role="button"]')].find(
    (el) => el.textContent === name || el.getAttribute('aria-label') === name,
  ) as HTMLElement;
const click = (el: HTMLElement) => act(async () => el.click());
// react-native-web's Modal is the element carrying aria-modal; it portals to the document's body.
const dialog = () => document.querySelector<HTMLElement>('[aria-modal]');

// react-native-web resolves start/end against the nearest `dir`, as the web build does under `dir="rtl"`.
const Dir = ({
  dir,
  children,
}: {
  dir: 'ltr' | 'rtl';
  children: ReactNode;
}) => <View {...({ dir } as ViewProps)}>{children}</View>;

describe('Dialog', () => {
  function Confirm({ onClose }: { onClose?: () => void }) {
    const [open, setOpen] = useState(false);
    const close = () => {
      onClose?.();
      setOpen(false);
    };
    return (
      <>
        <Button
          title="Delete Task"
          onPress={() => setOpen(true)}
          testID="opener"
        />
        <Button title="Behind" onPress={() => {}} testID="behind" />
        <Dialog
          visible={open}
          title="Delete this Task?"
          onClose={close}
          actions={
            <ActionBar
              primary={<Button title="Delete" kind="danger" onPress={close} />}
            >
              <Button title="Cancel" kind="secondary" onPress={close} />
            </ActionBar>
          }
        >
          <Text>It leaves every list it is on.</Text>
        </Dialog>
      </>
    );
  }

  it('moves focus into itself, keeps it there, and returns it to the opener on close', async () => {
    const root = await render(<Confirm />);
    const opener = byTestId(root, 'opener');
    await act(async () => opener.focus());
    await click(opener);
    expect(dialog()).not.toBeNull();
    expect(dialog()?.contains(document.activeElement)).toBe(true);

    // Focus that leaves the dialog for the page behind it is pulled back in.
    await act(async () => byTestId(root, 'behind').focus());
    expect(dialog()?.contains(document.activeElement)).toBe(true);

    await click(button(dialog() as HTMLElement, 'Cancel'));
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('closes on Escape on the web', async () => {
    const onClose = vi.fn();
    const root = await render(<Confirm onClose={onClose} />);
    await click(byTestId(root, 'opener'));
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it('is named by its title, and offers only its actions: the scrim is no way out of a decision', async () => {
    const root = await render(<Confirm />);
    await click(byTestId(root, 'opener'));
    const modal = dialog() as HTMLElement;
    expect(modal.getAttribute('aria-label')).toBe('Delete this Task?');
    expect(byText(modal, 'It leaves every list it is on.')).toBeTruthy();
    expect(
      [...modal.querySelectorAll('[role="button"]')].map((b) => b.textContent),
    ).toEqual(['Cancel', 'Delete']);
  });
});

describe('ActionBar', () => {
  it('puts the primary action last, so a row sets it at the end edge in reading direction, in LTR and RTL', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      await render(
        <Dir dir={dir}>
          <Dialog
            visible
            title="Rename"
            onClose={() => {}}
            actions={
              <ActionBar
                testID="bar"
                primary={<Button title="Save" onPress={() => {}} />}
              >
                <Button title="Cancel" kind="secondary" onPress={() => {}} />
              </ActionBar>
            }
          />
        </Dir>,
      );
      const bar = byTestId(document, 'bar');
      expect([...bar.children].map((c) => c.textContent)).toEqual([
        'Cancel',
        'Save',
      ]);
      // A row, not row-reverse: the browser lays it out in the direction the bar sits in, though the Modal
      // portals out of the page's `dir`.
      expect(bar.style.flexDirection).toBe('row');
      expect(bar.style.justifyContent).toBe('flex-end');
      expect(bar.closest('[dir]')?.getAttribute('dir')).toBe(dir);
      await unmount?.();
    }
  });

  it('with `fill`, gives the primary the row’s free width and narrows its side padding to `space.md`', async () => {
    await render(
      <>
        <ActionBar
          testID="plain"
          primary={<Button title="Save" onPress={() => {}} />}
        />
        <ActionBar
          testID="filled"
          fill
          primary={<Button title="Save" onPress={() => {}} />}
        >
          <Button title="Cancel" kind="secondary" onPress={() => {}} />
        </ActionBar>
      </>,
    );
    const side = (id: string) => byTestId(document, id).style.paddingLeft;
    expect(side('plain')).toBe('24px');
    expect(side('filled')).toBe('16px');
    const primary = byText(byTestId(document, 'filled'), 'Save').closest(
      '[role="button"]',
    ) as HTMLElement;
    expect((primary.parentElement as HTMLElement).style.flexGrow).toBe('1');
    expect(
      byText(byTestId(document, 'plain'), 'Save').closest('[role="button"]')
        ?.parentElement?.style.flexGrow,
    ).not.toBe('1');
  });
});

const atWidth = (width: number) =>
  vi
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });

describe('SettingsLayout', () => {
  const SECTIONS = [
    { key: 'profile', label: 'Profile', icon: 'home' as const },
    { key: 'region', label: 'Language and region', icon: 'calendar' as const },
  ];
  function Settings({ initial = null }: { initial?: string | null }) {
    const [active, setActive] = useState<string | null>(initial);
    return (
      <SettingsLayout
        title="Preferences"
        sections={SECTIONS}
        active={active}
        onSelect={setActive}
        renderPage={(key, alone) => (
          <Text>{`${key} page${alone ? ' alone' : ''}`}</Text>
        )}
      />
    );
  }

  it('on desktop shows a 280 px list of sections beside the page, the chosen one marked current', async () => {
    atWidth(1280);
    const root = await render(<Settings initial="region" />);
    const list = byTestId(root, 'settings-list');
    expect(list.style.width).toBe('280px');
    expect(list.getAttribute('aria-label')).toBe('Preferences');
    expect(
      button(list, 'Language and region').getAttribute('aria-current'),
    ).toBe('page');
    expect(button(list, 'Profile').getAttribute('aria-current')).toBeNull();
    expect(byText(root, 'region page')).toBeTruthy();

    await click(button(list, 'Profile'));
    expect(byText(root, 'profile page')).toBeTruthy();
    expect(button(list, 'Profile').getAttribute('aria-current')).toBe('page');
  });

  it('on desktop with no section chosen, shows the first', async () => {
    atWidth(1280);
    const root = await render(<Settings />);
    expect(byText(root, 'profile page')).toBeTruthy();
  });

  it('on a phone shows the list alone, then each section it opens alone', async () => {
    atWidth(390);
    const root = await render(<Settings />);
    expect(byTestId(root, 'settings-list')).toBeTruthy();
    expect(byText(root, 'profile page')).toBeUndefined();

    // The page is told it shows alone, so it can head itself with Back.
    await click(button(root, 'Language and region'));
    expect(byText(root, 'region page alone')).toBeTruthy();
    expect(byTestId(root, 'settings-list')).toBeNull();
  });

  function WithHeader() {
    const [active, setActive] = useState<string | null>(null);
    return (
      <SettingsLayout
        title="Preferences"
        header={<Text>Preferences header</Text>}
        sections={SECTIONS}
        active={active}
        onSelect={setActive}
        renderPage={(key, alone) => (
          <Text>{`${key} page${alone ? ' alone' : ''}`}</Text>
        )}
      />
    );
  }

  it('on desktop heads the list with its header, beside the page', async () => {
    atWidth(1280);
    const root = await render(<WithHeader />);
    const list = byTestId(root, 'settings-list');
    expect(byText(list.parentElement!, 'Preferences header')).toBeTruthy();
    expect(byText(root, 'profile page')).toBeTruthy();
  });

  it('on a phone heads the list with its header, and drops it for a section page, which has its own', async () => {
    atWidth(390);
    const root = await render(<WithHeader />);
    expect(byText(root, 'Preferences header')).toBeTruthy();

    await click(button(root, 'Profile'));
    expect(byText(root, 'profile page alone')).toBeTruthy();
    expect(byText(root, 'Preferences header')).toBeUndefined();
  });
});

describe('SettingsRow and FormSection', () => {
  it('heads a card of rows, each a label, a muted caption and a control, with a divider between rows', async () => {
    const root = await render(
      <FormSection title="Hijri dates" testID="section">
        <SettingsRow
          label="Show hijri dates"
          caption="Next to each date."
          testID="row"
        >
          <Switch
            label="Show hijri dates"
            hideLabel
            value
            onValueChange={() => {}}
          />
        </SettingsRow>
        <SettingsRow label="Hijri Adjustment">
          <Text>None</Text>
        </SettingsRow>
      </FormSection>,
    );
    const section = byTestId(root, 'section');
    const heading = byText(section, 'Hijri dates');
    expect(heading.getAttribute('role')).toBe('heading');

    const row = byTestId(root, 'row');
    // A 44 px control with `space.sm` (10 px) above and below.
    expect(row.style.minHeight).toBe('64px');
    expect(byText(row, 'Next to each date.').style.color).toBe(
      rnWebColour(palettes.light.textMuted),
    );
    // The row writes the label; the switch keeps it only as its accessible name.
    const sw = row.querySelector('[role="switch"]') as HTMLElement;
    expect(sw.getAttribute('aria-label')).toBe('Show hijri dates');
    expect(sw.textContent).toBe('');

    expect(
      root.querySelectorAll('[data-testid="form-section-divider"]'),
    ).toHaveLength(1);
  });

  it('shows a status, such as Saved, under the label and caption', async () => {
    const root = await render(
      <SettingsRow
        label="First day of week"
        caption="Weeks start on it."
        status={<Text>Saved</Text>}
        testID="row"
      >
        <Text>Saturday</Text>
      </SettingsRow>,
    );
    const row = byTestId(root, 'row');
    const label = byText(row, 'First day of week');
    const status = byText(row, 'Saved');
    // The label column holds both; the control stays outside it.
    expect(label.parentElement).toBe(status.parentElement);
    expect(byText(row, 'Saturday').parentElement).not.toBe(label.parentElement);
  });

  const wideRow = () =>
    render(
      <SettingsRow label="Language" wide testID="row">
        <Text>English</Text>
      </SettingsRow>,
    );

  it('below 768 px stacks a wide control under its label, full width', async () => {
    atWidth(390);
    const row = byTestId(await wideRow(), 'row');
    expect(row.style.flexDirection).toBe('column');
    expect(row.style.alignItems).toBe('stretch');
  });

  it('from 768 px keeps a wide control beside its label', async () => {
    atWidth(834);
    const row = byTestId(await wideRow(), 'row');
    expect(row.style.flexDirection).toBe('row');
  });

  it('keeps a switch beside its label on a phone', async () => {
    atWidth(390);
    const root = await render(
      <SettingsRow label="Show hijri dates" testID="row">
        <Switch
          label="Show hijri dates"
          hideLabel
          value
          onValueChange={() => {}}
        />
      </SettingsRow>,
    );
    expect(byTestId(root, 'row').style.flexDirection).toBe('row');
  });
});

describe('Chip', () => {
  it('is a toggle button whose pressed state is its selection, and reports a press', async () => {
    const onPress = vi.fn();
    const root = await render(
      <>
        <Chip label="Work" selected onPress={onPress} testID="on" />
        <Chip label="Home" selected={false} onPress={onPress} testID="off" />
      </>,
    );
    const on = byTestId(root, 'on');
    const off = byTestId(root, 'off');
    expect(on.getAttribute('role')).toBe('button');
    expect(on.getAttribute('aria-pressed')).toBe('true');
    expect(off.getAttribute('aria-pressed')).toBe('false');
    expect(on.getAttribute('aria-selected')).toBeNull();
    expect(on.style.minHeight).toBe('44px');

    // Selected is `accent` with `onAccent`; unselected `surfaceAlt` with `text` and a `border` edge.
    const { accent, onAccent, surfaceAlt, text, border } = palettes.light;
    expect(on.style.backgroundColor).toBe(rnWebColour(accent));
    expect(byText(on, 'Work').style.color).toBe(rnWebColour(onAccent));
    expect(off.style.backgroundColor).toBe(rnWebColour(surfaceAlt));
    expect(off.style.borderTopColor).toBe(rnWebColour(border));
    expect(byText(off, 'Home').style.color).toBe(rnWebColour(text));

    await click(off);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('carries its selection as selected on a native screen reader, which has no pressed state', async () => {
    const os = Platform.OS;
    Platform.OS = 'android';
    try {
      const root = await render(
        <Chip label="Work" selected onPress={() => {}} testID="on" />,
      );
      const on = byTestId(root, 'on');
      expect(on.getAttribute('aria-selected')).toBe('true');
      expect(on.getAttribute('aria-pressed')).toBeNull();
    } finally {
      Platform.OS = os;
    }
  });
});

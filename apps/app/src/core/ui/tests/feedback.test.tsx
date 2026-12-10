// @vitest-environment happy-dom
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AccessibilityInfo, Animated, Platform, View } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Button,
  Field,
  SaveStatus,
  Toast,
  ToastLayer,
  ToastProvider,
  useToast,
} from '../index';
import type { ToastInput } from '../index';
import { motion, palettes } from '../tokens';
import { rnWebColour } from './rn-web';

// DESIGN.md, Components: the feedback a User gets when something happens (Toast, busy Button, field error, Saved
// and Not saved status).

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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const byTestId = (root: ParentNode, id: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement;
const byText = (root: ParentNode, text: string) =>
  [...root.querySelectorAll<HTMLElement>('*')]
    .filter((el) => el.textContent === text)
    .at(-1) as HTMLElement;
const click = (el: HTMLElement) => act(async () => el.click());
const advance = (ms: number) =>
  act(async () => {
    vi.advanceTimersByTime(ms);
  });

describe('Toast', () => {
  let show: (toast: ToastInput) => void;
  function Shower() {
    show = useToast().show;
    return null;
  }
  const renderToasts = () =>
    render(
      <ToastProvider>
        <Shower />
      </ToastProvider>,
    );
  const toastOf = (root: ParentNode) =>
    root.querySelector<HTMLElement>('[role="alert"]');
  const open = (toast: ToastInput) => act(async () => show(toast));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('draws in the topmost ToastLayer while one is mounted, and on the screen again once it goes, one at a time', async () => {
    let setLayered: (on: boolean) => void = () => {};
    function Layered() {
      const [on, set] = useState(true);
      setLayered = set;
      return on ? (
        <View testID="layer">
          <ToastLayer>
            <Shower />
          </ToastLayer>
        </View>
      ) : (
        <Shower />
      );
    }
    const root = await render(
      <ToastProvider>
        <Layered />
      </ToastProvider>,
    );
    await open({ message: "Couldn't save the change" });
    expect(root.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(byTestId(root, 'layer').contains(toastOf(root))).toBe(true);

    await act(async () => setLayered(false));
    expect(root.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(toastOf(root)?.textContent).toContain("Couldn't save the change");
  });

  it('announces its message as an alert on the inverse surface, its icon in `onInverseDanger`', async () => {
    const root = await renderToasts();
    expect(toastOf(root)).toBeNull();
    await open({ message: "Couldn't save the change" });
    const toast = toastOf(root);
    expect(toast?.textContent).toContain("Couldn't save the change");
    expect(toast?.style.backgroundColor).toBe(
      rnWebColour(palettes.light.inverse),
    );
    expect(
      byTestId(toast as HTMLElement, 'icon-alert-triangle').style.color,
    ).toBe(rnWebColour(palettes.light.onInverseDanger));
  });

  it('lasts 4 s when short, the default without an action', async () => {
    const root = await renderToasts();
    await open({ message: 'Short' });
    await advance(motion.toast.short - 1);
    expect(toastOf(root)).not.toBeNull();
    await advance(1);
    expect(toastOf(root)).toBeNull();
  });

  it('lasts 8 s when long, the default with an action', async () => {
    const root = await renderToasts();
    await open({
      message: 'Long',
      action: { label: 'Try again', onPress: () => {} },
    });
    await advance(motion.toast.long - 1);
    expect(toastOf(root)).not.toBeNull();
    await advance(1);
    expect(toastOf(root)).toBeNull();
  });

  it('takes the length it is given over the default', async () => {
    const root = await renderToasts();
    await open({ message: 'Long', length: 'long' });
    await advance(motion.toast.short);
    expect(toastOf(root)).not.toBeNull();
  });

  it('pauses its countdown while hovered, and resumes with the time it had left', async () => {
    const root = await renderToasts();
    await open({ message: 'Hover me' });
    await advance(1000);
    const toast = toastOf(root) as HTMLElement;
    await act(async () => {
      toast.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    });
    await advance(motion.toast.long * 2);
    expect(toastOf(root)).not.toBeNull();
    await act(async () => {
      toast.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    });
    await advance(motion.toast.short - 1000 - 1);
    expect(toastOf(root)).not.toBeNull();
    await advance(1);
    expect(toastOf(root)).toBeNull();
  });

  it('pauses its countdown while its action has focus', async () => {
    const root = await renderToasts();
    await open({
      message: 'Focus me',
      action: { label: 'Undo', onPress: () => {} },
    });
    const action = byText(toastOf(root) as HTMLElement, 'Undo').closest(
      '[role="button"]',
    ) as HTMLElement;
    await act(async () => action.focus());
    await advance(motion.toast.long * 2);
    expect(toastOf(root)).not.toBeNull();
    await act(async () => action.blur());
    await advance(motion.toast.long);
    expect(toastOf(root)).toBeNull();
  });

  it('runs its action and closes when the action is pressed', async () => {
    const onPress = vi.fn();
    const root = await renderToasts();
    await open({ message: 'Failed', action: { label: 'Try again', onPress } });
    await click(
      byText(toastOf(root) as HTMLElement, 'Try again').closest(
        '[role="button"]',
      ) as HTMLElement,
    );
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(toastOf(root)).toBeNull();
  });

  it('replaces the toast showing with a new one', async () => {
    const root = await renderToasts();
    await open({ message: 'First' });
    await open({ message: 'Second' });
    expect(root.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(toastOf(root)?.textContent).toContain('Second');
  });

  it('slides in from above, and appears in place with reduced motion', async () => {
    // react-native-web runs an animation to its end at once under test, so the test reads the slide it starts.
    const timing = vi.spyOn(Animated, 'timing');
    const root = await renderToasts();
    await open({ message: 'Sliding' });
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]?.[1]).toMatchObject({
      toValue: 1,
      duration: motion.toast.enter,
    });
    await unmount?.();

    timing.mockClear();
    vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(
      true,
    );
    const reduced = await renderToasts();
    await open({ message: 'Still' });
    expect(timing).not.toHaveBeenCalled();
    const still = toastOf(reduced)?.parentElement;
    expect(still?.style.opacity).toBe('1');
    expect(still?.style.transform ?? '').not.toContain('translateY(-');
  });
});

describe('busy Button', () => {
  it('shows it is busy while the promise its action returns runs, and refuses a second press', async () => {
    let finish = () => {};
    const onPress = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const root = await render(
      <Button title="Save" onPress={onPress} testID="save" />,
    );
    const button = byTestId(root, 'save');
    expect(button.getAttribute('aria-busy')).toBeNull();
    await click(button);
    await click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('[role="progressbar"]')).not.toBeNull();
    await act(async () => finish());
    expect(button.getAttribute('aria-busy')).toBeNull();
    await click(button);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('is busy, and ignores presses, while `busy` is set', async () => {
    const onPress = vi.fn();
    const root = await render(
      <Button title="Save" onPress={onPress} busy testID="save" />,
    );
    const button = byTestId(root, 'save');
    await click(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  it('is ready again after its action fails, and does not swallow the failure', async () => {
    // Vitest fails a run on an unhandled rejection, so this test holds the listeners while it expects one.
    const held = process.listeners('unhandledRejection');
    const unhandled: unknown[] = [];
    process.removeAllListeners('unhandledRejection');
    process.on('unhandledRejection', (reason) => unhandled.push(reason));
    try {
      const failure = new Error('offline');
      const root = await render(
        <Button
          title="Save"
          onPress={() => Promise.reject(failure)}
          testID="save"
        />,
      );
      const button = byTestId(root, 'save');
      await click(button);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(button.getAttribute('aria-busy')).toBeNull();
      expect(unhandled).toEqual([failure]);
    } finally {
      process.removeAllListeners('unhandledRejection');
      for (const listener of held) process.on('unhandledRejection', listener);
    }
  });
});

describe('field error', () => {
  it('shows the error under the field, ties it to the input and marks the input invalid', async () => {
    const root = await render(
      <Field label="Email" error="Enter an email address" />,
    );
    const input = root.querySelector('input') as HTMLInputElement;
    const error = byText(root, 'Enter an email address').closest(
      '[role="alert"]',
    ) as HTMLElement;
    expect(error).not.toBeNull();
    expect(error.id).not.toBe('');
    expect(input.getAttribute('aria-describedby')).toBe(error.id);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    // The error follows the input in reading order.
    expect(
      input.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(byText(root, 'Enter an email address').style.color).toBe(
      rnWebColour(palettes.light.danger),
    );
  });

  it('has no error wiring without an error', async () => {
    const root = await render(<Field label="Email" />);
    const input = root.querySelector('input') as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')).toBeNull();
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(root.querySelector('[role="alert"]')).toBeNull();
  });

  it("keeps the caller's own description without an error", async () => {
    const root = await render(
      <Field label="Email" aria-describedby="email-help" />,
    );
    const input = root.querySelector('input') as HTMLInputElement;
    expect(input.getAttribute('aria-describedby')).toBe('email-help');
  });
});

describe('SaveStatus', () => {
  it('says Saved, as a status, in `success`', async () => {
    const root = await render(<SaveStatus state="saved" />);
    const status = root.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toBe('Saved');
    expect(byText(root, 'Saved').style.color).toBe(
      rnWebColour(palettes.light.success),
    );
  });

  it('says Not saved with a Try again button, busy while the retry runs', async () => {
    let finish = () => {};
    const onRetry = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const root = await render(<SaveStatus state="failed" onRetry={onRetry} />);
    expect(byText(root, 'Not saved').style.color).toBe(
      rnWebColour(palettes.light.danger),
    );
    const retry = byText(root, 'Try again').closest(
      '[role="button"]',
    ) as HTMLElement;
    await click(retry);
    await click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(retry.getAttribute('aria-busy')).toBe('true');
    await act(async () => finish());
    expect(retry.getAttribute('aria-busy')).toBeNull();
  });
});

describe('the save error pattern', () => {
  // A setting that saves as it changes: a failed save shows a Toast with Try again and leaves "Not saved, Try
  // again" beside the setting until a retry succeeds.
  function Setting({ save }: { save: () => Promise<void> }) {
    const toast = useToast();
    const [state, setState] = useState<'idle' | 'saved' | 'failed'>('idle');
    const run = async () => {
      try {
        await save();
        setState('saved');
      } catch {
        setState('failed');
        toast.show({
          message: "Couldn't save the change",
          action: { label: 'Try again', onPress: () => void run() },
        });
      }
    };
    return (
      <>
        <Button title="Change" onPress={run} testID="change" />
        {state === 'saved' ? <SaveStatus state="saved" /> : null}
        {state === 'failed' ? (
          <SaveStatus state="failed" onRetry={run} />
        ) : null}
      </>
    );
  }

  it('shows a Toast and the inline Not saved, Try again until the retry succeeds', async () => {
    const save = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);
    const root = await render(
      <ToastProvider>
        <Setting save={save} />
      </ToastProvider>,
    );
    await click(byTestId(root, 'change'));
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      "Couldn't save the change",
    );
    const status = root.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toBe('Not savedTry again');
    await click(
      byText(status, 'Try again').closest('[role="button"]') as HTMLElement,
    );
    expect(save).toHaveBeenCalledTimes(2);
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Saved');
  });
});

describe('announcements', () => {
  // The web and Android read the live regions; VoiceOver on iOS reads neither, so iOS is told outright.
  const onIos = () => {
    const os = Platform.OS;
    Object.assign(Platform, { OS: 'ios' });
    return () => Object.assign(Platform, { OS: os });
  };

  it('marks the Toast and the field error assertive, and the save status polite', async () => {
    const root = await render(
      <>
        <Toast message="Couldn't save" />
        <Field label="Email" error="Enter an email address" />
        <SaveStatus state="saved" />
      </>,
    );
    const live = [...root.querySelectorAll('[aria-live]')].map((el) => [
      el.getAttribute('role'),
      el.getAttribute('aria-live'),
    ]);
    expect(live).toEqual([
      ['alert', 'assertive'],
      ['alert', 'assertive'],
      ['status', 'polite'],
    ]);
  });

  it('announces each message on iOS as it appears or changes', async () => {
    const restore = onIos();
    const announce = vi.spyOn(AccessibilityInfo, 'announceForAccessibility');
    try {
      await render(
        <>
          <Toast message="Couldn't save" />
          <Field label="Email" error="Enter an email address" />
          <SaveStatus state="saved" />
        </>,
      );
      expect(announce.mock.calls).toEqual([
        ["Couldn't save"],
        ['Enter an email address'],
        ['Saved'],
      ]);
    } finally {
      restore();
    }
  });

  it('announces nothing on the web, where the live regions speak', async () => {
    const announce = vi.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(<Toast message="Couldn't save" />);
    expect(announce).not.toHaveBeenCalled();
  });
});

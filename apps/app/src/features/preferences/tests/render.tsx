import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

// React reports updates outside act() unless the environment says it is a test.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** Renders `element` into a detached container and returns it, to query by `data-testid` (react-native-web's `testID`). */
export async function render(
  element: ReactNode,
): Promise<{ container: HTMLElement; unmount: () => Promise<void> }> {
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => root.render(element));
  return { container, unmount: () => act(async () => root.unmount()) };
}

/** Renders `useHook` inside `wrapper` and returns a live view of its latest result. */
export async function renderHook<T>(
  useHook: () => T,
  wrapper: (children: ReactNode) => ReactNode,
): Promise<{ current: () => T; unmount: () => Promise<void> }> {
  let latest: T | undefined;
  function Probe() {
    latest = useHook();
    return null;
  }
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(wrapper(<Probe />)));
  return {
    current: () => latest as T,
    unmount: () => act(async () => root.unmount()),
  };
}

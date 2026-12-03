import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

// React reports updates outside act() unless the environment says it is a test.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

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

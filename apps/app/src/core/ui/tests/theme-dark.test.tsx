// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Screen } from '../index';
import { palettes } from '../tokens';
import { rnWebColour } from './rn-web';

// react-native-web reads `prefers-color-scheme` once, as it loads, so the device must prefer dark before any
// import runs.
vi.hoisted(() => {
  Object.assign(window, {
    matchMedia: (query: string) => ({
      matches: query.includes('dark'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }),
  });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});

it('follows the device: dark tokens when the device prefers dark', async () => {
  const container = document.createElement('div');
  const root = createRoot(container);
  await act(async () => root.render(<Screen testID="screen">{null}</Screen>));
  expect(
    container.querySelector<HTMLElement>('[data-testid="screen"]')?.style
      .backgroundColor,
  ).toBe(rnWebColour(palettes.dark.bg));
  await act(async () => root.unmount());
});

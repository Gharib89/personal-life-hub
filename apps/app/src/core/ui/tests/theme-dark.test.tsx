// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Screen } from '../index';
import { palettes } from '../tokens';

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
  const bg = palettes.dark.bg;
  const rgba = `rgba(${[1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16)).join(', ')}, 1.00)`;
  expect(
    container.querySelector<HTMLElement>('[data-testid="screen"]')?.style
      .backgroundColor,
  ).toBe(rgba);
  await act(async () => root.unmount());
});

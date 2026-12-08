import { act } from 'react';

// happy-dom has no layout, so the window is 0 px wide (one column) until a test sets it: react-native-web reads
// `clientWidth` and listens for `resize`.
/** Sets the window's width and lets every `useWindowDimensions` see it. */
export async function setViewportWidth(width: number) {
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: width,
  });
  await act(async () => {
    window.dispatchEvent(new Event('resize'));
  });
}

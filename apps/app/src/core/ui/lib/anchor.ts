import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';

export type Box = { x: number; y: number; width: number; height: number };

/**
 * Where `anchor` sits in the window, measured each time `active` turns true, for a popover drawn under it
 * (Menu, a searchable Select's list). Null until measured and once inactive, so the popover never draws at a
 * stale or zeroed position; a measure that lands after it closed is dropped for the same reason.
 */
export function useAnchorBox(
  anchor: RefObject<HostInstance | null>,
  active: boolean,
): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    if (!active) return;
    let live = true;
    anchor.current?.measureInWindow((x, y, width, height) => {
      if (live) setBox({ x, y, width, height });
    });
    return () => {
      live = false;
      setBox(null);
    };
  }, [active, anchor]);
  return box;
}

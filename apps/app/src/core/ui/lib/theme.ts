import { Platform, useColorScheme } from 'react-native';
import {
  control,
  elevation,
  fonts,
  grid,
  iconSize,
  mark,
  motion,
  opacity,
  palettes,
  radius,
  scrim,
  space,
  typeScale,
} from '../tokens';
import type { Palette, Scheme, Weight } from '../tokens';

export type Theme = {
  scheme: Scheme;
  colors: Palette;
  mark: typeof mark;
  scrim: string;
  typeScale: typeof typeScale;
  space: typeof space;
  radius: typeof radius;
  elevation: typeof elevation;
  grid: typeof grid;
  iconSize: number;
  control: typeof control;
  motion: typeof motion;
  opacity: typeof opacity;
};

/** The tokens for the device's light/dark setting (ADR 0014). */
export function useTheme(): Theme {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return {
    scheme,
    colors: palettes[scheme],
    mark,
    scrim,
    typeScale,
    space,
    radius,
    elevation,
    grid,
    iconSize,
    control,
    motion,
    opacity,
  };
}

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/** Whether `text` holds an Arabic letter or digit. */
export const hasArabic = (text: string) => ARABIC.test(text);

/**
 * The font family for `text` at `weight`. A browser falls back per glyph, so the web gets both families in one
 * stack; native platforms take one family per text, so any Arabic letter or digit there picks the Arabic face.
 */
export function fontFamily(
  weight: Weight,
  text?: string,
  os: typeof Platform.OS = Platform.OS,
): string {
  const latin = fonts.latin[weight];
  const arabic = fonts.arabic[weight];
  if (os === 'web') return `${latin}, ${arabic}, system-ui, sans-serif`;
  return text && hasArabic(text) ? arabic : latin;
}

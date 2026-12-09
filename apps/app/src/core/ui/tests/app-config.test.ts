import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mark, palettes } from '../tokens';

// app.json cannot import the tokens, so it copies their colours: this keeps the copies honest (DESIGN.md, Logo and name).
const appDir = fileURLToPath(new URL('../../../../', import.meta.url));
const { expo } = JSON.parse(readFileSync(`${appDir}app.json`, 'utf8'));
const splash = expo.plugins.find(
  (p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen',
)[1];

describe('app.json brand entries', () => {
  it('colours the adaptive icon with the mark square and the splash with bg', () => {
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(mark.square);
    expect(splash.backgroundColor).toBe(palettes.light.bg);
    expect(splash.dark.backgroundColor).toBe(palettes.dark.bg);
  });

  it('points every icon, splash and favicon entry at a file that exists', () => {
    const files = [
      expo.icon,
      expo.android.adaptiveIcon.foregroundImage,
      expo.web.favicon,
      splash.image,
      splash.dark.image,
    ];
    for (const file of files) {
      expect(existsSync(`${appDir}${file}`), file).toBe(true);
    }
  });
});

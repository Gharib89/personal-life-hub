// Renders the light and dark splash images: the Morrow wordmark (DESIGN.md, Logo and name) centred on a
// transparent square, drawn as vectors at 1024 px so no density looks pixelated. Re-run after the mark, its
// colours or the wordmark's proportions change: node apps/app/scripts/render-splash.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const appDir = `${root}apps/app/`;
const require = createRequire(`${appDir}package.json`);
const font = readFileSync(
  require.resolve('@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf'),
).toString('base64');
const markSvg = readFileSync(
  `${root}docs/design/morrow-mark-light.svg`,
  'utf8',
);

// The canvas is square, as the splash plugins expect; the wordmark spans `fill` of its width.
const canvas = 1024;
const fill = 0.92;
// In the mark's 48-unit artboard: the name is 0.62 × the mark with 0.2 / 32 tracking, and the gap is space.sm / 32.
const nameScale = 0.62;
const tracking = 48 * (0.2 / 32);
const gap = 48 * (10 / 32);

const texts = { light: '#14213d', dark: '#eaf1fb' };

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: canvas, height: canvas },
});
for (const [scheme, colour] of Object.entries(texts)) {
  await page.setContent(`<!DOCTYPE html><html><head><style>
    @font-face { font-family: Plex; font-weight: 600; src: url(data:font/ttf;base64,${font}); }
    html, body { margin: 0; width: ${canvas}px; height: ${canvas}px; background: transparent; }
    body { display: flex; align-items: center; justify-content: center; }
    #w { display: flex; align-items: center; gap: ${gap}px; }
    #w svg { width: 48px; height: 48px; display: block; }
    #w span { font: 600 ${48 * nameScale}px/1 Plex; letter-spacing: ${tracking}px; color: ${colour}; }
  </style></head><body><div id="w">${markSvg}<span>Morrow</span></div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  // Scale the 48-unit wordmark up until it spans `fill` of the canvas, keeping it vector-sharp.
  const scale = await page.evaluate((target) => {
    const w = document.getElementById('w');
    const s = target / w.getBoundingClientRect().width;
    w.style.zoom = String(s);
    return s;
  }, canvas * fill);
  const box = await page.locator('#w').boundingBox();
  console.log(
    `${scheme}: zoom ${scale.toFixed(2)}, wordmark ${Math.round(box.width)} × ${Math.round(box.height)} px`,
  );
  await page.screenshot({
    path: `${appDir}assets/images/splash-icon${scheme === 'dark' ? '-dark' : ''}.png`,
    omitBackground: true,
  });
}
await browser.close();

/* =========================================================================
 * RED FRONT — Screenshot pipeline
 * Loads the game in headless Chromium, drives each deterministic ?scene=…,
 * waits for it to settle, and saves a PNG per scene into /shots for the
 * visual-review (game director) pass.
 *
 *   node tools/screenshot.js [scene1 scene2 ...]
 * ====================================================================== */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'shots');
const INDEX = 'file://' + path.join(ROOT, 'index.html');

const ALL = ['title', 'play', 'powerups', 'boss', 'gameover'];

async function main() {
  const scenes = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch({
    args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'],
  });
  const page = await browser.newPage({
    viewport: { width: 1024, height: 1060 },
    deviceScaleFactor: 2,
  });
  page.on('console', (m) => { if (m.type() === 'error') console.log('  [page error]', m.text()); });
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message));

  for (const scene of scenes) {
    const url = `${INDEX}?scene=${encodeURIComponent(scene)}`;
    await page.goto(url, { waitUntil: 'load' });
    // wait until the scene marks itself ready (fonts settled + rendered)
    await page.waitForFunction(() => window.__READY === true, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(450); // let any CSS animation reach a steady frame
    const el = await page.$('.cabinet');
    const file = path.join(OUT, `${scene}.png`);
    if (el) await el.screenshot({ path: file });
    else await page.screenshot({ path: file });
    console.log('  saved', path.relative(ROOT, file));
  }

  await browser.close();
  console.log('done.');
}

main().catch((e) => { console.error(e); process.exit(1); });

/* =========================================================================
 * RED FRONT — Playability smoke test
 * Loads the real (non-snapshot) game in headless Chromium and verifies it is
 * actually interactive: start, movement, firing, enemy activity, no errors.
 *   node tools/smoketest.js
 * ====================================================================== */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');

const INDEX = 'file://' + path.join(path.resolve(__dirname, '..'), 'index.html');
const results = [];
let failed = 0;
function check(name, cond, detail) {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
  if (!cond) failed++;
}

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 1060 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_CERT|net::/.test(m.text())) errors.push(m.text()); });

  await page.goto(INDEX, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__GAME, { timeout: 5000 });

  const initial = await page.evaluate(() => ({ state: window.__GAME.state, px: window.__GAME.player.x }));
  check('boots to title screen', initial.state === 'title', 'state=' + initial.state);

  // Start the game
  await page.keyboard.press('Enter');
  await page.waitForTimeout(120);
  const started = await page.evaluate(() => ({ state: window.__GAME.state, wave: window.__GAME.wave, enemies: window.__GAME.enemies.length }));
  check('Enter starts wave 1', started.state === 'play' && started.wave === 1, `state=${started.state} wave=${started.wave}`);
  check('enemies spawned', started.enemies > 0, 'count=' + started.enemies);

  // Movement: hold right
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');
  const movedR = await page.evaluate(() => window.__GAME.player.x);
  check('moves right', movedR > initial.px, `x:${initial.px.toFixed(0)}→${movedR.toFixed(0)}`);

  // Movement: hold left
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowLeft');
  const movedL = await page.evaluate(() => window.__GAME.player.x);
  check('moves left', movedL < movedR, `x:${movedR.toFixed(0)}→${movedL.toFixed(0)}`);

  // Firing
  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  const bullets = await page.evaluate(() => window.__GAME.playerBullets.length);
  await page.keyboard.up('Space');
  check('fires shells', bullets > 0, 'bullets=' + bullets);

  // Enemies are alive & moving
  const before = await page.evaluate(() => window.__GAME.enemies.map(e => e.y).reduce((a, b) => a + b, 0));
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => window.__GAME.enemies.map(e => e.y).reduce((a, b) => a + b, 0));
  check('enemy formation animates', before !== after);

  // Pause toggle
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(80);
  const paused = await page.evaluate(() => window.__GAME.state);
  check('P pauses', paused === 'pause', 'state=' + paused);
  await page.keyboard.press('KeyP');

  // Grant a powerup and confirm it registers
  await page.evaluate(() => window.__GAME.player.pickup('shield', window.__GAME));
  const shielded = await page.evaluate(() => window.__GAME.player.hasShield());
  check('powerup pickup works (shield)', shielded);

  // Let it run a bit longer and confirm still no errors / RAF alive
  const t1 = await page.evaluate(() => window.__GAME.time);
  await page.waitForTimeout(500);
  const t2 = await page.evaluate(() => window.__GAME.time);
  check('game loop advancing', t2 > t1, `time:${t1.toFixed(2)}→${t2.toFixed(2)}`);

  check('no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  await browser.close();
  console.log('\n' + results.join('\n'));
  console.log(`\n${failed === 0 ? 'ALL PASS ✅' : failed + ' FAILED ❌'}`);
  process.exit(failed === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });

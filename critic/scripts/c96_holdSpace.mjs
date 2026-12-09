// Critic run 96 (new; uiUxPolish, R322): a held Space is one press? Holds Space 1.5 s (the key repeating, as a browser sends it) and
// reads the pause state through the hold; then two quick presses. Usage: BASE=... node critic/scripts/c96_holdSpace.mjs [seed]
import { launch, open1938, save } from './c85_lib.mjs';
const seed = +(process.argv[2] ?? 96981);
const { browser, page, errors } = await launch(2560, 1305);
const out = { seed };
try {
  await open1938(page, seed);
  await page.mouse.click(1280, 500);
  const p = () => page.evaluate(() => window.__warsim.hud.paused.value);
  out.before = await p();
  const seen = [];
  await page.keyboard.down('Space');
  for (let i = 0; i < 15; i++) { await page.keyboard.down('Space'); seen.push(await p()); await page.waitForTimeout(100); } // repeats
  await page.keyboard.up('Space');
  out.during = seen; out.afterHold = await p();
  await page.keyboard.press('Space'); out.afterPress1 = await p();
  await page.waitForTimeout(150);
  await page.keyboard.press('Space'); out.afterPress2 = await p();
} catch (e) { out.error = String(e).slice(0, 300); }
out.errors = errors.filter((e) => !/AudioContext/.test(e));
console.log(JSON.stringify(out)); save('c96_holdSpace.json', out); await browser.close();

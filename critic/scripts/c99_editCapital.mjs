// Critic run 99 (new; editorScenarios): Berlin's land painted Unowned by the editor (radius 32, one click on Berlin), the game paused. Before and
// right after (no hour run): Germany's formations and men, the city that is Germany's capital (inspect full: capitalOf), and what the map's
// tooltip says over Berlin (hover). Then 3 days: the same. Usage: BASE=... node c99_editCapital.mjs [seed=99921]
import { chromium } from '@playwright/test';
import { BASE, shot, save, lookAt, screenOf, hours } from './c85_lib.mjs';
const seed = +(process.argv[2] ?? 99921);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: 2560, height: 1305 } })).newPage();
const out = { seed, errors: [] };
page.on('pageerror', (e) => out.errors.push(e.message));
await page.goto(`${BASE}/?scenario=1938&paused=1&seed=${seed}`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
const look = async () => page.evaluate(async () => { const I = await window.__warsim.sim.inspect(true); const g = I.nations.find((n) => n.name === 'nation.GER'); return { tick: I.tick, formations: g.formations, men: g.men, cells: g.cells, capitals: I.cities.filter((c) => c.capitalOf === g.id).map((c) => c.name), berlin: I.cities.filter((c) => c.name === 'Berlin').map((c) => ({ capitalOf: c.capitalOf })), gerForms: I.formations.filter((f) => f.nation === g.id && !f.wing).length }; });
const [bx, by] = await page.evaluate(() => { const c = window.__warsim.sim.mapLayers.cities.find((q) => q.name === 'Berlin'); return [c.x, c.y]; });
await lookAt(page, bx, by, 1500);
out.before = await look();
await page.getByTestId('editor-btn').click();
await page.getByTestId('editor-nation').selectOption('0');
await page.getByTestId('editor-radius').fill('32');
const [sx, sy] = await screenOf(page, bx, by);
await page.mouse.click(sx, sy);
await page.waitForTimeout(2000);
out.after = await look();
await page.getByTestId('editor-close').click();
await page.mouse.move(sx + 3, sy + 3); await page.waitForTimeout(1200);
out.tooltip = await page.evaluate(() => [...document.querySelectorAll('[class*="tooltip"], [data-testid*="tooltip"], .city-tip, .map-tip')].filter((e) => e.offsetParent !== null).map((e) => e.innerText).join(' | ').slice(0, 300));
out.shot = await shot(page, 'c99editCap_after.png');
await hours(page, 72);
out.after3d = await look();
console.log(JSON.stringify(out, null, 1));
save('c99_editCapital.json', out); await b.close(); console.log('done:');

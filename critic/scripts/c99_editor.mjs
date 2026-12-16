// Critic run 99 (new; editorScenarios, the rotation): the editor by its own controls on a 1938 world, at one size.
// A annex by the editor (GER takes POL): POL's land, men and wars after, undo, then 30 days run;
// B gold set to a nonsense value (-5e9, then 1e15) for LUX, 60 days run: the world's gold stays finite;
// C Berlin's land painted unowned (nation 0, radius max) by a real click (the terrain layer offers no water), 15 days run: the capital, the men there, page errors;
// D the scenario file: exported (download), imported into a fresh 1938 world by the editor's own input; the scenario hashes compared;
// E (phones) the panel over the map: share of the view it covers, a tap-paint, undo by its button.
// Usage: BASE=... node c99_editor.mjs <W> <H> <touch|desk> [seed=99901]
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { BASE, shot, save, settle, hours, inspect, cellOf, screenOf, lookAt } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', seed = +(process.argv[5] ?? 99901);
const L = `c99ed_${W}x${H}`;
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, acceptDownloads: true, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
const out = { W, H, touch, seed, errors: [] };
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`console: ${m.text()}`.slice(0, 300)); });
const tap = async (sel) => { const l = page.getByTestId(sel); if (touch) await l.tap(); else await l.click(); };
const open = async (s) => {
  await page.goto(`${BASE}/?scenario=1938&paused=1&seed=${s}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
};
// Cells by a city of the map's own list (c85_lib's cellOf reads fields mapLayers no longer has).
const cityAt = (page, re) => page.evaluate((re) => { const c = window.__warsim.sim.mapLayers.cities.find((q) => new RegExp(re, 'i').test(q.name)); return [c.x, c.y]; }, re);
const nat = (I, tag) => I.nations.find((n) => n.name === `nation.${tag}`);
const brief = (n) => n && { id: n.id, name: n.name, living: n.living, cells: n.cells, gold: n.gold, men: n.men, formations: n.formations, overlord: n.overlord };
try {
  await open(seed);
  let I = await inspect(page);
  const GER = nat(I, 'GER'), POL = nat(I, 'POL'), LUX = nat(I, 'LUX');
  out.keys = Object.keys(GER);
  await tap('editor-btn');
  await page.getByTestId('editor-panel').waitFor();
  const pb = await page.getByTestId('editor-panel').boundingBox();
  out.panel = { box: pb && [pb.x, pb.y, pb.width, pb.height].map(Math.round), viewShare: pb ? +((pb.width * Math.min(pb.height, H - pb.y)) / (W * H)).toFixed(2) : null };
  out.panelScroll = await page.getByTestId('editor-panel').evaluate((e) => ({ scrollH: e.scrollHeight, clientH: e.clientHeight }));
  await shot(page, `${L}_0_panel.png`);
  if (!touch) {
    // A: annex.
    await page.getByTestId('editor-nation').selectOption(String(GER.id));
    await page.getByTestId('editor-annex-target').selectOption(String(POL.id));
    const undo0 = (await inspect(page)).edits.undo;
    await tap('editor-annex');
    await page.waitForTimeout(1500);
    I = await inspect(page);
    const polF = (await page.evaluate(async (p) => (await window.__warsim.sim.inspect(true)).formations.filter((f) => f.nation === p).length, POL.id));
    out.A = { before: { GER: brief(GER), POL: brief(POL) }, after: { GER: brief(nat(I, 'GER')), POL: brief(nat(I, 'POL')) }, polFormations: polF, undoDelta: I.edits.undo - undo0,
      warsWithPOL: I.wars.filter((w) => JSON.stringify(w).includes(`${POL.id}`)).length, status: await page.getByTestId('editor-panel').innerText().then((t) => t.slice(-300)) };
    const [gx, gy] = await cityAt(page, '^(Warsaw|Warszawa)$');
    await lookAt(page, gx, gy, 3000);
    out.A.shot = await shot(page, `${L}_A_annex.png`);
    await hours(page, 30 * 24);
    I = await inspect(page);
    out.A.after30 = { GER: brief(nat(I, 'GER')), POL: brief(nat(I, 'POL')), wars: I.wars.length, tick: I.tick };
    out.A.shot30 = await shot(page, `${L}_A_annex_30d.png`);
    // B: gold.
    await page.getByTestId('editor-nation').selectOption(String(LUX.id));
    for (const g of ['-5000000000', '1000000000000000']) {
      await page.getByTestId('editor-gold').fill(g);
      await tap('editor-gold-set');
      await page.waitForTimeout(800);
      out[`B_${g}`] = brief(nat(await inspect(page), 'LUX'));
    }
    await hours(page, 60 * 24);
    I = await inspect(page);
    out.B = { LUX: brief(nat(I, 'LUX')), nonFinite: I.nations.filter((n) => Object.values(n).some((v) => typeof v === 'number' && !Number.isFinite(v))).map((n) => n.name), luxDiv: (await page.evaluate(async (p) => (await window.__warsim.sim.inspect(true)).formations.filter((f) => f.nation === p).length, LUX.id)) };
    // C: water over Berlin.
    out.C0 = { terrainOptions: await page.getByTestId('editor-layer').selectOption('terrain').then(() => page.getByTestId('editor-terrain').evaluate((e) => [...e.options].map((o) => o.textContent))) };
    await page.getByTestId('editor-layer').selectOption('nation');
    await page.getByTestId('editor-nation').selectOption('0');
    await page.getByTestId('editor-radius').fill('99');
    const [bx, by] = await cityAt(page, '^Berlin$');
    await lookAt(page, bx, by, 1500);
    const t0 = nat(await inspect(page), 'GER').cells;
    const [sx, sy] = await screenOf(page, bx, by);
    out.C = { at: [sx, sy].map(Math.round), onTop: await page.evaluate(({ sx, sy }) => { const e = document.elementFromPoint(sx, sy); return `${e?.tagName}#${e?.id}`; }, { sx, sy }) };
    await page.mouse.click(sx, sy);
    await page.waitForTimeout(1500);
    I = await inspect(page);
    out.C.gerCellsDelta = nat(I, 'GER').cells - t0;
    const full = await page.evaluate(async () => (await window.__warsim.sim.inspect(true)));
    out.C.berlin = full.cities.filter((c) => /berlin/i.test(c.name)).map((c) => ({ ...c }));
    out.C.shot = await shot(page, `${L}_C_unowned.png`);
    await hours(page, 15 * 24);
    const full2 = await page.evaluate(async () => (await window.__warsim.sim.inspect(true)));
    out.C.after15 = { GER: brief(nat(full2, 'GER')), berlin: full2.cities.filter((c) => /berlin/i.test(c.name)), formsNear: full2.formations.filter((f) => Math.hypot(f.x - bx, f.y - by) < 6).map((f) => [f.id, f.nation, Math.round(f.strength)]) };
    out.C.shot15 = await shot(page, `${L}_C_unowned_15d.png`);
    // D: export and import.
    await page.getByTestId('scenario-name').fill('c99 edited');
    const ex = await page.evaluate(async () => { const r = await window.__warsim.sim.exportScenario(); return { hash: r.hash, tick: r.tick, n: r.bytes.length }; });
    const dlP = page.waitForEvent('download', { timeout: 30000 });
    await tap('scenario-export');
    const dl = await dlP;
    const file = 'critic/c99_edited.warism-scenario';
    await dl.saveAs(file);
    out.D = { exported: ex, suggested: dl.suggestedFilename() };
    out.D.status = await page.getByTestId('scenario-status').innerText().catch(() => null);
    await open(seed + 2);
    await tap('editor-btn');
    await page.getByTestId('scenario-import').setInputFiles(file);
    await page.waitForTimeout(6000);
    out.D.statusAfter = await page.getByTestId('scenario-status').innerText().catch(() => null);
    const im = await page.evaluate(async () => { const r = await window.__warsim.sim.exportScenario(); return { hash: r.hash, tick: r.tick, n: r.bytes.length }; });
    out.D.imported = im;
    I = await inspect(page);
    out.D.after = { GER: brief(nat(I, 'GER')), POL: brief(nat(I, 'POL')), LUX: brief(nat(I, 'LUX')), gerCells: nat(I, 'GER').cells };
    out.D.shot = await shot(page, `${L}_D_imported.png`);
  } else {
    // E: a tap-paint on the map beside the panel, then undo by the button.
    const [gx, gy] = await cityAt(page, '^(Warsaw|Warszawa)$');
    await lookAt(page, gx, gy, 3000);
    await page.getByTestId('editor-nation').selectOption(String(GER.id));
    // The map point nearest the middle with the canvas on top.
    const pt = await page.evaluate(() => { let best = null, d = 1e9; for (let y = 10; y < innerHeight; y += 8) for (let x = 10; x < innerWidth; x += 8) { const e = document.elementFromPoint(x, y); if (e?.tagName !== 'CANVAS') continue; const q = Math.hypot(x - innerWidth / 2, y - innerHeight / 2); if (q < d) { d = q; best = [x, y]; } } return best; });
    const mapPts = await page.evaluate(() => { let n = 0, m = 0; for (let y = 4; y < innerHeight; y += 8) for (let x = 4; x < innerWidth; x += 8) { m++; if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') n++; } return +(n / m).toFixed(2); });
    out.E = { mapShare: mapPts, pt };
    const u0 = (await inspect(page)).edits.undo;
    if (pt) { await page.touchscreen.tap(pt[0], pt[1]); await page.waitForTimeout(1200); }
    out.E.undoAfterTap = (await inspect(page)).edits.undo - u0;
    out.E.panelOpenAfterTap = await page.getByTestId('editor-panel').isVisible();
    out.E.shot = await shot(page, `${L}_E_tap.png`);
    const ub = await page.getByTestId('editor-undo').boundingBox();
    out.E.undoBox = ub && [ub.x, ub.y, ub.width, ub.height].map(Math.round);
    await page.getByTestId('editor-undo').scrollIntoViewIfNeeded();
    await tap('editor-undo');
    await page.waitForTimeout(800);
    out.E.undoAfterUndo = (await inspect(page)).edits.undo - u0;
    // What covers the bottom bar's buttons.
    out.E.bottomCovered = await page.evaluate(() => ['stats-btn', 'history-btn', 'relations-btn', 'mapmode-btn', 'god-btn', 'settings-btn'].map((id) => { const e = document.querySelector(`[data-testid="${id}"]`); if (!e) return [id, 'none']; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [id, t === e || e.contains(t) ? 'itself' : `${t?.tagName}.${String(t?.className).slice(0, 30)}`]; }));
  }
} catch (e) { out.err = String(e).slice(0, 400); await shot(page, `${L}_err.png`).catch(() => {}); }
console.log(JSON.stringify(out, null, 1));
save(`c99_editor_${W}x${H}.json`, out); await b.close(); console.log('done:');

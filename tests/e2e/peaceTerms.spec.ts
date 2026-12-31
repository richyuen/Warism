import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { declareWar } from '../../src/sim/systems/war';
import { wantedBy } from '../../src/sim/warfare';
import { navOf } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { id1805, id1848 } from '../helpers/risingInvariants';
import { openMore } from './more';

// ROADMAP R554, ADR-1450: the player chooses the terms of a peace in the Actions tab: two of four provinces and money for the others, a vassal in place of a province, and what is refused.

const OUT = 'docs/evidence/R554';
const SCREENS = [
  { name: 'a desk', key: 'desk', viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'a phone upright', key: 'phone', viewport: { width: 390, height: 844 }, touch: true },
];
const SRD = id1848('SRD');

/** Sardinia, in the first hours of 1848, at war with `foe` and ahead by `lead`; it holds the four provinces it wants nearest Turin, or all of a small state. The save, the war and the provinces. */
function prepared(foe: string, lead: number): { save: string; war: number; foe: number; held: number[] } {
  const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848') });
  const { world: w } = sim;
  sim.step(2);
  w.alliances.guarantees = [];
  const D = id1848(foe);
  const war = declareWar(w, SRD, D)!;
  const g = navOf(w).graph;
  const at = capitalCell(w, SRD);
  const far = (p: number): number => (g.centre[p]! % w.cells.w - (at % w.cells.w)) ** 2 + (Math.floor(g.centre[p]! / w.cells.w) - Math.floor(at / w.cells.w)) ** 2;
  const its = wantedBy(w, SRD).filter((p) => w.cells.owner[g.centre[p]!] === D).sort((a, b) => far(a) - far(b));
  const held = foe === 'HAB' ? its.slice(0, 4) : [...new Set(Array.from(w.cells.province).filter((_, c) => w.cells.owner[c] === D))];
  for (let c = 0; c < w.cells.province.length; c++) if (held.includes(w.cells.province[c]!) && w.cells.owner[c] === D) w.setController(c, SRD);
  war.score = lead;
  w.settings.player = SRD;
  return { save: Buffer.from(sim.save()).toString('base64'), war: war.id, foe: D, held };
}

/** Austria's war with France in September 1805, ahead by 60, its army on the twelve provinces of France's nearest the Breisgau, which is Austria's. */
function prepared1805(): { save: string; war: number } {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805') });
  const { world: w } = sim;
  sim.step(2);
  const [HAB, FRA] = [id1805('HAB'), id1805('FRA')];
  const war = w.wars.list.find((x) => x.sides.some((y) => y.includes(FRA)) && x.sides.some((y) => y.includes(HAB)))!;
  const its = war.sides[0].includes(HAB) ? 0 : 1;
  for (const k of [0, 1] as const) war.sides[k] = [k === its ? HAB : FRA];
  const { centre } = navOf(w).graph;
  const own = (p: number, n: number): boolean => p > 0 && centre[p]! >= 0 && w.cells.owner[centre[p]!] === n;
  const far = (p: number, q: number): number => ((centre[p]! % w.cells.w) - (centre[q]! % w.cells.w)) ** 2 + (Math.floor(centre[p]! / w.cells.w) - Math.floor(centre[q]! / w.cells.w)) ** 2;
  const seat = w.cells.province[capitalCell(w, FRA)]!;
  const all = [...centre.keys()];
  const breisgau = all.filter((p) => own(p, HAB)).sort((p, q) => far(p, seat) - far(q, seat))[0]!;
  const held = all.filter((p) => p !== seat && own(p, FRA)).sort((p, q) => far(p, breisgau) - far(q, breisgau)).slice(0, 12);
  for (let c = 0; c < w.cells.province.length; c++) if (held.includes(w.cells.province[c]!) && w.cells.owner[c] === FRA) w.setController(c, HAB);
  war.score = its === 0 ? 60 : -60;
  w.nations.cols.income[FRA] = 5_000; // as rich as it is decades on: four digits a month
  w.settings.player = HAB;
  return { save: Buffer.from(sim.save()).toString('base64'), war: war.id };
}

/** France's war with Austria in September 1805, ahead by 60: Italy, which is bound to it, on what it wants of Venetia, and France's free allies, Bavaria first of them, on what those want. `venetia`: the middles of Italy's provinces. */
function preparedFrance(): { save: string; war: number; venetia: number[] } {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805') });
  const { world: w } = sim;
  sim.step(2);
  const [HAB, FRA, ITK] = [id1805('HAB'), id1805('FRA'), id1805('ITK')];
  const war = w.wars.list.find((x) => x.sides.some((y) => y[0] === FRA) && x.sides.some((y) => y[0] === HAB))!;
  const its = war.sides[0][0] === FRA ? 0 : 1;
  const { centre } = navOf(w).graph;
  const wanted = new Map(war.sides[its].map((n) => [n, wantedBy(w, n).filter((p) => w.cells.owner[centre[p]!] === HAB)] as const));
  for (const [n, l] of wanted) for (let c = 0; c < w.cells.province.length; c++) if (l.includes(w.cells.province[c]!) && w.cells.owner[c] === HAB && w.cells.controller[c] === HAB) w.setController(c, n);
  war.score = its === 0 ? 60 : -60;
  w.settings.player = FRA;
  return { save: Buffer.from(sim.save()).toString('base64'), war: war.id, venetia: wanted.get(ITK)!.map((p) => centre[p]!) };
}

/** The width that is left beside the chosen option's words in a select, in pixels: none is under nought where they are whole. */
const spare = (page: Page, testId: string): Promise<number> =>
  page.getByTestId(testId).evaluate((el) => {
    const c = document.createElement('canvas').getContext('2d')!;
    const [s, sel] = [getComputedStyle(el), el as HTMLSelectElement];
    c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return sel.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - c.measureText(sel.selectedOptions[0]!.text).width;
  });

/** Opens the world paused, loads the save and shows the Actions of its player, `me`. */
async function open(page: Page, save: string, scenario: '1848' | '1805' = '1848', me = SRD): Promise<void> {
  await page.goto(`/?scenario=${scenario}&seed=1&paused=1`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
  await page.evaluate(async (b64) => {
    const { sim, view } = window.__warsim!;
    const before = view!.snapshots;
    await sim.load(Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)));
    await new Promise<void>((done) => {
      const wait = (): void => (view!.snapshots > before ? done() : void setTimeout(wait, 5));
      wait();
    });
  }, save);
  await page.evaluate((n) => window.__warsim!.view!.select(n), me);
  await expect(page.getByTestId('take-control')).toHaveCount(0); // the save's player is known to the page
  await page.getByTestId('tab-actions').click();
}

for (const s of SCREENS) {
  test.describe(s.name, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? { hasTouch: true, isMobile: true } : {}) });

    test('two of four provinces and money for the others; what is more is refused, and says so', async ({ page }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const { save, war, foe } = prepared('HAB', 40);
      await open(page, save);
      const id = (t: string) => page.getByTestId(t);
      const own = `act-terms-${war}`;
      const says = id(own);
      const offer = id(`act-peace-${war}`);
      await expect(says).toHaveText(/^A peace today: \S.* gives up .+ and 3 more provinces and pays for 2 years\.$/);
      await expect(id(`${own}-sum`)).toHaveText('40 of 40');
      await expect(offer).toBeEnabled();
      await id(`${own}-open`).click();
      const boxes = page.locator(`[data-testid^="${own}-land-"]:checked`);
      await expect(boxes).toHaveCount(4);
      const panel = id(`${own}-own`);
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/${s.key}-as-the-time-has-it.png` });
      // Two of them are left out: the sum falls, the peace is told anew.
      const names = await panel.locator('.act-terms-row:has(input:checked) .act-terms-name').allInnerTexts();
      await boxes.nth(3).click();
      await expect(boxes).toHaveCount(3);
      await boxes.nth(2).click();
      await expect(boxes).toHaveCount(2);
      await expect(says).toHaveText(/gives up .+ and one more province and pays for 2 years\.$/);
      const sum = async (): Promise<number> => Number((await id(`${own}-sum`).innerText()).split(' ')[0]);
      expect(await sum()).toBeLessThan(35);
      // Four years of money is more than that, and refused; two and a half are not.
      await id(`${own}-money`).selectOption('48');
      await expect(id(`act-why-peace-${war}`)).toHaveText(/^They refuse: all of it comes to \d+, and your lead is worth 40\. Leave something out\.$/);
      await expect(offer).toBeDisabled();
      await id(`act-why-peace-${war}`).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/${s.key}-refused.png` });
      await id(`${own}-money`).selectOption('30');
      await expect(id(`act-why-peace-${war}`)).toHaveCount(0);
      expect(await sum()).toBeLessThanOrEqual(40);
      await expect(says).toHaveText(/and one more province and pays for 30 months\.$/);
      await page.screenshot({ path: `${OUT}/${s.key}-chosen.png` });
      // The money's words are whole in their box, and the finger finds each row.
      expect(await spare(page, `${own}-money`)).toBeGreaterThanOrEqual(0);
      if (s.touch) for (const row of await panel.locator('.act-terms-row, .act-terms-open').all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(28);
      // The world has the choice: the tab shut and opened again, it stands.
      await id('tab-build').click();
      await id('tab-actions').click();
      await expect(id(`${own}-own`)).toHaveAttribute('data-own', '1');
      await offer.click();
      await expect(offer).toHaveCount(0);
      const peace = await page.evaluate(async () => (await window.__warsim!.sim.history()).filter((r) => r.terms).at(-1)?.terms);
      expect(peace).toMatchObject({ more: 1, months: 30 });
      expect(names.some((n) => peace!.land.endsWith(n))).toBe(true);
      // The news of it has what was chosen; closed, for on a phone it lies over More's drawer (ROADMAP R586).
      await expect(id('player-alert-text').first()).toHaveText(/^Sardinia made peace with .+, which gives up .+ and one more province and pays for 30 months$/);
      await page.screenshot({ path: `${OUT}/${s.key}-signed.png` });
      const close = id('player-alert-close');
      while ((await close.count()) > 0) await close.first().click();
      await openMore(page);
      await id('history-btn').click();
      await expect(id('history-panel')).toContainText(/made peace with .+, which gives up .+ and one more province and pays for 30 months/);
      expect(await page.evaluate((n) => window.__warsim!.hud.stats.value!.nations.find((x) => x.id === n)!.overlord, foe)).toBe(0);
    });

    test('of 1805, with more gold', async ({ page }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const { save, war } = prepared1805();
      await open(page, save, '1805', id1805('HAB'));
      const own = `act-terms-${war}`;
      await expect(page.getByTestId(own)).toHaveText(/^A peace today: France .+\.$/);
      await page.getByTestId(`${own}-open`).click();
      const list = page.getByTestId(`${own}-own`);
      expect(await list.locator('input[type="checkbox"]').count()).toBeGreaterThan(0);
      const money = page.getByTestId(`${own}-money`);
      // The longest words of all that can be chosen.
      const [months] = await money.locator('option').evaluateAll((l) => (l as HTMLOptionElement[]).map((o) => [o.value, o.text.length] as const).sort((a, b) => b[1] - a[1])[0]!);
      await money.selectOption(String(months));
      await money.scrollIntoViewIfNeeded();
      expect(await money.locator('option:checked').innerText()).toMatch(/^\d,\d{3} a month for \d+ months$/);
      expect(await spare(page, `${own}-money`)).toBeGreaterThanOrEqual(0);
      await page.screenshot({ path: `${OUT}/${s.key}-1805.png` });
    });

    test('as France in 1805: the land for a state bound to it is its to choose, and what its allies get is told (R587)', async ({ page }) => {
      test.setTimeout(180_000);
      mkdirSync('docs/evidence/R587', { recursive: true });
      const { save, war, venetia } = preparedFrance();
      await open(page, save, '1805', id1805('FRA'));
      const id = (t: string) => page.getByTestId(t);
      const own = `act-terms-${war}`;
      const more = async (): Promise<number> => Number(/ and (\d+) more provinces/.exec(await id(own).innerText())![1]);
      const all = await more();
      await id(`${own}-open`).click();
      const panel = id(`${own}-own`);
      const boxes = panel.locator('input[type="checkbox"]');
      await expect(boxes).toHaveCount(venetia.length);
      const given = panel.locator('input[type="checkbox"]:checked');
      await expect(panel.locator('[data-testid*="-for-"]')).toHaveText('For Kingdom of Italy, which is bound to you:');
      const theirs = /^Your allies get \S.+ and (\d+) more provinces as well\. That part is not yours to choose\.$/;
      await expect(id(`${own}-theirs`)).toHaveText(theirs);
      const free = Number(theirs.exec(await id(`${own}-theirs`).innerText())![1]) + 1;
      expect((await given.count()) + free).toBe(all + 1);
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `docs/evidence/R587/${s.key}-as-the-time-has-it.png` });
      // The two largest of Italy's are left to Austria, for a year more of money; the allies' part is as it was.
      for (const name of ['Friuli', 'Zara']) await panel.getByLabel(name).uncheck();
      await expect.poll(more).toBe(all - 2);
      await id(`${own}-money`).selectOption('36');
      await expect(id(`act-why-peace-${war}`)).toHaveCount(0);
      await expect(id(own)).toHaveText(/ and pays for 3 years\.$/);
      await expect(id(`${own}-theirs`)).toHaveText(theirs);
      const kept = await given.count();
      await id(`${own}-theirs`).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `docs/evidence/R587/${s.key}-chosen.png` });
      if (s.touch) for (const row of await panel.locator('.act-terms-row').all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(28);
      expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      await id(`act-peace-${war}`).click();
      await expect(id(`act-peace-${war}`)).toHaveCount(0);
      expect(await page.evaluate(async () => (await window.__warsim!.sim.history()).filter((r) => r.terms).at(-1)?.terms)).toMatchObject({ more: all - 2, months: 36 });
      // As much of Venetia is Italy's as was asked for.
      const italian = (): Promise<number> => page.evaluate(([l, n]) => {
        const owner = window.__warsim!.view!.ownerCopy();
        return l.filter((c) => owner[c] === n).length;
      }, [venetia, id1805('ITK')] as const);
      await expect.poll(italian).toBe(kept);
    });

    test('a small state for a vassal, where the peace of the time would make it a part of the winner', async ({ page }) => {
      test.setTimeout(180_000);
      const { save, war, foe } = prepared('MOD', 60);
      await open(page, save);
      const id = (t: string) => page.getByTestId(t);
      const own = `act-terms-${war}`;
      await expect(id(own)).toHaveText(/^A peace today: Modena is annexed\.$/);
      await id(`${own}-open`).click();
      await expect(id(`${own}-end`)).toHaveValue('annexed');
      await id(`${own}-end`).selectOption('bound');
      await expect(id(own)).toHaveText(/^A peace today: Modena becomes a vassal\.$/);
      await expect(id(`${own}-sum`)).toHaveText('36 of 60');
      await id(`${own}-own`).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/${s.key}-a-vassal.png` });
      await id(`act-peace-${war}`).click();
      await expect(id(`act-peace-${war}`)).toHaveCount(0);
      await expect.poll(() => page.evaluate((n) => window.__warsim!.hud.stats.value!.nations.find((x) => x.id === n)?.overlord ?? -1, foe)).toBe(SRD);
    });
  });
}

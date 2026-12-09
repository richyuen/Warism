/**
 * ROADMAP R330 (critic run 96, R96-N2): what each front order gains at its front. A 1938 world of `seed` (heroes on with
 * `heroes`, as the critic's page had it), run `pre` days, then `tag` played (its AI as the Play start leaves it) and at
 * war with `enemy` (declared if it is not); the order at the second hour, then `days` days. Per order, the same world:
 * - front: cells the enemy held at the order that `tag` holds at the end (`+me`) or an ally of `tag` (`+ally`), and cells
 *   `tag` held then that the enemy itself holds (`-`); km² of each;
 * - nation: `tag`'s whole land, km², end against the order (as the critic's page read it);
 * - marches: `tag`'s formations given a march onto a cell the enemy holds as it is given, after the order (R282: none
 *   under Hold);
 * - the order read back at the end and whether the war stands; both armies' men about the front at the end (`playerFronts`).
 *
 * Usage: npx tsx tools/diag/frontStances.ts <days> <pre> <heroes:0|1> <TAG:ENEMY:seed>...
 */
import { FrontStance } from '../../src/shared/commands';
import { playerFronts, stanceOf } from '../../src/sim/ai/frontOrders';
import { DEPLOY_RANGE_CELLS } from '../../src/sim/ai/operational';
import { frontierOf, frontNeighbours, PRESSURE_RADIUS } from '../../src/sim/systems/territory';
import { neighbours4 } from '../../src/sim/nav/grid';
import { cellKm2ByRow } from '../../src/sim/landCounts';
import { SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../headless/assets';

const days = Number(process.argv[2]);
const pre = Number(process.argv[3]);
const heroes = process.argv[4] === '1';
const cases = process.argv.slice(5).map((a) => {
  const [tag, enemy, seed] = a.split(':');
  return { tag: tag!, enemy: enemy!, seed: Number(seed) };
});
const assets = loadAssets1938(SIZE_1938.w);
const id = (t: string): number => TAGS_1938.indexOf(t) + 1;
const STANCES = [['auto', FrontStance.auto], ['hold', FrontStance.hold], ['attack', FrontStance.attack]] as const;
const k = (v: number): string => `${Math.round(v / 100) / 10}k`;

for (const { tag, enemy, seed } of cases) {
  const [me, foe] = [id(tag), id(enemy)];
  const rows: string[] = [];
  for (const [name, stance] of STANCES) {
    const s = new Sim({ scenario: '1938', seed, assets, ...(heroes ? { options: { heroes: 'on' } } : {}) });
    const w = s.world;
    const quiet = (): void => {
      w.out.events.length = 0;
      w.out.fires.length = 0;
    };
    if (pre > 0) s.step(pre * 24, quiet);
    s.command({ kind: 'setPlayer', nation: me });
    if (!w.wars.atWar(me, foe)) s.command({ kind: 'declareWar', attacker: me, defender: foe });
    s.step(2, quiet);
    if (stance !== FrontStance.auto) s.command({ kind: 'setFrontOrder', nation: me, target: foe, stance });
    s.step(1, quiet);
    const ctl = w.cells.controller;
    const rowKm2 = cellKm2ByRow(w.cells.w, w.cells.h);
    const km2 = (c: number): number => rowKm2[Math.floor(c / w.cells.w)]!;
    const theirs = new Set<number>();
    const mine: number[] = [];
    let landAt = 0;
    for (let c = 0; c < ctl.length; c++) {
      if (ctl[c] === foe) theirs.add(c);
      else if (ctl[c] === me) {
        mine.push(c);
        landAt += km2(c);
      }
    }
    const f = w.formations.cols;
    const army = (): number => {
      let t = 0;
      for (const fid of w.formations.ids()) if (f.nation[fid] === me && !w.offLand(fid) && !w.isFleet(fid) && !w.isWing(fid)) t += f.strength[fid]!;
      return t;
    };
    const at0 = playerFronts(w).find((x) => x.enemy === foe);
    // The front's own cells, and the side's land a march can cross to them from: the men of the army standing on it.
    const side = (n: number): boolean => n === me || (n !== 0 && w.wars.sameSide(n, me));
    const nb: number[] = [];
    const line = (): number[] => [...frontierOf(w)].filter((c) => ctl[c] === me && frontNeighbours(w, c, nb).some((x) => ctl[x] === foe));
    const reach = new Set<number>(line());
    const queue = [...reach];
    const n4: number[] = [];
    while (queue.length > 0) {
      const c = queue.pop()!;
      for (const x of neighbours4(c, w.cells.w, w.cells.h, w.settings.loopingMap, n4)) {
        if (!reach.has(x) && side(ctl[x]!)) {
          reach.add(x);
          queue.push(x);
        }
      }
    }
    let reachMen = 0;
    let rangeMen = 0;
    const range = w.atSize(DEPLOY_RANGE_CELLS);
    const lineAt = line();
    for (const fid of w.formations.ids()) {
      if (f.nation[fid] !== me || w.offLand(fid) || w.isFleet(fid) || w.isWing(fid)) continue;
      if (!reach.has(Math.floor(f.y[fid]!) * w.cells.w + Math.floor(f.x[fid]!))) continue;
      reachMen += f.strength[fid]!;
      // Within the plan's range of the front (DEPLOY_RANGE_CELLS, ADR-187: an allotment takes none from farther).
      const near = lineAt.some((c) => {
        let dx = Math.abs((c % w.cells.w) + 0.5 - f.x[fid]!);
        if (w.settings.loopingMap && dx > w.cells.w / 2) dx = w.cells.w - dx;
        const dy = Math.floor(c / w.cells.w) + 0.5 - f.y[fid]!;
        return dx * dx + dy * dy <= range * range;
      });
      if (near) rangeMen += f.strength[fid]!;
    }
    // The share of the front's cells with a formation of ours within the pressure's radius.
    const R = w.atSizeWhole(PRESSURE_RADIUS);
    const covered = (): string => {
      const cells = line();
      const near = new Set<number>();
      for (const fid of w.formations.ids()) {
        if (f.nation[fid] !== me || w.offLand(fid) || w.isFleet(fid) || w.isWing(fid)) continue;
        const fx = Math.floor(f.x[fid]!);
        const fy = Math.floor(f.y[fid]!);
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) near.add((fy + dy) * w.cells.w + ((fx + dx + w.cells.w) % w.cells.w));
      }
      return cells.length === 0 ? '-' : `${Math.round((100 * cells.filter((c) => near.has(c)).length) / cells.length)}%`;
    };
    const cover: string[] = [];
    // Days 1, 3 and 5: the men at the front (`playerFronts`) and, of the others, those on a march to within 8 cells of it.
    const comingAt: string[] = [];
    const coming = (): string => {
      const cells = line();
      const at = playerFronts(w).find((x) => x.enemy === foe)?.mine ?? 0;
      const near = new Set<number>();
      for (const c of cells) {
        const cx = c % w.cells.w;
        const cy = Math.floor(c / w.cells.w);
        for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) near.add((cy + dy) * w.cells.w + ((cx + dx + w.cells.w) % w.cells.w));
      }
      let bound = 0;
      for (const fid of w.formations.ids()) {
        if (f.nation[fid] !== me || w.offLand(fid) || w.isFleet(fid) || w.isWing(fid) || f.moving[fid] !== 1) continue;
        const here = Math.floor(f.y[fid]!) * w.cells.w + Math.floor(f.x[fid]!);
        if (!near.has(here) && near.has(f.targetCell[fid]!)) bound += f.strength[fid]!;
      }
      return `${k(at)}+${k(bound)}`;
    };
    const start = `at the order ${at0 ? `${at0.cells} cells, ${k(at0.mine)} to ${k(at0.theirs)}` : 'no front'}, army ${k(army())}, of it on land joined to the front ${k(reachMen)}, within the plan's range of it ${k(rangeMen)}`;
    const bound = new Map<number, number>();
    const target = (fid: number): number => (f.moving[fid] === 1 && f.retreat[fid] === 0 ? f.targetCell[fid]! : -1);
    for (const fid of w.formations.ids()) if (f.nation[fid] === me) bound.set(fid, target(fid));
    const stood = new Set<number>();
    let marches = 0;
    for (let h = 0; h < days * 24; h++) {
      s.step(1, quiet);
      for (const fid of w.formations.ids()) {
        if (f.nation[fid] !== me) continue;
        stood.add(Math.floor(f.y[fid]!) * w.cells.w + Math.floor(f.x[fid]!));
        const to = target(fid);
        if (to >= 0 && to !== bound.get(fid) && ctl[to] === foe) marches++;
        bound.set(fid, to);
      }
      if ((h + 1) % 120 === 0) cover.push(covered());
      if (h + 1 === 24 || h + 1 === 72 || h + 1 === 120) comingAt.push(coming());
    }
    let gMe = 0;
    let gAlly = 0;
    let unstood = 0;
    const allies = new Map<string, number>();
    let gMeKm = 0;
    let gAllyKm = 0;
    for (const c of theirs) {
      const n = ctl[c]!;
      if (n === me) {
        gMe++;
        gMeKm += km2(c);
        if (!stood.has(c)) unstood++;
      } else if (n !== 0 && n !== foe && w.wars.sameSide(n, me)) {
        gAlly++;
        gAllyKm += km2(c);
        const t = TAGS_1938[n - 1] ?? String(n);
        allies.set(t, (allies.get(t) ?? 0) + 1);
      }
    }
    const lost = mine.filter((c) => ctl[c] === foe);
    const lostKm = lost.reduce((a, c) => a + km2(c), 0);
    let landEnd = 0;
    for (let c = 0; c < ctl.length; c++) if (ctl[c] === me) landEnd += km2(c);
    const read = stanceOf(w, foe);
    const fr = playerFronts(w).find((x) => x.enemy === foe);
    const odds = `; ${start}; at the end ${fr ? `${k(fr.mine)} to ${k(fr.theirs)}` : 'no front'}, army ${k(army())}; gained cells no formation of ours stood in ${unstood} of ${gMe}; line covered ${cover.join(' ')}; at the front + marching to it, days 1 3 5: ${comingAt.join(' ')}${allies.size ? `; ally ${[...allies].map(([t, n]) => `${t} ${n}`).join(' ')}` : ''}`;
    rows.push(
      `${name}: front +${gMe} me (${k(gMeKm)}) +${gAlly} ally (${k(gAllyKm)}) -${lost.length} (${k(lostKm)}) net ${k(gMeKm + gAllyKm - lostKm)} km²; ` +
        `nation ${landEnd - landAt >= 0 ? '+' : ''}${k(landEnd - landAt)}; marches onto theirs ${marches}; order ${read}${w.wars.atWar(me, foe) ? '' : ' (war over)'}${odds}`,
    );
  }
  process.stdout.write(`${tag}:${enemy}:${seed} pre ${pre}d, ${days}d${heroes ? ', heroes' : ''}\n  ${rows.join('\n  ')}\n`);
}
process.stdout.write('done:\n');

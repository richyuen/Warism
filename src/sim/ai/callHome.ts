/**
 * The way home of an army behind the land of states at peace (ROADMAP R565, ADR-1453, SPEC §7.2), in a world with rules of war of its own (`World.warfare`).
 *
 * A peace gives a state land apart from its own (France the north of Germany, from Prussia); the army that took it stands there still, and with the war ended its right to march
 * through the small states between. Fifty French divisions by Berlin were counted for a front in the Pyrenees and for a border with Austria that they had no way to, and three wars on
 * Austria were given up for want of them. Bernadotte's corps in Hanover, September 1805, was as shut in: it marched to the Danube through Hesse-Kassel and Prussia's Ansbach, both at peace.
 *
 * So who is not needed there is called home when a war is to be fought at home: every EVERY days, on a day by its number, each nation whose army is its AI's looks at the pieces of land that
 * its formations stand on (`piecesOf`), of the landmass that its capital is on. If a way leads from the capital to an enemy, or to the border of a war that the nation prepares or that is
 * prepared on it, then from a piece that no way leads to either from, nor to the capital, all go home but a garrison, the nearest first: to the nearest of the nation's land that hangs together
 * with the capital, no farther than REPATRIATE_CELLS, over any land but an enemy's and over no strait (`marchHome`), as who stands on another's land goes home (ADR-169).
 *
 * The garrison is the share of the nation's army on that landmass that the piece is of its land there, by the provinces whose middle it holds, but for land that is not its own country's
 * (their cores) half of that; one formation at the least, where there is such a province. Barbou's brigade stays in Hanover, and Norway keeps the third of Denmark's army that it has; at
 * Göttingen, a corner of a province, nobody stays.
 */
import { nearestCellWhere } from '../data/ownership';
import { piecesOf } from '../nav/pieces';
import { capitalCell } from '../systems/capitals';
import { cellDist } from '../systems/elements';
import { homeward, marchHome, passageOf, REPATRIATE_CELLS } from '../systems/movement';
import { navOf, type World } from '../world';
import { AiLayer, aiRuns, playerHeld } from './layers';
import { massPoints } from './massing';

/** What a cell of land counts for in the garrison of its piece that is not the country's own: a conquered land is thinly held. */
export const TAKEN = 0.5;
/** Days from one look to the next. */
export const EVERY = 10;

/** The marches home of the nations whose day it is. */
export function callHome(world: World): void {
  const day = world.tick / 24;
  const nc = world.nations.cols;
  const f = world.formations.cols;
  const armies = new Map<number, number[]>();
  world.formations.forEach((id) => {
    const n = f.nation[id]!;
    if ((day + n) % EVERY !== 0 || world.offLand(id)) return;
    const army = armies.get(n);
    if (army) army.push(id);
    else armies.set(n, [id]);
  });
  for (const [n, army] of [...armies].sort((a, b) => a[0] - b[0])) if (nc.living[n] === 1 && aiRuns(world, n, AiLayer.army)) callHomeOf(world, n, army);
}

/**
 * Against whom nation `n` fights another state's war, or is to fight one: that it prepares, or that is prepared on it and told of. A free state's people in arms is one (`rising.arms`: Spain's, from 1808; ROADMAP R554:
 * a player had made peace with Britain for France, there was peace on the Elbe too, where 62 of its 119 divisions stood, and the war in Spain, its last, called nobody); a rising of its own people is none.
 */
function against(world: World, n: number): Set<number> {
  const out = new Set<number>();
  for (const { sides, rising, inner } of world.wars.list) {
    if (rising ? !rising.arms : inner) continue;
    for (const s of [0, 1] as const) if (sides[s].includes(n)) for (const m of sides[1 - s]!) if (world.wars.atWar(n, m)) out.add(m);
  }
  for (const [by, { target }] of world.massing) {
    if (by === n) out.add(target);
    else if (target === n && world.massTold.has(by)) out.add(by);
  }
  return out;
}

function callHomeOf(world: World, n: number, all: readonly number[]): void {
  const { w, h, controller, province } = world.cells;
  const { grid, graph } = navOf(world);
  const land = grid.component;
  const f = world.formations.cols;
  const seat = capitalCell(world, n);
  const foes = seat < 0 ? null : against(world, n);
  if (!foes || foes.size === 0) return;
  const cellOf = (id: number): number => Math.floor(f.y[id]!) * w + Math.floor(f.x[id]!);
  const pieceAt = piecesOf(grid, graph, passageOf(world, n));
  const main = pieceAt(seat);
  const army = all.filter((id) => land[cellOf(id)] === land[seat]);
  // (Who is on the way home already is there no more.)
  const apart = new Map<number, number[]>();
  for (const id of army) {
    const p = f.home[id] === 0 ? pieceAt(cellOf(id)) : main;
    if (p < 0 || p === main) continue;
    const there = apart.get(p);
    if (there) there.push(id);
    else apart.set(p, [id]);
  }
  if (main < 0 || apart.size === 0) return;

  // Where it has a war to fight, a rising's too.
  const wars = new Set<number>();
  for (const m of foes) for (const p of massPoints(world, n, m)) wars.add(pieceAt(p));
  world.formations.forEach((id) => {
    if (world.wars.atWar(n, f.nation[id]!) && !world.offLand(id)) wars.add(pieceAt(cellOf(id)));
  });
  if (!wars.has(main)) return;
  /** By piece, its land in cells, by the provinces whose middle the nation holds. */
  const held = new Map<number, number>();
  let whole = 0;
  for (let a = 1; a < graph.nodeCount; a++) {
    const c = graph.centre[a]!;
    if (c < 0 || controller[c] !== n || land[c] !== land[seat]) continue;
    const p = pieceAt(c);
    held.set(p, (held.get(p) ?? 0) + graph.cells[a]! * (world.provinces.core[province[c]!] === n ? 1 : TAKEN));
    whole += graph.cells[a]!;
  }

  const way = homeward(world, n, true);
  for (const [p, there] of apart) {
    if (wars.has(p)) continue;
    const kept = held.get(p) ?? 0;
    let go = there.length - (kept > 0 ? Math.max(1, Math.floor((army.length * kept) / whole)) : 0);
    if (go <= 0) continue;
    /** By the cell it stands on, where a formation goes home to. */
    const homes = new Map<number, number>();
    const homeOf = (id: number): number => {
      const c = cellOf(id);
      let to = homes.get(c);
      if (to === undefined) homes.set(c, (to = nearestCellWhere((k) => controller[k] === n && land[k] === land[seat] && pieceAt(k) === main, f.x[id]!, f.y[id]!, w, h, world.atSize(REPATRIATE_CELLS), world.settings.loopingMap)));
      return to;
    };
    const far = there.flatMap((id) => {
      const to = f.engaged[id] === 1 || f.retreat[id]! > 0 || playerHeld(world, id) ? -1 : homeOf(id);
      return to < 0 ? [] : [{ id, to, d: cellDist(world, f.x[id]!, f.y[id]!, (to % w) + 0.5, Math.floor(to / w) + 0.5) }];
    });
    for (const { id, to } of far.sort((a, b) => a.d - b.d || a.id - b.id)) {
      // Where the nearest has no way nobody is asked further: from the north of Norway the long way round by Finland and Russia would be within the limit, which is by how far off one stands.
      if (go-- <= 0 || !marchHome(world, id, to, way)) break;
    }
  }
}

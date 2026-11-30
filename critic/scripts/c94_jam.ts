// Critic run 94 (new): how the jam of c94_away.ts came: 1938 SEED, formations IDS of nation N from day A to B: each day one line when anything
// changed: place, holder, marching, home, the next step's holder, N's war with / alliance beside the holder and the next. Usage: npx tsx critic/scripts/c94_jam.ts <seed> <nation> <ids> <a> <b>
import { SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
import { EventKind } from '../../src/shared/events';
const [seedS, nS, idS, aS, bS] = process.argv.slice(2);
const s = new Sim({ scenario: '1938', seed: +seedS, assets: loadAssets1938(SIZE_1938.w) });
const tags = TAGS_1938 as readonly string[], n = +nS, ids = idS.split(',').map(Number);
const names = Object.fromEntries(Object.entries(EventKind).map(([k, v]) => [v as number, k]));
const T = (k: number): string => tags[k - 1] ?? `#${k}`;
let last = '';
const q = (w: typeof s.world): void => { w.out.events.length = 0; w.out.fires.length = 0; };
while (s.tick < +aS * 24) s.step(6, q);
while (s.tick < +bS * 24) {
  s.step(6, (w) => { const e = w.out.events; for (let i = 0; i < e.length; i += 6) if ((e[i + 2] === n || e[i + 3] === n) && /War|Peace|Alli|Puppet|Annex|Ceded|Joined|Left/.test(String(names[e[i + 1]!]))) console.log(`   day ${(w.tick / 24).toFixed(1)} ${names[e[i + 1]!]} ${T(e[i + 2]!)} ${T(e[i + 3]!)} ${e[i + 4]}`); q(w); });
  const w = s.world, c = w.formations.cols, W = w.cells.w;
  const rows = ids.filter((f) => w.formations.has(f)).map((f) => {
    const cell = Math.floor(c.y[f]!) * W + Math.floor(c.x[f]!), h = w.cells.controller[cell]!, p = w.paths.get(f), nx = p?.[c.pathStep[f]! + 1], nh = nx === undefined ? 0 : w.cells.controller[nx]!, th = w.cells.controller[c.targetCell[f]!]!;
    const rel = (k: number): string => (k === 0 ? '' : k === n ? 'own' : w.wars.atWar(n, k) ? 'WAR' : w.wars.sameSide(n, k) ? 'side' : w.nations.cols.overlord[k] === n ? 'puppet' : 'peace');
    return `${f} ${w.embarked.has(f) ? 'aboard ' : ''}@${c.x[f]!.toFixed(1)},${c.y[f]!.toFixed(1)} on ${T(h)}(${rel(h)}) own ${T(w.cells.owner[cell]!)} mov ${c.moving[f]} home ${c.home[f]} next ${nh ? T(nh) + '(' + rel(nh) + ')' : '-'} target ${T(th)}(${rel(th)}) eng ${c.engaged[f]} sup ${c.supply[f]!.toFixed(1)}`;
  }).join(' | ');
  if (rows !== last) console.log(`day ${(s.tick / 24).toFixed(2)} ${rows}`);
  last = rows;
}

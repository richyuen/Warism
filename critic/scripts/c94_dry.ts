// Critic run 94 (new): R256 off the builder's checker: a free world (1938 plain, or random), every 6 hours each land formation ashore:
// the ground it stands on (own realm with its nation in no war, own realm in a war, a foe's, a friend's in a war, a stranger's at peace,
// unowned), supply under 0.05 or not, men lost unfed and out of any fight by that kind; and how long formations stay on a stranger's
// ground (formation-days, spells over 60 and 365 days, the longest, standing or marching), with men. Usage:
//   npx tsx critic/scripts/c94_dry.ts <1938|random> <seed> <years> [nations]
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
const [sc, seedS, yS, nS] = process.argv.slice(2);
const sim = new Sim({ scenario: sc as '1938', seed: Number(seedS), assets: loadAssets1938(SIZE_1938.w), ...(nS ? { nations: Number(nS) } : {}) } as never);
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const KINDS = ['ownPeace', 'ownWar', 'foe', 'friend', 'stranger', 'none'] as const;
const men: Record<string, number> = {}, unf: Record<string, number> = {}, days: Record<string, number> = {};
for (const k of KINDS) { men[k] = 0; unf[k] = 0; days[k] = 0; }
interface L { n: number; men: number; sup: number; eng: boolean; kind: string; spell: number; since: number; moved: number; x: number; y: number }
let last = new Map<number, L>();
const spells: { n: number; h: string; d: number; men: number; still: number; at: string; end: number }[] = [];
const end = Number(yS) * 365 * 24;
const tagN = (n: number): string => { try { return String((sim.world.nations.cols as never as { tag: string[] }).tag?.[n] ?? n); } catch { return String(n); } };
while (sim.tick < end) {
  sim.step(6, quiet);
  const w = sim.world, c = w.formations.cols, W = w.cells.w, lord = w.nations.cols.overlord;
  const realm = (n: number): number => { let r = n; for (let i = 0; lord[r] && i < 8; i++) r = lord[r]!; return r; };
  const inWar = new Set<number>(w.wars.list.flatMap((x) => [...x.sides[0], ...x.sides[1]]));
  const now = new Map<number, L>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!, x = ((c.x[f]! % W) + W) % W, y = c.y[f]!;
    const h = w.cells.controller[Math.floor(y) * W + Math.floor(x)]!;
    const kind = h === 0 ? 'none' : realm(h) === realm(n) ? (inWar.has(n) ? 'ownWar' : 'ownPeace') : w.wars.atWar(n, h) ? 'foe' : w.wars.sameSide(n, h) ? 'friend' : 'stranger';
    const was = last.get(f), sup = c.supply[f]!, eng = c.engaged[f] === 1, m = c.strength[f]!;
    const st = kind === 'stranger';
    const same = was !== undefined && was.n === n;
    const moved = same && was!.kind === kind ? was!.moved + (c.moving[f]! === 1 ? 1 : 0) : 0;
    now.set(f, { n, men: m, sup, eng, kind, spell: st ? (same && was!.kind === 'stranger' ? was!.spell : 0) + 0.25 : 0, since: 0, moved, x, y });
    days[kind]! += 0.25;
    if (sup < 0.05) { unf[kind]! += 0.25; if (same && was!.sup < 0.05 && !eng && !was!.eng && was!.men > m) men[kind]! += was!.men - m; }
  });
  for (const [f, l] of last) if (l.kind === 'stranger' && now.get(f)?.kind !== 'stranger' && l.spell > 60) spells.push({ n: l.n, h: '', d: l.spell, men: l.men, still: 1 - l.moved / (l.spell * 4), at: `${l.x.toFixed(0)},${l.y.toFixed(0)}`, end: sim.tick / 24 });
  last = now;
}
for (const l of last.values()) if (l.kind === 'stranger' && l.spell > 60) spells.push({ n: l.n, h: 'open', d: l.spell, men: l.men, still: 1 - l.moved / (l.spell * 4), at: `${l.x.toFixed(0)},${l.y.toFixed(0)}`, end: sim.tick / 24 });
for (const k of KINDS) console.log(`${k}: formation-days ${(days[k]! / 1000).toFixed(1)}k, unfed ${unf[k]!.toFixed(0)}, men lost unfed and unengaged ${(men[k]! / 1000).toFixed(1)}k`);
spells.sort((a, b) => b.d - a.d);
console.log(`spells on a stranger's ground over 60 d: ${spells.length}, over 365 d: ${spells.filter((s) => s.d > 365).length}; ${spells.slice(0, 12).map((s) => `${tagN(s.n)} ${s.d.toFixed(0)} d (still ${(100 * s.still).toFixed(0)} %, ${(s.men / 1000).toFixed(1)}k men, at ${s.at}, to day ${s.end.toFixed(0)}${s.h ? ', open' : ''})`).join('; ')}`);
console.log(`hash ${sim.hash()}`);
console.log('done:');

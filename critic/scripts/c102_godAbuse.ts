/**
 * Critic run 102 (new; godMode, stability, diplomacyWarDepth): the pancake (ADR-1349) and the Halve (ADR-1356) on a running world, with the hourly
 * rules of `worldInvariants` and the diplomacy rules checked throughout. Every EVERY days one of: a pancake on a capital, at sea, at each edge of
 * the map, past its edges, on a hero, a second one while one is about (must be refused, nothing changed); the Halve once, or three times the same
 * hour; and mid-walk a save loaded into another Sim, both stepped 200 h: the same hash.
 * Usage: npx tsx critic/scripts/c102_godAbuse.ts <seed> [days=365] [every=9] [--heroes]
 */
import { Sim } from '../../src/sim/sim';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { RULE_SETS, worldBreaks } from '../../tests/helpers/worldInvariants';
import { worldBreaks as diploWorld } from '../../tests/helpers/diploInvariants';
import { assets1938 } from '../../tests/helpers/earth';
import { applyCommand } from '../../src/sim/tick';
const flags = process.argv.slice(2).filter((a) => a.startsWith('--')), args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const seed = Number(args[0]), days = Number(args[1] ?? 365), every = Number(args[2] ?? 9), heroes = flags.includes('--heroes');
const { w: W, h: H } = SIZE_1938;
const lines: string[] = []; const count: Record<string, number> = {}; const bump = (k: string): void => void (count[k] = (count[k] ?? 0) + 1);
const sane = (s: Sim, where: string): void => {
  const w = s.world, c = w.formations.cols, ec = w.elements.cols, nc = w.nations.cols; let bad = 0;
  w.formations.forEach((f) => { if (!Number.isFinite(c.strength[f]!) || c.strength[f]! < 0 || !Number.isFinite(c.org[f]!) || !Number.isFinite(c.x[f]!) || !Number.isFinite(c.y[f]!)) bad++; });
  w.elements.forEach((e) => { if (!Number.isFinite(ec.strength[e]!) || ec.strength[e]! < 0) bad++; });
  w.nations.forEach((n) => { if (!Number.isFinite(nc.manpower[n]!) || nc.manpower[n]! < 0 || !Number.isFinite(nc.gold[n]!)) bad++; });
  if (bad) lines.push(`${where}: ${bad} figures out of range`);
  for (const l of diploWorld(w)) lines.push(`${where}: diplo: ${l}`);
};
const PLACES: [string, (s: Sim) => [number, number]][] = [
  ['mid', (s) => { const f = s.world.formations.ids(); const i = f[(s.world.tick * 7) % f.length]!; return [s.world.formations.cols.x[i]!, s.world.formations.cols.y[i]!]; }],
  ['sea', () => [W * 0.42, H * 0.35]], ['east', () => [W - 0.01, H * 0.4]], ['west', () => [0, H * 0.4]], ['north', () => [W / 2, 0]], ['south', () => [W / 2, H]], ['past', () => [W + 50, -20]],
  ['hero', (s) => { for (const id of s.world.heroes.keys()) if (s.world.formations.has(id)) return [s.world.formations.cols.x[id]!, s.world.formations.cols.y[id]!]; return [W / 2, H / 3]; }],
];
let turn = 0;
const men = (s: Sim): number => { let n = 0; s.world.elements.forEach((e) => { n += s.world.elements.cols.strength[e]!; }); return n; };
const act = (day: number) => (s: Sim): void => {
  const w = s.world, where = `seed ${seed} day ${day}`; sane(s, `${where} before`);
  try {
    if (turn % 4 === 3) { const times = turn % 8 === 7 ? 3 : 1; const m0 = men(s); for (let i = 0; i < times; i++) { const r = applyCommand(w, { kind: 'godHalve' }); bump(`halve:${r}`); } const m1 = men(s); bump(`halve${times}:share${(m1 / m0).toFixed(3)}`); }
    else {
      const [k, at] = PLACES[turn % PLACES.length]!; const [x, y] = at(s);
      const r = applyCommand(w, { kind: 'godPancake', x, y }); bump(`pancake:${k}:${r}`);
      if (w.pancake) {
        const h0 = s.hash(); const again = applyCommand(w, { kind: 'godPancake', x: x + 3, y }); bump(`second:${again}`);
        if (s.hash() !== h0) lines.push(`${where}: a refused second pancake changed the world`);
        const bytes = s.save(); const mk = (): Sim => { const b = new Sim({ scenario: '1938', seed, assets: assets1938(W), ...(heroes ? { heroes: true } : {}) } as never); b.load(bytes); return b; };
        const a = mk(), b = mk(); a.step(20); const c = mk(); c.load(a.save()); a.step(180); b.step(200); c.step(180);
        if (a.hash() !== b.hash() || c.hash() !== b.hash()) lines.push(`${where}: pancake ${k}: saved mid-walk, hash ${c.hash()} not ${b.hash()}`); bump('saves');
        if (b.world.pancake) lines.push(`${where}: pancake ${k} still about after 200 h`);
      }
    }
  } catch (e) { lines.push(`${where}: threw ${String((e as Error).stack ?? e).slice(0, 400)}`); }
  turn++; sane(s, `${where} after`);
};
const acts = []; for (let d = every; d < days; d += every) acts.push({ day: d, act: act(d) });
let broken: string[] = []; const t = performance.now();
try { broken = worldBreaks({ seed, days, heroes, rules: [...RULE_SETS], acts }); } catch (e) { lines.push(`the run threw: ${String((e as Error).stack ?? e).slice(0, 600)}`); }
for (const l of [...broken.slice(0, 60), ...lines.slice(0, 60)]) console.log(l);
console.log(JSON.stringify(count)); console.log(`seed ${seed}${heroes ? ' heroes' : ''} to day ${days}: ${broken.length} rules broken, ${lines.length} of this probe's own, ${Math.round((performance.now() - t) / 1000)} s`); console.log('done:');

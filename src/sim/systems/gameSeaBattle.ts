/**
 * A sea battle of the world as data (ADR-1292): what the battle diorama's sea is given to fight. The world keeps
 * a record of each sea battle (`World.seaBattles`); this reads the one a fleet is in: its fleets by side, each
 * ship with what it has taken, the squadrons on its carriers, what each fleet's orders make of its fire. Reads
 * only: nothing of the state changes (tested by the state's hash), and no system calls this.
 */
import type { GameFleet, GameSeaBattle, GameSeaSide } from '../../shared/gameSeaBattle';
import { dateOfTick } from '../../shared/calendar';
import { frameOf, unproject } from '../data/projection';
import { traitMod } from '../traits';
import type { World } from '../world';
import { elementIndex } from './elements';
import type { BattleNames } from './gameBattle';
import { seaKm } from './navalCombat';

/** The sea battle fleet `id` is in, or null: it is in none. Side 0 is its side: the fleets not at war with its nation. */
export function gameSeaBattleOf(world: World, id: number, names: BattleNames): GameSeaBattle | null {
  if (!world.formations.has(id) || !world.isFleet(id)) return null;
  const rec = world.seaBattles.find((r) => r.fleets.includes(id));
  if (!rec) return null;
  const c = world.formations.cols;
  const ec = world.elements.cols;
  const index = elementIndex(world);
  const mine = c.nation[id]!;
  const sideOf = (f: number): 0 | 1 => (world.wars.atWar(mine, c.nation[f]!) ? 1 : 0);
  const bf = world.buffs;
  const unitIndex: Record<string, number> = {};
  const unitOf = (u: number): string => {
    const unit = names.units[u] ?? `#${u}`;
    unitIndex[unit] = u;
    return unit;
  };
  // The squadrons on each fleet's carriers.
  const aboard = new Map<number, number[]>();
  for (const [wing, base] of [...world.wingBase].sort((a, b) => a[0] - b[0])) {
    if (base >= 0 || !world.formations.has(wing)) continue;
    const list = aboard.get(-base);
    if (list) list.push(wing);
    else aboard.set(-base, [wing]);
  }
  const sides: [GameSeaSide, GameSeaSide] = [
    { tag: '', nations: [], fleets: [] },
    { tag: '', nations: [], fleets: [] },
  ];
  const shipsBy: [Map<string, number>, Map<string, number>] = [new Map(), new Map()];
  const fleets = rec.fleets.map((f, k) => ({ f, came: rec.ships[k]! })).sort((a, b) => a.f - b.f);
  for (const { f, came } of fleets) {
    if (!world.formations.has(f)) continue;
    const s = sideOf(f);
    const n = c.nation[f]!;
    const ships = (index.get(f) ?? []).filter((e) => ec.strength[e]! > 0).map((e) => ({ e, unit: unitOf(ec.unit[e]!), ships: ec.strength[e]!, wound: ec.wound[e]! }));
    if (ships.length === 0) continue;
    let km = Infinity;
    for (const { f: o } of fleets) if (world.formations.has(o) && sideOf(o) !== s) km = Math.min(km, seaKm(world, c.x[f]!, c.y[f]!, c.x[o]!, c.y[o]!));
    const fleet: GameFleet = {
      id: f, template: names.templates[c.template[f]!] ?? '', nation: names.tagOf(n), came: Math.max(came, ships.reduce((sum, x) => sum + x.ships, 0)),
      km: Number.isFinite(km) ? Math.round(km * 10) / 10 : Math.round(rec.range * 10) / 10,
      attack: Math.max(0, 1 + bf.sum('attack', 'nation', n) + bf.sum('attack', 'formation', f) + traitMod(world, n, 'navalAttack')),
      defense: Math.max(0.05, 1 + bf.sum('defense', 'nation', n) + bf.sum('defense', 'formation', f)),
      ships,
      wings: (aboard.get(f) ?? []).flatMap((wing) => (index.get(wing) ?? []).filter((e) => ec.strength[e]! > 0).map((e) => ({ id: wing, unit: unitOf(ec.unit[e]!), aircraft: ec.strength[e]! }))),
    };
    sides[s].fleets.push(fleet);
    shipsBy[s].set(fleet.nation, (shipsBy[s].get(fleet.nation) ?? 0) + fleet.ships.reduce((sum, x) => sum + x.ships, 0));
  }
  for (const s of [0, 1] as const) {
    const by = [...shipsBy[s]].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    if (by.length === 0) return null;
    sides[s].tag = by[0]![0];
    sides[s].nations = by.map(([tag]) => tag);
  }
  const { w, h } = world.cells;
  const [lon, lat] = unproject(c.x[id]! / w, c.y[id]! / h, frameOf(w, h));
  const date = dateOfTick(world.startDay, world.tick);
  const two = (n: number): string => (n < 10 ? `0${n}` : `${n}`);
  return {
    v: 1, sea: true, ...(names.world ? { world: names.world } : {}), tick: world.tick, date: `${date.year}-${two(date.month)}-${two(date.day)}`, hour: (((date.hour + Math.round(lon / 15)) % 24) + 24) % 24,
    x: Math.floor(c.x[id]!), y: Math.floor(c.y[id]!), lat: Math.round(lat * 10) / 10, range: Math.round(rec.range * 10) / 10,
    sides, units: unitIndex, seed: (world.tick * 7919 + rec.fleets.reduce((m, f) => Math.min(m, f), id)) % 1_000_000,
  };
}

/** Every sea battle of the world now, the largest first (by the ships of its smaller side): one fleet of each, to ask `gameSeaBattleOf` with. */
export function gameSeaBattles(world: World): { fleet: number; ships: [number, number] }[] {
  const c = world.formations.cols;
  const ec = world.elements.cols;
  const index = elementIndex(world);
  const out: { fleet: number; ships: [number, number] }[] = [];
  for (const rec of world.seaBattles) {
    const live = rec.fleets.filter((f) => world.formations.has(f));
    if (live.length === 0) continue;
    const first = [...live].sort((a, b) => a - b)[0]!;
    const ships: [number, number] = [0, 0];
    for (const f of live) for (const e of index.get(f) ?? []) ships[world.wars.atWar(c.nation[first]!, c.nation[f]!) ? 1 : 0] += ec.strength[e]!;
    out.push({ fleet: first, ships });
  }
  return out.sort((a, b) => Math.min(b.ships[0], b.ships[1]) - Math.min(a.ships[0], a.ships[1]) || a.fleet - b.fleet);
}

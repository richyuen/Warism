/**
 * The fortress towns of a scenario's time (ROADMAP R528, ADR-1418, SPEC §7.8): where they stand, whose they are, and what they are to who is in them and to who
 * passes them. What a siege does is `systems/sieges.ts`'s. A world whose scenario has no list of them (`fortresses.json`) has none (`World.forts` null), and
 * nothing here is asked.
 *
 * A fortress is held by who controls its cell, its town's where it is one. Its works are the cells within WORKS_CELLS of that one which its holder controls. They
 * stand until a siege of it ends in its fall, or its land changes hands otherwise (a peace, an annexation, a rising):
 *  - no pressure turns them (`systems/territory.ts`);
 *  - who stands in them, of its holder's bloc or side, is sheltered (`shelterOf`): in no fight, and not counted as standing by in a battle; and is fed from its stores;
 *  - a march of its holder's enemies goes round them and cuts no corner of theirs (`Passage.works`), and where no way leads round it stops before them; one bound for them
 *    stops before them too;
 *  - who lands on them of its enemies comes ashore beside them.
 * So nobody takes a fortress in passing: an army has to sit down before it. And a people that rose does not give in while a fortress of its own stands (`holdsOut`,
 * `systems/war.ts`): Venice held out for a year after the land about it was lost.
 */
import { isLand } from '../shared/terrain';
import { nearestCellWhere } from './data/ownership';
import type { FortressDef } from './data/schemas';
import { cellOf } from './data/terrain';
import type { ClosedWorks } from './nav/grid';
import { blocOf } from './systems/supply';
import type { World } from './world';

/** Lengths in cells of the map's default size: what the works take in, and how near an army is that stands before them, over land (ROADMAP R536: not across the strait from Gibraltar to Ceuta). */
export const WORKS_CELLS = 0.75;
export const RING_CELLS = 2.5;
/** How far from its place on the map a fortress that is no town finds land. */
const PLACE_CELLS = 2;

/** A fortress in its world. */
export interface Fortress extends FortressDef {
  /** Its number: its place in the file, from 1. */
  id: number;
  cell: number;
  /** The town's row where it is one (`cities`), 0 else. */
  city: number;
  /** The cells within the works' reach, its own first. */
  reach: number[];
}

/** A siege that goes on: state, saved while there is one (`World.sieges`). */
export interface Siege {
  /** The fortress, by its number. */
  fort: number;
  /** Whose it is, and who leads those before it. */
  of: number;
  by: number;
  /** The hour it was invested, and the last there were enough before it. */
  since: number;
  last: number;
  /** The share of its time that is gone: it falls at 1. */
  spent: number;
  /** Whether it has been told of. */
  told: boolean;
}

/** The fortresses of a scenario, bound to its world: not state. */
export class Fortresses {
  private list: Fortress[] = [];
  /** By cell, the fortress it is within the works' reach of: a cell near two is the first's in the file. */
  private near = new Map<number, Fortress>();
  /** By cell, the fortresses that who stands on it stands before. */
  private ring = new Map<number, Fortress[]>();
  /** The cells of `near`, a bit each. */
  private bits = new Uint8Array(0);
  private version = -1;

  /** `towns`: by name, the row a town has in the scenario's list of them (`cities.cols.def`). */
  constructor(
    private readonly defs: readonly FortressDef[],
    private readonly towns: ReadonlyMap<string, number>,
  ) {}

  /** They stand where the towns do: found again when those change (a town that is gone is no fortress any more). */
  private bind(world: World): this {
    return this.version === world.citiesVersion ? this : this.find(world);
  }

  private find(world: World): this {
    this.version = world.citiesVersion;
    const { w, h, terrain } = world.cells;
    const wrap = world.settings.loopingMap;
    const cc = world.cities.cols;
    const byDef = new Map<number, number>();
    world.cities.forEach((ci) => void byDef.set(cc.def[ci]!, ci));
    const land = (c: number): boolean => isLand(terrain[c]!);
    /** The cells within `r` of cell `c`, itself first, on the map. */
    const about = (c: number, r: number): number[] => {
      const [x, y] = [c % w, Math.floor(c / w)];
      const out = [c];
      const k = Math.floor(r);
      for (let dy = -k; dy <= k; dy++) {
        for (let dx = -k; dx <= k; dx++) {
          const nx = wrap ? (((x + dx) % w) + w) % w : x + dx;
          if ((dx === 0 && dy === 0) || y + dy < 0 || y + dy >= h || nx < 0 || nx >= w || dx * dx + dy * dy > r * r) continue;
          out.push((y + dy) * w + nx);
        }
      }
      return out;
    };
    this.list = [];
    this.near = new Map();
    this.ring = new Map();
    this.bits = new Uint8Array(Math.ceil((w * h) / 8));
    const taken = new Set<number>();
    this.defs.forEach((d, i) => {
      const def = this.towns.get(d.name);
      const city = def === undefined ? 0 : (byDef.get(def) ?? 0);
      if (d.lonLat === undefined && city === 0) return;
      const cell = city !== 0 ? cc.cell[city]! : nearestCellWhere(land, ...cellOf(d.lonLat![0], d.lonLat![1], w, h), w, h, world.atSizeSnap(PLACE_CELLS), wrap);
      // Two on one cell of a small map: the first in the file.
      if (cell < 0 || taken.has(cell)) return;
      taken.add(cell);
      this.list.push({ ...d, id: i + 1, cell, city, reach: [] });
    });
    const set = (c: number, f: Fortress): void => {
      this.near.set(c, f);
      this.bits[c >> 3] = this.bits[c >> 3]! | (1 << (c & 7));
    };
    /** The cells of `within` that hang together with `from`, cell beside cell as a march goes, and `from` itself. */
    const joined = (from: readonly number[], within: ReadonlySet<number>): Set<number> => {
      const out = new Set(from);
      for (const c of out) for (const d of [c - 1, c + 1, c - w, c + w]) if (within.has(d)) out.add(d);
      return out;
    };
    // Each its own cell first, then what is near it on the same land: no shore across a strait (ROADMAP R543), but for one that stands in the sea by itself, which is
    // held from the nearest (Gibraltar, Cronstadt).
    for (const f of this.list) set(f.cell, f);
    for (const f of this.list) {
      const near = about(f.cell, world.atSize(WORKS_CELLS)).filter((c) => land(c) && (this.near.get(c) ?? f) === f);
      const own = joined([f.cell], new Set(near));
      f.reach = own.size > 1 ? near.filter((c) => own.has(c)) : near;
      for (const c of f.reach) set(c, f);
      // The land that hangs together with the works within the ring.
      const ring = joined(f.reach, new Set(about(f.cell, world.atSize(RING_CELLS)).filter(land)));
      for (const c of ring) {
        const l = this.ring.get(c);
        if (l) l.push(f);
        else this.ring.set(c, [f]);
      }
    }
    return this;
  }

  of(world: World): readonly Fortress[] {
    return this.bind(world).list;
  }

  /** The name of the fortress of number `id`, on this map or not. */
  nameOf(id: number): string {
    return this.defs[id - 1]?.name ?? '';
  }

  byId(world: World, id: number): Fortress | undefined {
    return this.bind(world).list.find((f) => f.id === id);
  }

  /** The fortress cell `c` is within the works' reach of. (Of every contested cell each hour, and most are near none: the bits tell.) */
  at(world: World, c: number): Fortress | undefined {
    if (this.version !== world.citiesVersion) this.find(world);
    return ((this.bits[c >> 3]! >> (c & 7)) & 1) === 1 ? this.near.get(c) : undefined;
  }

  /** The fortresses that who stands on cell `c` stands before (or in). */
  before(world: World, c: number): readonly Fortress[] {
    return this.bind(world).ring.get(c) ?? NONE;
  }

  /** The works closed to `nation`'s marches now, those of its enemies' fortresses; undefined for none. */
  closedTo(world: World, nation: number): ClosedWorks | undefined {
    const shut = this.of(world).filter((f) => world.wars.atWar(nation, holderOf(world, f)));
    if (shut.length === 0) return undefined;
    return { bits: this.bits, of: (c) => worksAt(world, c)?.id ?? 0, shut: new Set(shut.map((f) => f.id)) };
  }
}

const NONE: readonly Fortress[] = [];

/** Who holds fortress `f`. */
export const holderOf = (world: World, f: Fortress): number => world.cells.controller[f.cell]!;

/** The fortress whose works cell `c` is of: one near it, held by who controls it. */
export function worksAt(world: World, c: number): Fortress | undefined {
  const f = world.forts?.at(world, c);
  return f && holderOf(world, f) === world.cells.controller[c] ? f : undefined;
}

/** The works of fortress `f`. */
export const worksOf = (world: World, f: Fortress): number[] => f.reach.filter((c) => world.cells.controller[c] === holderOf(world, f));

/** Whether `n` is of the holder's own in a fortress of `holder`'s: of its bloc, or beside it in a war. */
export const ofHolder = (world: World, n: number, holder: number): boolean => n === holder || blocOf(world, n) === blocOf(world, holder) || world.wars.sameSide(n, holder);

/** The fortress land formation `id` is sheltered in. */
export function shelterOf(world: World, id: number): Fortress | undefined {
  const f = world.formations.cols;
  const { w } = world.cells;
  const at = worksAt(world, Math.floor(f.y[id]!) * w + (((Math.floor(f.x[id]!) % w) + w) % w));
  return at && ofHolder(world, f.nation[id]!, holderOf(world, at)) ? at : undefined;
}

/** Whether nation `n` holds a fortress in land of its own. */
export const holdsOut = (world: World, n: number, counts: (cell: number) => boolean = () => true): boolean =>
  (world.forts?.of(world) ?? []).some((f) => holderOf(world, f) === n && world.cells.owner[f.cell] === n && counts(f.cell));

/** Whether cell `c` is of the works of a fortress that an enemy of `nation` holds. */
export function shutTo(world: World, nation: number, c: number): boolean {
  const f = worksAt(world, c);
  return f !== undefined && world.wars.atWar(nation, holderOf(world, f));
}

/**
 * The provinces of another time out of the map's modern ones (ROADMAP R519, ADR-1409): `data/scenarios/<id>/provinces.json`.
 *
 * A province is the land of its `parts`: every cell of the modern provinces or countries `from`, or those of them inside
 * the hand-drawn `ring`. They are drawn in order, a later one over an earlier one, always out of the modern map (`from`
 * never means a province drawn before). An `id` of the map's own adds to that province; any other is a new province, with
 * an id above the map's and a row of its own in the table (`redrawnMeta`), and holds at least one land cell at every map
 * size: the nearest to `at` that is no other's last one. Pure and deterministic, as the rest of the map's build.
 */
import type { Admin1Meta } from '../../shared/admin1';
import { Terrain } from '../../shared/terrain';
import { forEachCellInRing, nearestCellWhere } from './ownership';
import { GLOBE, goesRound, project, type Frame } from './projection';

type LonLat = readonly [number, number];

export interface ProvinceRedraw {
  provinces: readonly { id: string; name?: string; at?: LonLat; parts: readonly { from: readonly string[]; ring?: readonly LonLat[] }[] }[];
  /** What the map's own provinces were called, by their code. */
  names: Readonly<Record<string, string>>;
}

/** How far, in cells, a new province with no land of its own looks for a cell to be. */
const PLACE_REACH = 8;

/** The map's table of provinces with the names of the time, then the new provinces, by their ids; `frame`: what the map shows. */
export function redrawnMeta(meta: readonly Admin1Meta[], redraw: ProvinceRedraw, frame: Frame = GLOBE): Admin1Meta[] {
  const own = new Set(meta.map((m) => m.adm1));
  const given = new Map(Object.entries(redraw.names));
  for (const p of redraw.provinces) if (own.has(p.id) && p.name !== undefined) given.set(p.id, p.name);
  const out = meta.map((m) => ({ ...m, name: given.get(m.adm1) ?? m.name }));
  for (const p of redraw.provinces) {
    if (own.has(p.id)) continue;
    // Its country is that of the first province it is made of: what is told of a province by its country's code holds.
    const from = p.parts[0]!.from[0]!;
    const of = meta.find((m) => m.adm1 === from || m.adm0 === from);
    if (!of || p.at === undefined || p.name === undefined) throw new Error(`province ${p.id}: no name, no place or nothing of the map's to be drawn from`);
    const [u, v] = project(p.at[0], p.at[1], frame);
    out.push({ ...of, id: out.length + 1, adm1: p.id, name: p.name, type: '', u, v });
  }
  return out;
}

/** The cells of each of the provinces `wanted` (of ids 1 to `max`), listed in one pass over the map: a pass for each took seconds at L. */
function cellsByProvince(ids: Uint16Array, max: number, wanted: ReadonlySet<number>): Map<number, Uint32Array> {
  const count = new Uint32Array(max + 1);
  for (let c = 0; c < ids.length; c++) count[ids[c]!]!++;
  const out = new Map([...wanted].map((p) => [p, new Uint32Array(count[p]!)]));
  const lists = Array.from(count, (_, p) => out.get(p));
  count.fill(0);
  for (let c = 0; c < ids.length; c++) {
    const list = lists[ids[c]!];
    if (list) list[count[ids[c]!]!++] = c;
  }
  return out;
}

/** Draws the provinces of `redraw` into the raster `ids`; `table` is `redrawnMeta`'s, `own` how many of its rows are the map's. */
export function redrawProvinces(ids: Uint16Array, terrain: Uint8Array, table: readonly Admin1Meta[], own: number, redraw: ProvinceRedraw, w: number, h: number): void {
  const idOf = new Map(table.map((m) => [m.adm1, m.id]));
  const byCountry = new Map<string, number[]>();
  for (const m of table) if (m.id <= own) byCountry.set(m.adm0, [...(byCountry.get(m.adm0) ?? []), m.id]);
  const parts = redraw.provinces.flatMap((p) =>
    p.parts.map((part) => {
      const from = part.from.flatMap((c) => byCountry.get(c) ?? [idOf.get(c) ?? 0]);
      if (from.some((f) => f === 0 || f > own)) throw new Error(`province ${p.id}: ${part.from.join(', ')} is not all of the map`);
      return { id: idOf.get(p.id)!, from, ring: part.ring };
    }),
  );
  const modern = ids.slice();
  const cellsOf = cellsByProvince(modern, own, new Set(parts.flatMap((p) => (p.ring ? [] : p.from))));
  const to = new Uint8Array(own + 1);
  for (const { id, from, ring } of parts) {
    if (!ring) {
      for (const f of from) for (const c of cellsOf.get(f)!) ids[c] = id;
      continue;
    }
    to.fill(0);
    for (const f of from) to[f] = 1;
    forEachCellInRing(ring, w, h, (c) => void (to[modern[c]!] === 1 && (ids[c] = id)));
  }
  const land = new Uint32Array(table.length + 1);
  for (let c = 0; c < ids.length; c++) if (terrain[c]! >= Terrain.Plains) land[ids[c]!]!++;
  for (let id = own + 1; id <= table.length; id++) {
    if (land[id]! > 0) continue;
    const m = table[id - 1]!;
    const c = nearestCellWhere((k) => terrain[k]! >= Terrain.Plains && land[ids[k]!]! > 1, m.u * w, m.v * h, w, h, PLACE_REACH, goesRound(w, h));
    if (c < 0) throw new Error(`province ${m.adm1}: no land by its place`);
    land[ids[c]!]!--;
    ids[c] = id;
    land[id] = 1;
  }
}

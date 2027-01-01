/**
 * The diorama's forces (ADR-1276): the formations the game would hand a battle, as it holds them, and the balls
 * that stand for them. Pure: no page, no battle.
 *
 * In the game (`src/sim/world.ts`: `FORMATION_SCHEMA`, `ELEMENT_SCHEMA`) a formation is of a template, has an org
 * and a supply (0 to 1), and elements of a unit with their live men, guns or vehicles. A division is some 28
 * elements and a battle may be of several a side, so a ball stands for `scale` elements: the same for both
 * sides, the least whole number that keeps the larger side within `MAX_BALLS` (those still on the march counted:
 * a ball means the same all battle). A ball is whole: what a formation
 * has is rounded to balls by the largest remainders over its side, a unit with no ball yet first.
 */
import templatesJson from '../../../data/templates/land.json' with { type: 'json' };
import powderTemplatesJson from '../../../data/templates/land1848.json' with { type: 'json' };
import airTemplatesJson from '../../../data/templates/air.json' with { type: 'json' };
import { airRule, HERO_UNITS, POWDER_UNITS, UNITS, unitRule } from './rules';

export interface FormationSpec {
  /** The game's id for it: the result is by this. */
  id: number;
  /** Its template's id in the game's data, for its name. */
  template: string;
  /** 0 to 1, as the game holds them. */
  org: number;
  supply: number;
  /** By unit of `data/units/land.json`: its live men, guns or vehicles, over all its elements of that unit; a hero's `wound` (ADR-1341). */
  elements: readonly { unit: string; strength: number; wound?: number }[];
  /**
   * On the march to the battle (ADR-1278): the hours from its start until it comes onto the field, at its side's
   * edge. None, or 0: it is on the field as the battle opens.
   */
  arrives?: number;
}
export type Forces = readonly FormationSpec[];

/** The most balls a side fields: the frame's budget, and what forms up on a beach or in a city's streets. */
export const MAX_BALLS = 40;

interface Template {
  id: string;
  elements: readonly { type: string; count: number }[];
}
/** 1938's, and those of 1805 and 1848 (ROADMAP R560): other names, every one. */
const TEMPLATES = [...(templatesJson as unknown as { templates: Template[] }).templates, ...(powderTemplatesJson as unknown as { templates: Template[] }).templates];
export const TEMPLATE_IDS: readonly string[] = TEMPLATES.map((t) => t.id);

/** A formation of one of the game's land templates, at a share of its full strength. */
export function formationOf(template: string, id: number, org = 1, supply = 1, strength = 1, arrives = 0): FormationSpec {
  // A unit by itself is a formation of one element of it (the game has no template with anti-aircraft guns yet); a hero too, as in the game.
  const t = TEMPLATES.find((x) => x.id === template) ?? ((UNITS as readonly string[]).includes(template) || HERO_UNITS.includes(template) || POWDER_UNITS.includes(template) ? { id: template, elements: [{ type: template, count: 1 }] } : undefined);
  if (!t) throw new Error(`no land template ${template}`);
  const share = Math.min(1, Math.max(0, strength));
  return {
    id, template, org: Math.min(1, Math.max(0, org)), supply: Math.min(1, Math.max(0, supply)),
    elements: t.elements.map((e) => ({ unit: e.type, strength: Math.round(e.count * unitRule(e.type).size * share) })),
    ...(arrives > 0 ? { arrives } : {}),
  };
}

/**
 * Forces from a line of text, as the page's address and the tools give them: formations joined by `+`, each a
 * template, `*n` of them, `@org/supply`, `%strength` (shares of 1), `>hours` until it arrives.
 * `infantry_div*2+panzer_div@0.8/0.9%0.75+infantry_div>24`.
 * Ids run from `firstId`.
 */
export function parseForces(text: string, firstId = 1): Forces {
  const out: FormationSpec[] = [];
  for (const part of text.split('+')) {
    const m = /^([a-z0-9_]+)(?:\*(\d+))?(?:@([\d.]+)(?:\/([\d.]+))?)?(?:%([\d.]+))?(?:>(\d+))?$/.exec(part.trim());
    if (!m) throw new Error(`not a formation: ${part}`);
    const n = Math.min(20, Math.max(1, Number(m[2] ?? 1)));
    for (let k = 0; k < n; k++) out.push(formationOf(m[1]!, firstId + out.length, Number(m[3] ?? 1), Number(m[4] ?? 1), Number(m[5] ?? 1), Number(m[6] ?? 0)));
  }
  return out;
}

/** A ball of a force: its unit, and the formation it is of. */
export interface Fielded {
  unit: string;
  formation: number;
  org: number;
  /** The hour it comes onto the field: 0, it opens the battle. */
  arrives: number;
  /** A hero's: what it had taken as the battle was handed over, 0 to 1. */
  wound?: number;
}
export interface Field2 {
  /** The elements a ball stands for. */
  scale: number;
  balls: readonly [readonly Fielded[], readonly Fielded[]];
  /** Each side's supply: its formations', weighed by their men. */
  supply: readonly [number, number];
}

const elementsOf = (f: FormationSpec, k: number): number => f.elements[k]!.strength / unitRule(f.elements[k]!.unit).size;
const menOf = (f: Pick<FormationSpec, 'elements'>): number => f.elements.reduce((sum, e) => sum + e.strength * unitRule(e.unit).menPerUnit, 0);

/** The balls two forces are fought with. */
export function fieldForces(forces: readonly [Forces, Forces], cap = MAX_BALLS): Field2 {
  const totals = forces.map((side) => side.reduce((sum, f) => sum + f.elements.reduce((s, _, k) => s + elementsOf(f, k), 0), 0));
  const scale = Math.max(1, Math.ceil(Math.max(totals[0]!, totals[1]!) / cap));
  const balls = forces.map((side, s) => {
    const rows = side.flatMap((f) => f.elements.map((e, k) => ({ f, unit: e.unit, wound: e.wound, exact: elementsOf(f, k) / scale, n: 0 })));
    for (const r of rows) r.n = Math.floor(r.exact);
    // A force with anything in it has a ball; what the rounding owes goes to the largest remainders, a unit with no ball first.
    const target = totals[s]! > 0 ? Math.max(1, Math.round(totals[s]! / scale)) : 0;
    const owed = rows.filter((r) => r.exact > r.n).sort((a, b) => b.exact - b.n - (a.exact - a.n) || a.n - b.n);
    let have = rows.reduce((sum, r) => sum + r.n, 0);
    for (const r of owed) {
      if (have >= target) break;
      r.n++;
      have++;
    }
    return rows.flatMap((r) => Array.from({ length: r.n }, (): Fielded => ({ unit: r.unit, formation: r.f.id, org: r.f.org, arrives: r.f.arrives ?? 0, ...(typeof r.wound === 'number' && r.wound > 0 ? { wound: Math.min(0.999, r.wound) } : {}) })));
  });
  const supply = forces.map((side) => {
    const men = side.reduce((sum, f) => sum + menOf(f), 0);
    return men > 0 ? side.reduce((sum, f) => sum + f.supply * menOf(f), 0) / men : 1;
  });
  return { scale, balls: [balls[0]!, balls[1]!], supply: [supply[0]!, supply[1]!] };
}

/** What a formation came out of the battle with, for the game to apply. */
export interface FormationResult {
  id: number;
  side: 0 | 1;
  /** What it has left, by unit as it was given; a hero left alive, with what it has taken in all. */
  elements: readonly { unit: string; strength: number; wound?: number }[];
  /** Its men at the start and lost. */
  men: number;
  lost: number;
  org: number;
  /** It is of the beaten side: it falls back. */
  retreats: boolean;
  /** It came onto the field. One still on the march when the battle ended lost nothing, and has its org as it was. */
  arrived: boolean;
}

/**
 * A formation's result from what became of its balls: `share(unit)` is the share of that unit's strength its
 * balls lost (null: it had no ball of that unit, and loses as the formation's balls did over all).
 */
export function formationResult(
  f: FormationSpec, side: 0 | 1, share: (unit: string) => number | null, all: number, sideOrg: number, retreats: boolean, arrived = true,
  /** What a hero of that unit left alive has taken in all (ADR-1341); none for any other unit. */
  woundOf: (unit: string) => number | undefined = () => undefined,
): FormationResult {
  if (!arrived) return { id: f.id, side, elements: f.elements.map((e) => ({ ...e })), men: Math.round(menOf(f)), lost: 0, org: f.org, retreats, arrived };
  const elements = f.elements.map((e) => {
    const gone = Math.round(e.strength * Math.min(1, Math.max(0, share(e.unit) ?? all)));
    const wound = e.strength - gone > 0 ? woundOf(e.unit) : undefined;
    return { unit: e.unit, strength: e.strength - gone, ...(wound !== undefined ? { wound } : {}) };
  });
  // The men lost are the men before less the men after, each rounded as the game counts a formation's
  // (`recomputeStrength`): the losses rounded by themselves were a man off it (ROADMAP R400), a unit's men not being whole.
  const men = Math.round(menOf(f));
  return { id: f.id, side, elements, men, lost: men - Math.round(menOf({ elements })), org: f.org * sideOrg, retreats, arrived };
}

/** A wing the game would send over the battle: a formation of an air template; here one unit's aircraft of it. */
export interface WingSpec {
  /** The game's id for it: the result is by this. */
  id: number;
  template: string;
  /** A unit of `data/units/air.json`, and its live aircraft. */
  unit: string;
  aircraft: number;
  /** It flies cover whatever its kind and does not bomb (in the game, a wing on patrol). A fighter always does. */
  cover?: boolean;
}
export type Wings = readonly WingSpec[];

const AIR_TEMPLATES = (airTemplatesJson as unknown as { templates: Template[] }).templates;

/** Wings from a line of text, as forces are: the game's air templates joined by `+`, `*n` of one, `%strength`. */
export function parseWings(text: string, firstId = 1): Wings {
  const out: WingSpec[] = [];
  for (const part of text.split('+')) {
    const m = /^([a-z0-9_]+)(?:\*(\d+))?(?:%([\d.]+))?$/.exec(part.trim());
    const t = m && AIR_TEMPLATES.find((x) => x.id === m[1]);
    if (!m || !t) throw new Error(`not a wing: ${part}`);
    const n = Math.min(20, Math.max(1, Number(m[2] ?? 1)));
    const share = Math.min(1, Math.max(0, Number(m[3] ?? 1)));
    for (let k = 0; k < n; k++) for (const e of t.elements) out.push({ id: firstId + out.length, template: t.id, unit: e.type, aircraft: Math.round(e.count * airRule(e.type).size * share) });
  }
  return out;
}

/** What a wing came back with. */
export interface WingResult {
  id: number;
  /** Its unit: a wing of two kinds of aircraft is two here. */
  unit: string;
  side: 0 | 1;
  aircraft: number;
  lost: number;
  /** It lost the share of its aircraft at which a wing turns home, and flew no more over this battle. */
  brokeOff: boolean;
  /** The times it came over. */
  strikes: number;
}

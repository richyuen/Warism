/** The words of the diorama's sea (ADR-1293): the page's own, in English alone, as `strings.ts`. */
import { dayOf, unitName } from './strings';
import type { ShipClass } from './seaRules';

const n = (v: number): string => v.toLocaleString('en-US');
const SAIL_CLASSES: Readonly<Record<ShipClass, string>> = { bb: 'Ships of the line', ca: 'Frigates', cl: 'Steam frigates', dd: 'Corvettes', tp: 'Troopships', cv: '', ss: '' };
const ships = (v: number): string => (v === 1 ? '1 ship' : `${n(v)} ships`);
/** How many of a kind, in words: "4 of 5 corvettes", "2 ships of the line"; a hero ship by her name alone. */
const some = (count: string, unit: string, of: number): string => {
  const name = unitName(unit);
  if (unit.startsWith('hero_')) return name;
  const one = name.toLowerCase();
  return `${count} ${of === 1 ? one : one.includes(' of ') ? one.replace(' of ', 's of ') : `${one}s`}`;
};
/** "a frigate", "an ironclad". */
const aShip = (unit: string): string => `${/^[aeiou]/i.test(unit) ? 'an' : 'a'} ${unit.toLowerCase()}`;

export const SEA_TEXT = {
  page: 'Warism: battle at sea',
  battleOff: (place: string, waters?: string): string => (waters ? `Battle off ${place}, ${waters}` : `Battle off ${place}`),
  /** A battle the world names by its sea alone (R387). */
  battleIn: (waters: string): string => `Sea battle: ${waters}`,
  battleAtSea: 'Battle at sea',
  /** The day (`date`: year, month and day in figures) and how long it has been fought (R489: the land's card says "15 Nov 1938"). */
  clock: (date: string, minutes: number, sail = false): string => `${dayOf(Date.parse(date))} · ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min${sail ? ' · wind from the north' : ''}`,
  classes: { bb: 'Battleships', cv: 'Carriers', ca: 'Heavy cruisers', cl: 'Light cruisers', dd: 'Destroyers', ss: 'Submarines', tp: 'Transports' } as Readonly<Record<ShipClass, string>>,
  /** Those of 1805 and 1848 (ROADMAP R560), by the `units` there are of it: an ironclad fights in the line and is no ship of the line. */
  sailClass: (cls: ShipClass, units: readonly string[]): string => {
    const iron = units.filter((u) => u === 'ironclad').length;
    return cls !== 'bb' || iron === 0 ? SAIL_CLASSES[cls] : iron === units.length ? 'Ironclads' : 'Ironclads and the line';
  },
  all: 'All',
  allTitle: 'Pick all your ships',
  stop: 'Stop',
  stopTitle: 'The picked ships stop',
  breakOff: 'Break off',
  breakOffSure: 'Break off the battle?',
  yes: 'Yes',
  no: 'No',
  sound: 'Sound',
  auto: 'Auto-battle',
  autoTitle: 'The AI orders each ship until you do',
  again: 'New battle',
  menu: 'Land battle',
  title: 'Main menu',
  hint: 'Pick ships (click, or drag a box) and right-click: the sea to sail there, an enemy ship to go at it · WASD or right-drag to slide · Q E to turn · wheel to zoom',
  /** After the others where the ships are under sail. */
  hintSail: 'Guns fire to the sides only: near an enemy a ship turns a side to it by itself · shots along a ship\'s length hurt most · against the wind a sailing ship makes a third of its speed',
  hintAuto: 'Auto-battle: the AI orders each ship until you do. Pick ships and right-click to take them over',
  hintTouch: 'Tap a ship or a class to pick, then tap the sea to sail there or an enemy ship to go at it · Select: pick several · drag to slide · two fingers to zoom and turn',
  hintPickingTouch: 'Drag a box round ships to pick them, tap one to add it or take it out · two fingers move the view · Select again when done',
  god: 'God Mode',
  godTitle: 'Set down ships for either side',
  hintGod: (unit: string, nation: string): string => `God Mode: click the sea to set down ${aShip(unit)} for ${nation} · Esc to stop`,
  hintGodTouch: (unit: string, nation: string): string => `God Mode: tap the sea to set down ${aShip(unit)} for ${nation} · ✕ to stop`,
  godOff: '✕',
  godOffTitle: 'God Mode off',
  hintGodIdle: 'God Mode: choose a side and a kind of ship to set down',
  select: 'Select',
  selectTitle: 'Pick several: drag a box, or tap them one by one',
  hintAutoTouch: 'Auto-battle: the AI orders each ship until you do. Pick ships and tap the sea or an enemy to take them over',
  help: '?',
  helpTitle: 'How to give orders',
  fold: '☰',
  foldTitle: 'Orders and controls',
  afloat: (left: number, of: number): string => `${n(left)} of ${ships(of)} afloat`,
  picked: (count: number, of: ReadonlyMap<string, number>): string =>
    count === 0 ? 'No ship picked' : `${ships(count)} picked: ${[...of].map(([unit, v]) => some(n(v), unit, v)).join(', ')}`,
  sunk: 'Sunk!',
  breaks: 'Breaks off',
  away: 'Got away',
  won: 'Victory',
  lost: 'Defeat',
  lostOf: (name: string, lost: number, of: number): string => `${name} lost ${n(lost)} of ${ships(of)}`,
  lostBy: (rows: readonly { unit: string; lost: number; of: number }[]): string => rows.filter((r) => r.lost > 0).map((r) => some(`${n(r.lost)} of ${n(r.of)}`, r.unit, r.of)).join(', '),
  took: (minutes: number): string => `Fought for ${Math.floor(minutes / 60)} h ${minutes % 60} min of the battle's clock`,
  toGame: 'Back to the game',
  toGameTitle: 'The result goes to the game: the ships sunk are sunk there, and the beaten fleets break off',
  ofGame: 'A battle of the game: its result goes back when you take it',
  skipped: (what: string): string => `Not in this battle (no model for it): ${what}`,
  failed: 'The sea could not be set out.',
} as const;

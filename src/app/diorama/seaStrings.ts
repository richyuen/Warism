/** The words of the diorama's sea (ADR-1293): the page's own, in English alone, as `strings.ts`. */
import { unitName } from './strings';
import type { ShipClass } from './seaRules';

const n = (v: number): string => v.toLocaleString('en-US');
const ships = (v: number): string => (v === 1 ? '1 ship' : `${n(v)} ships`);

export const SEA_TEXT = {
  page: 'Warism: battle at sea',
  battleOff: (place: string, waters?: string): string => (waters ? `Battle off ${place}, ${waters}` : `Battle off ${place}`),
  /** A battle the world names by its sea alone (R387). */
  battleIn: (waters: string): string => `Sea battle: ${waters}`,
  battleAtSea: 'Battle at sea',
  clock: (date: string, minutes: number): string => `${date} · ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`,
  classes: { bb: 'Battleships', cv: 'Carriers', ca: 'Heavy cruisers', cl: 'Light cruisers', dd: 'Destroyers', ss: 'Submarines', tp: 'Transports' } as Readonly<Record<ShipClass, string>>,
  all: 'All',
  stop: 'Stop',
  breakOff: 'Break off',
  breakOffSure: 'Break off the battle?',
  yes: 'Yes',
  no: 'No',
  sound: 'Sound',
  auto: 'Auto-battle',
  autoTitle: 'The AI orders each ship until you do',
  again: 'New battle',
  menu: 'Land battle',
  hint: 'Pick ships (click, or drag a box) and right-click: the sea to sail there, an enemy ship to go at it · WASD or right-drag to slide · Q E to turn · wheel to zoom',
  hintAuto: 'Auto-battle: the AI orders each ship until you do. Pick ships and right-click to take them over',
  hintTouch: 'Tap a ship or a class to pick, then tap the sea to sail there or an enemy ship to go at it · Select: pick several · drag to slide · two fingers to zoom and turn',
  hintPickingTouch: 'Drag a box round ships to pick them, tap one to add it or take it out · two fingers move the view · Select again when done',
  select: 'Select',
  selectTitle: 'Pick several: drag a box, or tap them one by one',
  hintAutoTouch: 'Auto-battle: the AI orders each ship until you do. Pick ships and tap the sea or an enemy to take them over',
  help: '?',
  helpTitle: 'How to give orders',
  fold: '☰',
  foldTitle: 'Orders and controls',
  afloat: (left: number, of: number): string => `${n(left)} of ${ships(of)} afloat`,
  picked: (count: number, what: string): string => (count === 0 ? 'No ship picked' : `${ships(count)} picked: ${what}`),
  sunk: 'Sunk!',
  breaks: 'Breaks off',
  away: 'Got away',
  won: 'Victory',
  lost: 'Defeat',
  lostOf: (name: string, lost: number, of: number): string => `${name} lost ${n(lost)} of ${ships(of)}`,
  lostBy: (rows: readonly { unit: string; lost: number; of: number }[]): string => rows.filter((r) => r.lost > 0).map((r) => `${n(r.lost)} of ${n(r.of)} ${unitName(r.unit)}`).join(', '),
  took: (minutes: number): string => `Fought for ${Math.floor(minutes / 60)} h ${minutes % 60} min of the battle's clock`,
  toGame: 'Back to the game',
  toGameTitle: 'The result goes to the game: the ships sunk are sunk there, and the beaten fleets break off',
  ofGame: 'A battle of the game: its result goes back when you take it',
  skipped: (what: string): string => `Not in this battle (no model for it): ${what}`,
  failed: 'The sea could not be set out.',
} as const;

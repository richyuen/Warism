/**
 * The diorama's words (ADR-1265, ADR-1266). The names of nations, units and ground are the game's (`src/ui/i18n/en.json`);
 * what is the page's own stands here in English alone: a prototype's page, with no table of its own to translate.
 */
import en from '../../ui/i18n/en.json' with { type: 'json' };

const GAME = en as Readonly<Record<string, string>>;

/** The game's text for `key`, or the key where it has none. */
export const gameText = (key: string): string => GAME[key] ?? key;
export const nationName = (tag: string): string => GAME[`nation.${tag}`] ?? tag;

export const TEXT = {
  page: 'Warism: battle diorama',
  loading: 'Setting out the field…',
  failed: 'The diorama could not be set out.',
  battleOf: (town: string): string => `Battle of ${town}`,
  clock: (day: number, hour: number): string => `Day ${day} · ${String(hour).padStart(2, '0')}:00`,
  org: 'Organisation',
  you: 'You',
  enemy: 'Enemy',
  versus: 'vs',
  pause: 'Pause',
  resume: 'Resume',
  speed: (x: number): string => `${x}×`,
  auto: 'Auto-battle',
  autoTitle: 'Let the AI give your orders too',
  rematch: 'Rematch',
  newBattle: 'New battle',
  all: 'All',
  hold: 'Hold',
  none: 'No ball selected',
  selected: (n: number): string => (n === 1 ? '1 ball selected' : `${n} balls selected`),
  hintIdle: 'Click one of your balls (or press 1, 2, 3, A) to select · drag to look round · wheel to zoom · right-drag or arrows to slide',
  hintOrders: 'Click the ground to march there · click an enemy to attack it · H to hold · Esc to let go',
  hintOver: 'The battle is over: Rematch for the same ground, New battle for another',
  victory: 'Victory!',
  defeat: 'Defeat',
  autoOver: (name: string): string => `${name} holds the field`,
  retreat: (name: string, hours: number): string => `${name} broke and fell back after ${hours} hours.`,
  destroyed: (name: string, hours: number): string => `${name} had no ball left standing after ${hours} hours.`,
  tally: (mine: number, theirs: number): string => `Knocked out: ${theirs} of theirs, ${mine} of yours.`,
  tallyAuto: (west: number, east: number): string => `Knocked out: ${west} in the west, ${east} in the east.`,
  knockedOut: 'K.O.!',
  ping: 'ping!',
  broke: 'Retreat!',
  ball: (nation: string, unit: string, left: number, of: number, ground: string): string => `${nation} · ${unit} · ${left} of ${of} · on ${ground.toLowerCase()}`,
  ground: (name: string, cover: number): string => `${name} · cover ×${cover.toFixed(2)}`,
} as const;

/**
 * The diorama's words (ADR-1265, ADR-1266). The names of nations, units and ground are the game's (`src/ui/i18n/en.json`);
 * what is the page's own stands here in English alone: a prototype's page, with no table of its own to translate.
 */
import en from '../../ui/i18n/en.json' with { type: 'json' };

const GAME = en as Readonly<Record<string, string>>;

/** The game's text for `key`, or the key where it has none. */
export const gameText = (key: string): string => GAME[key] ?? key;
/** A unit's name: the game's (ADR-1271: its anti-tank guns are no longer the diorama's "grenadiers"; the ball in the beret with the launcher is their crew). */
export const unitName = (id: string): string => gameText(`unit.${id}`);
/** The names a battle of the game brought: a nation's as the game has it now (renamed, or founded there). */
const NAMED = new Map<string, string>();
/** `name` is a key of the game's text, or `=` and a name given in the game. `short`: a state of 1805 or 1848 is called as a list of that game has it (ROADMAP R558): "Austria", "Papal States". */
export function nameNation(tag: string, name: string, short = false): void {
  if (name.startsWith('=')) NAMED.set(tag, name.slice(1));
  else if (short && GAME[`${name}.short`] !== undefined) NAMED.set(tag, GAME[`${name}.short`]!.replace(/^the /, ''));
  else if (GAME[name] !== undefined) NAMED.set(tag, GAME[name]);
}
/** A nation of another time by its short name, as its world's news calls it (ROADMAP R558): Austria, not the Austrian Empire. */
export const nameShort = (tag: string): void => nameNation(tag, `nation.${tag}`, true);
export const nationName = (tag: string): string => NAMED.get(tag) ?? GAME[`nation.${tag}`] ?? tag;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number): string => String(n).padStart(2, '0');
/** The day of `ms` (since 1970, as a date is kept), as both battles' cards write it. */
export const dayOf = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
/** A length of the clock's time, in words. */
const span = (seconds: number): string => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${two(seconds % 60)} s`);

export const TEXT = {
  page: 'Warism: battle diorama',
  loading: 'Setting out the field…',
  failed: 'The diorama could not be set out.',
  battleOf: (town: string): string => `Battle of ${town}`,
  leftToGame: (own: string, ownLost: number, ownBefore: number, enemy: string, enemyLost: number, enemyBefore: number, days: number, over: boolean): string =>
    `Left to the game: ${own} would lose ${ownLost.toLocaleString('en-US')} of ${ownBefore.toLocaleString('en-US')}, ${enemy} ${enemyLost.toLocaleString('en-US')} of ${enemyBefore.toLocaleString('en-US')}, ${over ? `over ${days === 1 ? '1 day' : `${days} days`}` : `in ${days === 1 ? '1 day' : `${days} days`} and still fighting`}`,
  /** The day and the time of day, to the second. */
  clock: (ms: number): string => {
    const d = new Date(ms);
    return `${dayOf(ms)} · ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
  },
  weathers: { clear: 'Clear', fog: 'Fog', rain: 'Rain', heat: 'Heat', snow: 'Snow' } as Readonly<Record<string, string>>,
  weatherTitles: {
    clear: 'Clear: nothing is in anyone\'s way.',
    fog: 'Fog: no one sees farther than 3. Guns fire to their full range only at what one of their side sees; rifles lose nothing.',
    rain: 'Rain: mud. Guns march at 60%, tanks at 70%, men on foot at 90%; shells tell 15% less.',
    // Of the time of powder: all on foot or on horse, and wet cartridges.
    fogPowder: 'Fog: no one sees farther than 3. Field guns fire to their full range only at what one of their side sees; muskets lose nothing.',
    heatPowder: 'Heat: every march is at 80%, and foot and horse fight a tenth worse. Field guns fire as ever.',
    snowPowder: 'Snow: every march is at 75%, and no one sees farther than 4.5: field guns fire past that only at what one of their side sees.',
    rainPowder: 'Rain: mud. Every march is a tenth slower, one musket in three misses fire, and round shot tells 15% less.',
    heat: 'Heat: men on foot march at 80% and fire 10% less. Tanks and guns are as ever.',
    snow: 'Snow: every march is slower (guns 60%, men on foot 75%, tanks 85%), and no one sees farther than 4.5: guns fire past that only at what one of their side sees.',
  } as Readonly<Record<string, string>>,
  /** The kinds of ball of a battle of 1805 or 1848, as their buttons call them: each stands for more than one unit of the game's. */
  powderKinds: { foot: 'Foot', horse: 'Horse', fieldGun: 'Field guns' } as Readonly<Record<string, string>>,
  night: 'Night',
  nightTitle: 'Night: no one sees farther than 4. Guns fire past that only at what one of their side sees.',
  org: 'Organisation',
  you: 'You',
  enemy: 'Enemy',
  versus: 'vs',
  pause: 'Pause',
  resume: 'Resume',
  speed: (x: number): string => `${x}×`,
  auto: 'Auto-battle',
  autoTitle: 'The AI orders each of your balls until you order it yourself. Unticked, it orders none; ticked again, it takes them all back',
  rematch: 'Rematch',
  newBattle: 'New battle',
  all: 'All',
  allTitle: 'Pick all your balls',
  hold: 'Hold',
  holdTitle: 'The picked balls stand where they are',
  release: 'Auto',
  releaseTitle: 'Hand the picked balls back to the AI',
  stillAutoTitle: 'The AI takes all your balls and fights on',
  yours: (k: number, n: number): string => (k === n ? 'your orders' : `${k} on your orders`),
  none: 'No ball selected',
  selected: (n: number): string => (n === 1 ? '1 ball selected' : `${n} balls selected`),
  /** What the picked are about: by order, how many. */
  doing: { attack: 'attacking', engage: 'move-attack', march: 'marching', fire: 'firing', stand: 'standing' } as Readonly<Record<string, string>>,
  orders: (n: number, by: readonly (readonly [string, number])[]): string => `${n === 1 ? '1 ball' : `${n} balls`} · ${by.length === 1 ? by[0]![0] : by.map(([what, k]) => `${k} ${what}`).join(', ')}`,
  concede: 'End battle',
  concedeTitle: 'Give the battle up: your side falls back, and a town it holds is lost',
  conceded: 'Falling back!',
  standIn: (map: string): string => `Stand-in field: ${map}`,
  scale: (n: number): string => `Each ball stands for ${n} elements`,
  formationResult: (name: string, lost: number, men: number): string => `${name}: ${lost.toLocaleString('en-GB')} of ${men.toLocaleString('en-GB')} men lost`,
  airStrike: (nation: string): string => `${nation}: air strike`,
  airStrikes: 'Air strikes on both sides',
  airFight: 'The air forces meet overhead',
  toTitle: 'Main menu',
  toSea: 'Sea battle',
  sound: 'Sound',
  soundTitle: "The battle's sounds; as loud as the game's volume settings",
  acceptResult: 'Accept result',
  resultHeld: 'Nothing is in the game until you accept this result.',
  retry: 'Retry',
  retryTitle: 'Fight this battle again from its start: the same forces, ground and weather',
  retrySure: 'Start this battle again?',
  retryYes: 'Retry',
  retryNo: 'Keep fighting',
  leftOut: (units: string): string => `Not fought here: ${units}`,
  wingResult: (name: string, lost: number, aircraft: number, off: boolean): string => `${name}: ${lost} of ${aircraft} aircraft lost${off ? ', driven off' : ''}`,
  wingOff: (nation: string): string => `${nation}: a wing driven off`,
  landed: (nation: string): string => `${nation} lands: half strength at first`,
  sideResult: (name: string, men: number, menStart: number, out: number, fled: number, fielded: number, powder = false): string =>
    `${name}: ${men.toLocaleString('en')} of ${menStart.toLocaleString('en')} men left · ${out} of ${fielded} balls ${powder ? 'broken' : 'knocked out'}${fled > 0 ? `, ${fled} off the field` : ''}`,
  hintAuto: 'Auto-battle: the AI orders each ball until you do. Pick balls and right-click to take them over · WASD or right-drag to slide · Q E to turn · wheel to zoom',
  hintIdle: 'Click a ball or drag a box to select · WASD or right-drag to slide · Q E or middle-drag to turn · wheel to zoom',
  hintOrders: 'Right-click: move and attack (Ctrl: march on) · right-drag: draw the line they form · right-click an enemy: attack it · H: hold · U: back to the AI',
  hintLine: 'Draw the line from its left end to its right: they form on it and face away from you as you draw left to right · let go to send them (Ctrl: march on)',
  hintPursuit: 'Run them down before they are off the field: your balls take orders again',
  // By a finger (ROADMAP R358): a tap picks a ball (twice: all of its kind), a tap on the ground or an enemy is the order.
  hintIdleTouch: 'Tap a ball to pick it (twice: all of its kind) · Select: pick several · drag to slide · two fingers to zoom and turn',
  hintOrdersTouch: 'Tap the ground: move and attack there · tap an enemy: attack it · Line: draw the line they form',
  hintPickingTouch: 'Drag a box round balls to pick them, tap one to add it or take it out · two fingers move the view · Select again when done',
  hintLineTouch: 'Drag on the ground from the left end of the line to its right: they form on it, facing away from you',
  select: 'Select',
  selectTitle: 'Pick several: drag a box, or tap them one by one',
  line: 'Line',
  lineTitle: 'Draw the line the picked balls are to form',
  hintAutoTouch: 'Auto-battle: the AI orders each ball until you do. Pick balls and tap the ground or an enemy to take them over',
  hintGodTouch: (unit: string, nation: string): string => `God Mode: tap the ground to set down ${unit.toLowerCase()} for ${nation} · ✕ to stop`,
  help: '?',
  helpTitle: 'How to give orders',
  fold: '☰',
  foldTitle: 'Orders and controls',
  pursue: 'Run them down',
  letGo: 'Let them go',
  endPursuit: 'Call off',
  endPursuitTitle: 'End the pursuit: the rest of them get away',
  pursued: (out: number, men: number, fled: number, powder = false): string => `The pursuit cost them ${men} more men${out > 0 ? ` and ${out} more ${powder ? 'broken' : 'knocked out'}` : ''}; ${fled === 0 ? 'none' : fled} got away.`,
  pursuitOn: 'Run them down!',
  townLost: (name: string, town: string, time: string): string => `${name} lost ${town} after ${time}.`,
  hintGod: (unit: string, nation: string): string => `God Mode: click the ground to set down ${unit.toLowerCase()} for ${nation} · Esc to stop`,
  godOff: '✕',
  godOffTitle: 'God Mode off',
  hintGodIdle: 'God Mode: choose a side and a kind of troops to set down',
  /** The battle stands still (ROADMAP R502): the ways out, by the buttons there are. */
  hintStill: 'Nobody is gaining ground: pick your balls and press Auto for the AI to fight on, or End battle to give it up',
  hintStillOff: 'Nobody is gaining ground: tick Auto-battle for the AI to fight on, or End battle to give it up',
  hintStillTouch: 'Nobody is gaining ground: Auto lets the AI fight on, End battle gives it up',
  hintOver: 'The battle is over: Rematch for the same ground, New battle for another',
  /** A battle from the game has neither (ROADMAP R500). */
  hintOverGame: 'The battle is over: Accept result puts it in the game, Retry fights it again',
  victory: 'Victory!',
  defeat: 'Defeat',
  autoOver: (name: string): string => `${name} holds the field`,
  span,
  retreat: (name: string, time: string): string => `${name} broke and fell back after ${time}.`,
  destroyed: (name: string, time: string): string => `${name} had no ball left standing after ${time}.`,
  knockedOut: 'K.O.!',
  /** A ball of the time of powder is not knocked out: it runs (ROADMAP R560). */
  routed: 'Broken!',
  ping: 'ping!',
  broke: 'Retreat!',
  reserve: 'Reinforcements',
  /** On a phone's strip. */
  reserveShort: 'Reinforce',
  reserveTitle: (seconds: number): string => (seconds > 0 ? `Your reserve can be called in ${span(seconds)}` : 'Call up your reserve: it comes on at your edge of the field'),
  reserveCame: 'Reinforcements!',
  townFell: (town: string): string => `${town} has fallen!`,
  townBack: (town: string): string => `${town} is retaken!`,
  supply: (share: number): string => `Supply ${Math.round(share * 100)}%`,
  supplyTitle: 'In supply a side fires in full; with none, at half. A town\'s holder is in full supply and does not fall back from it; the attacker\'s supply thins as it comes on.',
  god: 'God Mode',
  godTitle: 'Set down troops for either side',
  kinds: { meeting: 'Meeting battle', defend: 'Defend the town', attack: 'Attack the town' } as Readonly<Record<string, string>>,
  maps: { meadow: 'River valley', ridge: 'Ridge', forest: 'Forest', pass: 'Mountain pass', city: 'City', desert: 'Desert', tundra: 'Tundra', marsh: 'Marsh', coast: 'Coast (a landing)' } as Readonly<Record<string, string>>,
  ctrlA: 'Ctrl A',
  ball: (nation: string, unit: string, left: number, of: number, ground: string): string => `${nation} · ${unit} · ${left} of ${of} · on ${ground.toLowerCase()}`,
  ground: (name: string, cover: number): string => `${name} · cover ×${cover.toFixed(2)}`,
} as const;

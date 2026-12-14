/**
 * The diorama's bars (ADR-1265), over the scene: the two sides with their flags, their org and a pip a ball; the
 * battle's name and clock; the orders, the clock's speed, and the end of it. Plain elements, made once and
 * written to as what they show changes.
 */
import { flagCanvas, hasFlag } from './assets';
import { Minimap } from './minimap';
import { UNITS, type BallModel } from './rules';
import { nationName, TEXT, unitName } from './strings';

export interface HudHandlers {
  select(what: 'all' | BallModel): void;
  hold(): void;
  release(): void;
  pause(): void;
  speed(x: number): void;
  auto(on: boolean): void;
  rematch(): void;
  fresh(): void;
  nations(west: string, east: string): void;
  /** The player's reserve. */
  reserve(): void;
  /** The kind of battle and of country: a new battle of it. */
  kind(kind: string): void;
  map(map: string): void;
  weather(weather: string): void;
  /** The player runs the beaten side down; calls the pursuit off. */
  pursue(): void;
  letGo(): void;
  endPursuit(): void;
  /** The player gives the battle up. */
  concede(): void;
  /** God Mode: on or off, the side it sets down for, the unit (null: none). */
  god(on: boolean): void;
  godSide(side: 0 | 1): void;
  godUnit(unit: string | null): void;
  /** The camera to a place of the field. */
  jump(x: number, z: number): void;
}

export interface HudSide {
  tag: string;
  org: number;
  /** A ball each, in the order they were fielded: what it is, and whether it is still in the fight. */
  balls: readonly { model: BallModel; left: boolean }[];
  /** Its supply, where the battle is for a town. */
  supply: number | null;
}

export interface HudState {
  title: string;
  /** The battle's day and time, to the second (milliseconds since 1970, UTC), and its weather. */
  clock: number;
  weather: string;
  night: boolean;
  paused: boolean;
  speed: number;
  auto: boolean;
  /** The player's hand gives no orders now; a pursuit of the player's is on. */
  idle: boolean;
  /** How many of the picked balls the player has taken from the AI. */
  inHand: number;
  pursuit: boolean;
  sides: readonly [HudSide, HudSide];
  selected: number;
  /** What the picked are about, in words ('' with none picked). */
  doing: string;
  /** The battle can be given up. */
  canConcede: boolean;
  hint: string;
  /** What is under the pointer, or ''. */
  info: string;
  banner: string;
  /** The outcome; `pursue`: the player may still run the beaten down. */
  over: { headline: string; won: boolean; lines: readonly string[]; pursue: boolean } | null;
  kind: string;
  map: string;
  /** The player's reserve: how many balls, and the clock's seconds until it can be called (0: now); null where it has none. */
  reserve: { count: number; seconds: number } | null;
  god: { on: boolean; side: 0 | 1; unit: string | null };
}

export const SPEEDS = [1, 2, 4] as const;
/** Nations offered for a side: those of the 1938 world with a flag, the great powers first. */
const OFFERED = ['FRA', 'GER', 'ENG', 'SOV', 'USA', 'ITA', 'JAP', 'POL', 'CHI', 'TUR', 'BRA', 'CAN', 'AST', 'SWE', 'FIN', 'BEL', 'ROM', 'HUN', 'YUG', 'GRE'].filter(hasFlag);
/** The balls by kind: the unit each is named for, and its key. */
export const KINDS: readonly { model: BallModel; unit: string; key: string }[] = [
  { model: 'infantry', unit: 'infantry', key: '1' },
  { model: 'grenadier', unit: 'anti_tank', key: '2' },
  { model: 'armour', unit: 'tank_light', key: '3' },
  { model: 'artillery', unit: 'artillery', key: '4' },
  { model: 'flak', unit: 'anti_air', key: '5' },
];

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
}

interface SideParts {
  flag: HTMLCanvasElement;
  name: HTMLElement;
  fill: HTMLElement;
  pips: HTMLElement;
  supply: HTMLElement;
  tag: string;
  pipsKey: string;
}

export class Hud {
  private readonly sides: [SideParts, SideParts];
  private readonly title: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly weatherNote: HTMLElement;
  private readonly weather: HTMLSelectElement;
  private readonly pursueButton: HTMLButtonElement;
  private readonly letGoButton: HTMLButtonElement;
  private readonly callOff: HTMLButtonElement;
  private readonly concede: HTMLButtonElement;
  private readonly release: HTMLButtonElement;
  private readonly count: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly pauseButton: HTMLButtonElement;
  private readonly speedButtons: HTMLButtonElement[] = [];
  private readonly autoBox: HTMLInputElement;
  private readonly orders: HTMLButtonElement[] = [];
  private readonly picks: [HTMLSelectElement, HTMLSelectElement];
  private readonly end: HTMLElement;
  private readonly endHead: HTMLElement;
  private readonly endLines: HTMLElement;
  private readonly reserve: HTMLButtonElement;
  private readonly reserveLabel: HTMLElement;
  private readonly kind: HTMLSelectElement;
  private readonly map: HTMLSelectElement;
  private readonly godButton: HTMLButtonElement;
  private readonly godPanel: HTMLElement;
  private readonly godSides: HTMLButtonElement[] = [];
  private readonly godUnits: HTMLButtonElement[] = [];
  readonly minimap: Minimap;
  private last = '';

  constructor(root: HTMLElement, handlers: HudHandlers) {
    root.textContent = '';
    const top = make('div', 'top', root);
    const side = (cls: string): SideParts => {
      const box = make('div', `side ${cls}`, top);
      const flag = make('canvas', 'flag', box);
      flag.width = 96;
      flag.height = 64;
      const who = make('div', 'who', box);
      const name = make('div', 'name', who);
      const bar = make('div', 'bar', who);
      bar.title = TEXT.org;
      const fill = make('i', '', bar);
      const pips = make('div', 'pips', who);
      const supply = make('div', 'supply', who);
      supply.title = TEXT.supplyTitle;
      return { flag, name, fill, pips, supply, tag: '', pipsKey: '' };
    };
    const west = side('west');
    const middle = make('div', 'middle', top);
    this.title = make('div', 'title', middle);
    this.clock = make('div', 'clock', middle);
    this.weatherNote = make('div', 'weather', middle);
    this.sides = [west, side('east')];
    this.banner = make('div', 'banner', root);
    this.minimap = new Minimap(root, handlers.jump);

    const bottom = make('div', 'bottom', root);
    const orders = make('div', 'panel orders', bottom);
    const order = (label: string, key: string, run: () => void): HTMLButtonElement => {
      const b = make('button', '', orders);
      make('span', '', b, label);
      make('kbd', '', b, key);
      b.addEventListener('click', run);
      this.orders.push(b);
      return b;
    };
    order(TEXT.all, TEXT.ctrlA, () => handlers.select('all'));
    for (const k of KINDS) order(unitName(k.unit), k.key, () => handlers.select(k.model));
    order(TEXT.hold, 'H', () => handlers.hold());
    this.release = order(TEXT.release, 'U', () => handlers.release());
    this.release.title = TEXT.releaseTitle;
    this.reserve = make('button', 'reserve', orders);
    this.reserveLabel = make('span', '', this.reserve);
    make('kbd', '', this.reserve, 'T');
    this.reserve.addEventListener('click', () => handlers.reserve());
    this.callOff = make('button', 'reserve hidden', orders, TEXT.endPursuit);
    this.callOff.title = TEXT.endPursuitTitle;
    this.callOff.addEventListener('click', () => handlers.endPursuit());
    this.concede = make('button', 'reserve', orders, TEXT.concede);
    this.concede.title = TEXT.concedeTitle;
    this.concede.addEventListener('click', () => handlers.concede());
    this.count = make('span', 'count', orders);

    this.hint = make('div', 'hint', bottom);

    // God Mode's hand: a side, and the troops to set down for it.
    this.godPanel = make('div', 'panel god hidden', bottom);
    for (const s of [0, 1] as const) {
      const b = make('button', 'side-pick', this.godPanel);
      b.addEventListener('click', () => handlers.godSide(s));
      this.godSides.push(b);
    }
    make('span', 'vs', this.godPanel, '+');
    for (const unit of UNITS) {
      const b = make('button', '', this.godPanel, unitName(unit));
      b.dataset.unit = unit;
      b.addEventListener('click', () => handlers.godUnit(b.classList.contains('on') ? null : unit));
      this.godUnits.push(b);
    }

    const controls = make('div', 'panel controls', bottom);
    this.pauseButton = make('button', 'pause', controls);
    this.pauseButton.addEventListener('click', () => handlers.pause());
    for (const x of SPEEDS) {
      const b = make('button', 'speed', controls, TEXT.speed(x));
      b.addEventListener('click', () => handlers.speed(x));
      this.speedButtons.push(b);
    }
    const auto = make('label', 'auto', controls);
    auto.title = TEXT.autoTitle;
    this.autoBox = make('input', '', auto);
    this.autoBox.type = 'checkbox';
    this.autoBox.addEventListener('change', () => handlers.auto(this.autoBox.checked));
    make('span', '', auto, TEXT.auto);
    const pick = (): HTMLSelectElement => {
      const s = make('select', '', controls);
      for (const tag of OFFERED) {
        const o = make('option', '', s, nationName(tag));
        o.value = tag;
      }
      s.addEventListener('change', () => {
        // The keys are the battle's again.
        s.blur();
        handlers.nations(this.picks[0].value, this.picks[1].value);
      });
      return s;
    };
    const first = pick();
    make('span', 'vs', controls, TEXT.versus);
    this.picks = [first, pick()];
    const choice = (texts: Readonly<Record<string, string>>, run: (v: string) => void): HTMLSelectElement => {
      const sel = make('select', '', controls);
      for (const [value, text] of Object.entries(texts)) make('option', '', sel, text).value = value;
      sel.addEventListener('change', () => {
        sel.blur();
        run(sel.value);
      });
      return sel;
    };
    this.kind = choice(TEXT.kinds, handlers.kind);
    this.map = choice(TEXT.maps, handlers.map);
    this.weather = choice(TEXT.weathers, handlers.weather);
    this.godButton = make('button', 'god-switch', controls, TEXT.god);
    this.godButton.title = TEXT.godTitle;
    this.godButton.addEventListener('click', () => handlers.god(!this.godButton.classList.contains('on')));
    const again = make('button', '', controls, TEXT.newBattle);
    again.addEventListener('click', () => handlers.fresh());

    this.end = make('div', 'end hidden', root);
    const card = make('div', 'card', this.end);
    this.endHead = make('h1', '', card);
    this.endLines = make('div', 'lines', card);
    const buttons = make('div', 'buttons', card);
    this.pursueButton = make('button', 'big pursue', buttons, TEXT.pursue);
    this.pursueButton.addEventListener('click', () => handlers.pursue());
    this.letGoButton = make('button', 'big', buttons, TEXT.letGo);
    this.letGoButton.addEventListener('click', () => handlers.letGo());
    make('button', 'big', buttons, TEXT.rematch).addEventListener('click', () => handlers.rematch());
    make('button', 'big', buttons, TEXT.newBattle).addEventListener('click', () => handlers.fresh());
  }

  set(s: HudState): void {
    // Most frames change nothing that is shown.
    const key = JSON.stringify(s);
    if (key === this.last) return;
    this.last = key;
    this.title.textContent = s.title;
    this.clock.textContent = TEXT.clock(s.clock);
    this.weatherNote.textContent = `${TEXT.weathers[s.weather] ?? ''}${s.night ? ` · ${TEXT.night}` : ''}`;
    this.weatherNote.title = `${TEXT.weatherTitles[s.weather] ?? ''}${s.night ? ` ${TEXT.nightTitle}` : ''}`;
    this.weatherNote.className = `weather ${s.weather}${s.night ? ' night' : ''}`;
    if (this.weather.value !== s.weather) this.weather.value = s.weather;
    s.sides.forEach((side, i) => {
      const parts = this.sides[i]!;
      if (parts.tag !== side.tag) {
        parts.tag = side.tag;
        parts.name.textContent = nationName(side.tag);
        const g = parts.flag.getContext('2d')!;
        g.drawImage(flagCanvas(side.tag), 0, 0, parts.flag.width, parts.flag.height);
        const pick = this.picks[i]!;
        if (pick.value !== side.tag) {
          // A nation given in the address that is not among those offered is offered too.
          if (!Array.from(pick.options).some((o) => o.value === side.tag)) make('option', '', pick, nationName(side.tag)).value = side.tag;
          pick.value = side.tag;
        }
      }
      parts.fill.style.width = `${Math.round(Math.max(0, Math.min(1, side.org)) * 100)}%`;
      parts.fill.className = side.org > 0.5 ? 'good' : side.org > 0.25 ? 'worn' : 'spent';
      const pipsKey = side.balls.map((b) => `${b.model}${b.left ? 1 : 0}`).join(',');
      if (pipsKey !== parts.pipsKey) {
        parts.pipsKey = pipsKey;
        parts.pips.textContent = '';
        for (const b of side.balls) make('span', `pip ${b.model}${b.left ? '' : ' out'}`, parts.pips);
      }
      parts.supply.textContent = side.supply === null ? '' : TEXT.supply(side.supply);
      parts.supply.classList.toggle('low', side.supply !== null && side.supply < 0.75);
      if (this.godSides[i]!.textContent !== nationName(side.tag)) this.godSides[i]!.textContent = nationName(side.tag);
    });
    this.reserve.classList.toggle('hidden', s.reserve === null);
    if (s.reserve) {
      this.reserveLabel.textContent = `${TEXT.reserve} +${s.reserve.count}`;
      this.reserve.title = TEXT.reserveTitle(s.reserve.seconds);
    }
    if (this.kind.value !== s.kind) this.kind.value = s.kind;
    if (this.map.value !== s.map) this.map.value = s.map;
    this.godButton.classList.toggle('on', s.god.on);
    this.godPanel.classList.toggle('hidden', !s.god.on);
    this.godSides.forEach((b, i) => b.classList.toggle('on', s.god.side === i));
    for (const b of this.godUnits) b.classList.toggle('on', b.dataset.unit === s.god.unit);
    this.count.textContent = s.selected > 0 ? s.doing || TEXT.selected(s.selected) : TEXT.none;
    this.concede.classList.toggle('hidden', !s.canConcede);
    this.hint.textContent = s.info || s.hint;
    this.hint.classList.toggle('info', s.info !== '');
    this.banner.textContent = s.banner;
    this.banner.classList.toggle('shown', s.banner !== '');
    this.pauseButton.textContent = s.paused ? '▶' : '❚❚';
    this.pauseButton.title = s.paused ? TEXT.resume : TEXT.pause;
    this.pauseButton.classList.toggle('on', s.paused);
    this.speedButtons.forEach((b, i) => b.classList.toggle('on', SPEEDS[i] === s.speed));
    this.autoBox.checked = s.auto;
    const idle = s.idle;
    for (const b of this.orders) b.disabled = idle;
    // Back to the AI: where it gives orders, and one of the picked is in the player's hand.
    this.release.classList.toggle('hidden', !s.auto);
    this.release.disabled = idle || s.inHand === 0;
    this.reserve.disabled = idle || s.pursuit || !s.reserve || s.reserve.seconds > 0;
    this.callOff.classList.toggle('hidden', !s.pursuit);
    this.end.classList.toggle('hidden', s.over === null);
    if (s.over) {
      this.endHead.textContent = s.over.headline;
      this.endHead.className = s.over.won ? 'won' : 'lost';
      this.pursueButton.classList.toggle('hidden', !s.over.pursue);
      this.letGoButton.classList.toggle('hidden', !s.over.pursue);
      this.endLines.textContent = '';
      for (const line of s.over.lines) make('p', '', this.endLines, line);
    }
  }
}

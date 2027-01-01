/**
 * The diorama's bars (ADR-1265), over the scene: the two sides with their flags, their org and a pip a ball; the
 * battle's name and clock; the orders, the clock's speed, and the end of it. Plain elements, made once and
 * written to as what they show changes.
 */
import { flagCanvas, hasFlag } from './assets';
import { Minimap } from './minimap';
import { POWDER_UNITS, UNITS, type BallModel } from './rules';
import { nationName, TEXT, unitName } from './strings';

export interface HudHandlers {
  select(what: 'all' | BallModel): void;
  hold(): void;
  release(): void;
  pause(): void;
  speed(x: number): void;
  /** The battle heard or not (ADR-1289). */
  sound(on: boolean): void;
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
  /** Of a battle the game gave (ADR-1281, ADR-1283): its result accepted, to the game with it. */
  back(): void;
  /** The end card came: its stamp is on its way down (R460). */
  ended(): void;
  /** The hint shown or put away, on a short view (ROADMAP R358). */
  hint(open: boolean): void;
  /** A finger's modes (ADR-1319): its drag picks by a box; its next drag draws the picked balls' line. */
  picking(on: boolean): void;
  lining(on: boolean): void;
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
  /** The battle stands still: a phone's folded strip has the ways out of it (ROADMAP R502). */
  still: boolean;
  /** The battle can be given up. */
  canConcede: boolean;
  hint: string;
  /** On a short view the hint stands over the field: until the player's first order, or by "?" (ROADMAP R358). */
  hintOpen: boolean;
  /** The page is used by a finger: its modes, Select and (with balls picked) Line, are offered. */
  byTouch: boolean;
  picking: boolean;
  lining: boolean;
  /** What is under the pointer, or ''. */
  info: string;
  banner: string;
  /** The outcome; `pursue`: the player may still run the beaten down. */
  /** `back`: of a battle the game gave, its result is final: the player may accept it. */
  /** A battle of 1805 or 1848 (ROADMAP R560). */
  powder?: boolean;
  over: { headline: string; won: boolean; lines: readonly string[]; pursue: boolean; back?: boolean } | null;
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
/** Those of a battle of the time of powder (ROADMAP R560). */
export const POWDER_KINDS: readonly { model: BallModel; unit: string; key: string }[] = [
  { model: 'foot', unit: 'line_infantry', key: '1' },
  { model: 'horse', unit: 'line_cavalry', key: '2' },
  { model: 'fieldGun', unit: 'field_guns', key: '3' },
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

  /**
   * `ofGame`: the battle is the game's (ADR-1281): what would change it or fight it again is not offered, but God
   * Mode's hand where `god` says the game's God Mode is on (ROADMAP R431).
   */
  constructor(root: HTMLElement, private readonly handlers: HudHandlers, ofGame = false, soundOn = true, god = !ofGame, powder = false, offered: readonly string[] = OFFERED) {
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
    // The map stands under the top bar: a side of many balls has rows of them, and its panel is taller.
    const under = (): void => root.style.setProperty('--top', `${Math.ceil(top.getBoundingClientRect().height)}px`);
    new ResizeObserver(under).observe(top);
    under();

    const bottom = make('div', 'bottom', root);
    const orders = make('div', 'panel orders', bottom);
    const order = (label: string, key: string, run: () => void): HTMLButtonElement => {
      const b = make('button', '', orders);
      make('span', '', b, label);
      make('kbd', '', b, key);
      b.addEventListener('click', () => {
        run();
        this.fold(true);
      });
      this.orders.push(b);
      return b;
    };
    order(TEXT.all, TEXT.ctrlA, () => handlers.select('all')).dataset.testid = 'diorama-all';
    for (const k of powder ? POWDER_KINDS : KINDS) order(powder ? TEXT.powderKinds[k.model]! : unitName(k.unit), k.key, () => handlers.select(k.model));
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

    // Over the field on a phone, it lets a tap through to the units under it (ROADMAP R370).
    this.hint = make('div', 'hint', bottom);

    // A phone's folded strip: the orders given most, a tap each with the drawer shut (ADR-1321).
    const quick = make('div', 'quick', bottom);
    const fast = (text: string, title: string, testid: string, run: () => void): HTMLButtonElement => {
      const b = make('button', '', quick, text);
      b.title = title;
      b.dataset.testid = testid;
      b.addEventListener('click', run);
      return b;
    };
    this.orders.push(fast(TEXT.all, TEXT.allTitle, 'diorama-quick-all', () => handlers.select('all')));
    this.orders.push(fast(TEXT.hold, TEXT.holdTitle, 'diorama-quick-hold', () => handlers.hold()));
    this.quickReserve = fast('', '', 'diorama-quick-reserve', () => handlers.reserve());

    // Out of a battle that stands still, on the strip while it does (ROADMAP R502): in the drawer they were behind the fold.
    this.stillButtons = [
      fast(TEXT.release, TEXT.stillAutoTitle, 'diorama-still-auto', () => handlers.auto(true)),
      fast(TEXT.concede, TEXT.concedeTitle, 'diorama-still-end', () => handlers.concede()),
    ];

    // A finger's modes, over the field and not in the drawer (ADR-1319).
    this.hand = make('div', 'hand hidden', bottom);
    const mode = (text: string, title: string, testid: string, run: (on: boolean) => void): HTMLButtonElement => {
      const b = make('button', '', this.hand, text);
      b.title = title;
      b.dataset.testid = testid;
      b.addEventListener('click', () => run(!b.classList.contains('on')));
      return b;
    };
    this.lineButton = mode(TEXT.line, TEXT.lineTitle, 'diorama-line', handlers.lining);
    this.selectButton = mode(TEXT.select, TEXT.selectTitle, 'diorama-select', handlers.picking);

    // God Mode's hand: a side, and the troops to set down for it.
    this.godPanel = make('div', 'panel god hidden', bottom);
    for (const s of [0, 1] as const) {
      const b = make('button', 'side-pick', this.godPanel);
      b.addEventListener('click', () => handlers.godSide(s));
      this.godSides.push(b);
    }
    make('span', 'vs', this.godPanel, '+');
    for (const unit of powder ? POWDER_UNITS : UNITS) {
      const b = make('button', '', this.godPanel, unitName(unit));
      b.dataset.unit = unit;
      b.addEventListener('click', () => handlers.godUnit(b.classList.contains('on') ? null : unit));
      this.godUnits.push(b);
    }
    const off = make('button', 'god-off', this.godPanel, TEXT.godOff);
    off.title = TEXT.godOffTitle;
    off.dataset.testid = 'diorama-god-off';
    off.addEventListener('click', () => handlers.god(false));

    const controls = make('div', 'panel controls', bottom);
    // A short view folds the orders and controls behind this button, a drawer the next order closes (ROADMAP R349).
    this.bottom = bottom;
    this.foldButton = make('button', 'fold', controls, TEXT.fold);
    this.foldButton.title = TEXT.foldTitle;
    this.foldButton.dataset.testid = 'diorama-fold';
    this.foldButton.addEventListener('click', () => this.fold(this.bottom.classList.contains('drawer')));
    this.helpButton = make('button', 'help', controls, TEXT.help);
    this.helpButton.title = TEXT.helpTitle;
    this.helpButton.dataset.testid = 'diorama-help';
    this.helpButton.addEventListener('click', () => handlers.hint(!this.hint.classList.contains('open')));
    this.pauseButton = make('button', 'pause', controls);
    this.pauseButton.addEventListener('click', () => handlers.pause());
    for (const x of SPEEDS) {
      const b = make('button', 'speed', controls, TEXT.speed(x));
      b.addEventListener('click', () => handlers.speed(x));
      this.speedButtons.push(b);
    }
    const heard = make('label', 'auto', controls);
    heard.title = TEXT.soundTitle;
    const heardBox = make('input', '', heard);
    heardBox.type = 'checkbox';
    heardBox.checked = soundOn;
    heardBox.dataset.testid = 'diorama-sound';
    heardBox.addEventListener('change', () => handlers.sound(heardBox.checked));
    make('span', '', heard, TEXT.sound);
    const auto = make('label', 'auto', controls);
    auto.title = TEXT.autoTitle;
    this.autoBox = make('input', '', auto);
    this.autoBox.type = 'checkbox';
    this.autoBox.addEventListener('change', () => handlers.auto(this.autoBox.checked));
    make('span', '', auto, TEXT.auto);
    const pick = (): HTMLSelectElement => {
      const s = make('select', '', controls);
      for (const tag of offered) {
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
    this.godButton.addEventListener('click', () => {
      handlers.god(!this.godButton.classList.contains('on'));
      // A phone's drawer covers the field its hand is for: the choices stand over the folded strip (ROADMAP R451).
      this.fold(true);
    });
    const again = make('button', '', controls, TEXT.newBattle);
    again.addEventListener('click', () => handlers.fresh());
    // The page's other battle, the sea's (ADR-1293), of the same time (ROADMAP R560): not from a battle of the game's.
    if (!ofGame) make('a', 'home', controls, TEXT.toSea).href = powder ? `?sea=1&world=${new URLSearchParams(location.search).get('world') ?? '1848'}` : '?sea=1';
    const home = make('a', 'home', controls, TEXT.toTitle);
    home.href = './';
    // A battle of the game's fought again (ADR-1283): by a press and a second to say so, never by a key.
    const retry = make('button', ofGame ? '' : 'hidden', controls, TEXT.retry);
    retry.dataset.testid = 'diorama-retry';
    retry.title = TEXT.retryTitle;
    const sure = make('span', 'sure hidden', controls);
    make('span', '', sure, TEXT.retrySure);
    const yes = make('button', '', sure, TEXT.retryYes);
    yes.dataset.testid = 'diorama-retry-yes';
    const no = make('button', '', sure, TEXT.retryNo);
    const ask = (on: boolean): void => {
      sure.classList.toggle('hidden', !on);
      retry.classList.toggle('hidden', on);
    };
    retry.addEventListener('click', () => ask(true));
    no.addEventListener('click', () => ask(false));
    yes.addEventListener('click', () => {
      ask(false);
      handlers.rematch();
    });
    if (ofGame) for (const el of [first, this.picks[1], this.kind, this.map, this.weather, ...(god ? [] : [this.godButton]), again, home, ...controls.querySelectorAll('.vs')]) el.classList.add('hidden');

    this.end = make('div', 'end hidden', root);
    const card = make('div', 'card', this.end);
    this.endHead = make('h1', '', card);
    this.endLines = make('div', 'lines', card);
    const buttons = make('div', 'buttons', card);
    this.pursueButton = make('button', 'big pursue', buttons, TEXT.pursue);
    this.pursueButton.addEventListener('click', () => handlers.pursue());
    this.letGoButton = make('button', 'big', buttons, TEXT.letGo);
    this.letGoButton.addEventListener('click', () => handlers.letGo());
    this.letGoButton.dataset.testid = 'diorama-let-go';
    const rematch = make('button', 'big', buttons, ofGame ? TEXT.retry : TEXT.rematch);
    rematch.dataset.testid = 'diorama-retry-end';
    rematch.addEventListener('click', () => handlers.rematch());
    const fresh = make('button', 'big', buttons, TEXT.newBattle);
    fresh.addEventListener('click', () => handlers.fresh());
    this.backButton = make('button', 'big pursue hidden', buttons, TEXT.acceptResult);
    this.backButton.dataset.testid = 'diorama-back';
    this.backButton.addEventListener('click', () => handlers.back());
    if (ofGame) fresh.classList.add('hidden');
  }
  private readonly backButton: HTMLButtonElement;
  private readonly helpButton: HTMLButtonElement;
  private readonly foldButton: HTMLButtonElement;
  private readonly bottom: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly quickReserve: HTMLButtonElement;
  private readonly stillButtons: readonly HTMLButtonElement[];
  private readonly selectButton: HTMLButtonElement;
  private readonly lineButton: HTMLButtonElement;

  /** The short view's drawer of orders and controls: folded (true) or open (ROADMAP R349). */
  fold(folded: boolean): void {
    this.bottom.classList.toggle('drawer', !folded);
    this.foldButton.classList.toggle('on', !folded);
  }

  set(s: HudState): void {
    // Most frames change nothing that is shown.
    const key = JSON.stringify(s);
    if (key === this.last) return;
    this.last = key;
    this.title.textContent = s.title;
    this.clock.textContent = TEXT.clock(s.clock);
    this.weatherNote.textContent = `${TEXT.weathers[s.weather] ?? ''}${s.night ? ` · ${TEXT.night}` : ''}`;
    this.weatherNote.title = `${(s.powder ? TEXT.weatherTitles[`${s.weather}Powder`] : undefined) ?? TEXT.weatherTitles[s.weather] ?? ''}${s.night ? ` ${TEXT.nightTitle}` : ''}`;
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
    this.hint.classList.toggle('open', s.hintOpen);
    this.hand.classList.toggle('hidden', !s.byTouch || s.idle);
    this.lineButton.classList.toggle('hidden', s.selected === 0);
    for (const [b, on] of [[this.selectButton, s.picking], [this.lineButton, s.lining]] as const) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    this.helpButton.classList.toggle('on', s.hintOpen);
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
    this.quickReserve.classList.toggle('hidden', s.reserve === null);
    this.quickReserve.textContent = s.reserve ? `${TEXT.reserveShort} +${s.reserve.count}` : '';
    this.quickReserve.title = this.reserve.title;
    this.quickReserve.disabled = this.reserve.disabled;
    for (const b of this.stillButtons) b.classList.toggle('hidden', !s.still || !s.canConcede);
    this.callOff.classList.toggle('hidden', !s.pursuit);
    if (s.over && this.end.classList.contains('hidden')) this.handlers.ended();
    this.end.classList.toggle('hidden', s.over === null);
    if (s.over) {
      this.endHead.textContent = s.over.headline;
      this.endHead.className = s.over.won ? 'won' : 'lost';
      this.pursueButton.classList.toggle('hidden', !s.over.pursue);
      this.letGoButton.classList.toggle('hidden', !s.over.pursue);
      this.backButton.classList.toggle('hidden', s.over.back !== true);
      this.endLines.textContent = '';
      for (const line of s.over.lines) make('p', '', this.endLines, line);
    }
  }
}

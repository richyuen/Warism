/**
 * HUD state (PLAN 1.8): the date, speed level and pause shown by the bottom bar, kept in
 * signals fed by snapshots. Speed level and pause persist in localStorage (AoC persists speed)
 * and are applied to the sim worker on start. Keyboard: Space toggles pause, `,` / `.` change speed
 * (+/− already zoom the camera).
 */
import { flagSpecOf } from './flagStore';
import { leftBySide, resultCommand, summaryOf, type BattleSummary, type GameBattle, type GameSide } from '../shared/gameBattle';
import type { BattleHandover } from '../shared/battleHandover';
import { seaResultCommand, seaSummaryOf, type GameSeaBattle, type GameSeaSide, type SeaResult } from '../shared/gameSeaBattle';
import { TimeLapsePlayer } from '../shared/timeLapse';
import { Director } from './director';
import { computed, effect, signal } from '@preact/signals';
import { dateOfTick } from '../shared/calendar';
import { groundsOf, type Ground } from '../ui/grounds';
import { shownEvent } from './trackShown';
import { ofItsTime } from '../shared/arms';
import { MAP_MODES, type MapMode } from '../shared/mapModes';
import { clampSpeedLevel, DEFAULT_SPEED_LEVEL, speedOfLevel } from '../shared/speed';
import type { Command } from '../shared/commands';
import type { ShownAlert } from '../shared/nukeAlert';
import type { NationStats, SimClient } from './simClient';
import type { FormationDetail, LandingRow, OrderNews, SeaHint, TechInfo, TemplateInfo } from '../shared/protocol';
import type { CarrierRaidView, SeaBattleView } from './MapView';
import type { MapHover } from '../ui/mapHover';
import type { CorridorHere } from '../render/fx/corridors';
import { t } from '../ui/i18n';
import type { EditorState } from '../shared/editorState';
import type { EconomyBreakdown, RefusedBase, SeaMeet } from '../shared/protocol';
import { RANK_LISTS, type RankList } from '../shared/ranking';
import { SEA_PAIR_MARGIN } from './battleView';
import { EventKind } from '../shared/events';
import type { TickerRow } from '../shared/history';
import { nextPlayerAlerts, type PlayerAlert } from '../shared/playerAlert';

/** A side of a battle handed to the diorama with the flag its nation flies in the game: its own, or that of the identity it has taken. One founded in the game brings its own. */
const withFlag = <S extends GameSide | GameSeaSide>(s: S): S => {
  const flag = s.flag ?? flagSpecOf(s.flies ?? s.tag);
  return flag ? { ...s, flag } : s;
};

/** Order news kept on the screen at most (PLAN 4.9c), a loss told of several in one hour counted once (`keepOrderNews`). */
const ORDER_NEWS_KEPT = 4;
/** Left, the clouds part from over the map this long before the overlay is gone (the style's own time), in ms. */
const DIORAMA_FADE_MS = 800;
/** And before that its camera goes up to where it took over from the map (R395) and the clouds close over it, in ms; not where less motion is asked for. */
const DIORAMA_RISE_MS = 700;

/**
 * The newest ORDER_NEWS_KEPT rows of order news, a loss told of several divisions in one hour (lost at sea, transports
 * sunk: one row of the ticker, ROADMAP R40c) kept whole as one (ROADMAP R56c; critic run 57, R57-N3: six told their
 * landing was over in one hour, the first two dropped from the four kept, their panels with no word of it).
 */
export function keepOrderNews<T extends Pick<OrderNews, 'kind' | 'tick' | 'reason'> & { seq: number }>(news: readonly T[]): T[] {
  const key = (n: T): string => (n.kind === 'lostAtSea' || n.kind === 'transportsSunk' ? `${n.kind}|${n.tick}|${n.reason}` : `#${n.seq}`);
  const rows = new Set<string>();
  let from = news.length;
  while (from > 0) {
    const k = key(news[from - 1]!);
    if (!rows.has(k) && rows.size === ORDER_NEWS_KEPT) break;
    rows.add(k);
    from--;
  }
  // A group cut by the bound is dropped whole: no row naming only some of it.
  const cut = new Set(news.slice(0, from).map(key));
  return news.slice(from).filter((n) => !cut.has(key(n)));
}
/**
 * Each formation's newest order news with `n` added (ROADMAP R57c; critic run 58, R58-N2: 27125's 319, its row the fifth
 * of one hour, dropped by the ticker's bound, and its panel said only "Landed"): its panel's notice, whatever the
 * ticker's rows keep.
 */
export function withLastNews<T extends { id: number }>(last: ReadonlyMap<number, T>, n: T): Map<number, T> {
  const m = new Map(last);
  m.set(n.id, n);
  return m;
}

/** `last` without the news numbered `seq` (dismissed), or empty (`undefined`: all dismissed, a new game). */
export function withoutNews<T extends { seq: number }>(last: ReadonlyMap<number, T>, seq: number | undefined): Map<number, T> {
  return seq === undefined ? new Map() : new Map([...last].filter(([, n]) => n.seq !== seq));
}
const KEY_LEVEL = 'warsim.speedLevel';
const KEY_PAUSED = 'warsim.paused';
const KEY_MAP_MODE = 'warsim.mapMode';
/** God territory brush radius in cells. */
const BRUSH_RADIUS = 5;

export type GodTool = 'revolt' | 'nation' | 'battle' | 'brush' | 'nuke' | 'city' | 'raze' | 'move' | 'pancake' | 'halve';
const KEY_SHOW_STATS = 'warsim.showStats';
const KEY_NEWS_OPEN = 'warsim.newsOpen';
/** The economy tab's parts are asked for at most this often while the game runs (PLAN 7.4f34). */
const ECONOMY_MS = 500;
const KEY_RANK_METRIC = 'warsim.rankMetric';

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage unavailable (private mode)
  }
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the setting just does not persist */
  }
}

export class Hud {
  readonly tick = signal(0);
  /**
   * The game's day (a tick is an hour). The interface's root reads this and not `tick`: a snapshot comes each hour, and
   * the root read of the hour drew every panel and bar again 24 times a second at the default speed (ADR-1243).
   */
  readonly day = computed(() => Math.floor(this.tick.value / 24));
  readonly speedLevel = signal(DEFAULT_SPEED_LEVEL);
  readonly paused = signal(true);
  /** The nuclear strikes' alert banners (PLAN 6.6a), oldest first: one a strike (PLAN 7.109a). */
  readonly nukeAlerts = signal<readonly ShownAlert[]>([]);
  /** Map mode (PLAN 1.17), persisted; `onMapMode` applies it to the map view. */
  readonly mapMode = signal<MapMode>('political');
  /** The ground of T2 and T3 is the most of the picture (PLAN 7.4f3): the legend says occupied land is a tint. */
  readonly groundShown = signal(false);
  /** The nation under the mouse (PLAN 7.4f7): owner, holder and the client point, or null. */
  readonly hover = signal<MapHover | null>(null);
  /** The breakthrough corridors in force (`Snapshot.corridors`, CORRIDOR_STRIDE each; ROADMAP R286): the legend's line. */
  readonly corridors = signal<Float32Array>(new Float32Array(0));
  /** The land classes the map has, each in the colour the map prints it in (ROADMAP R493): the Terrain mode's key. */
  readonly grounds = signal<Ground[]>([]);
  /** Those under the cursor, one a nation (ROADMAP R286): the tooltip's line. */
  readonly hoverCorridors = signal<CorridorHere[]>([]);
  /** The hovered cell an order of the selected land formations would reach over the sea (ROADMAP R17c), -1 for none. */
  readonly hoverBySea = signal(-1);
  /** The landing under the cursor (`hoverBySea`) is the ground of a nation outside the player's wars: the order would be refused (ROADMAP R21c). */
  readonly hoverSeaNeutral = signal(false);
  /** Under the cursor the sea, with one of the selection aboard at sea: the order would be refused, `OpenSea` (ROADMAP R36b). */
  readonly hoverSeaOpen = signal(false);
  /** `hoverSeaOpen` with the selection's landing gathering at its port, none aboard (ROADMAP R38f). */
  readonly hoverSeaAshore = signal(false);
  /** `hoverSeaOpen` for land formations in no landing (ROADMAP R38f). */
  readonly hoverSeaPlain = signal(false);
  /** The landing an order under the cursor (`hoverBySea`) is for (ADR-827, ROADMAP R27b), marked on the map; null for none or refused. */
  readonly hoverLanding = signal<SeaHint | null>(null);
  /** The hover is a tap's that ordered nothing yet (ROADMAP R34k3, ADR-849): a second tap there orders. */
  readonly tapAgain = signal(false);
  onMapMode: (mode: MapMode) => void = () => {};
  /** Selected nation id (0 = none; PLAN 1.30), set by map clicks. */
  readonly selected = signal(0);
  /**
   * The open panel, a nation's or a formation's, opened by a tap or click on the map (ROADMAP R393, ADR-1314): on a
   * phone it stands folded to its head, the map left in view, until its name is pressed. Opened from the page (a list,
   * a chip, "Go to country", a refusal's reason) it is whole.
   */
  readonly panelCompact = signal(false);
  /** True while the map's tap or click is being handled (`MapView.onTap`). */
  private onMap = false;
  /** The map's tap or click begins (true) or ends (false): what it opens is folded on a phone (R393). */
  mapTap(on: boolean): void {
    this.onMap = on;
  }
  /**
   * A panel opened (`id` its nation's or formation's): folded when the map's tap opened it. A close (0) keeps the fold: a
   * folded formation's closed shows its nation's folded too, not the whole panel at once.
   */
  panelOpened(id: number): void {
    if (id !== 0) this.panelCompact.value = this.onMap;
  }
  /** Selects a nation from the UI (panel chips); main wires it to the map view. */
  onSelectNation: (id: number) => void = (id) => (this.selected.value = id);
  /** Brings a place into view at a zoom that shows a battle (PLAN 2.14e); main wires it to the map view. */
  onShowBattle: (x: number, y: number, span?: readonly [number, number], fight?: boolean) => void = () => {};
  /** A sea battle's view of its fleets' box (`MapView.showSeaBattle`, PLAN 4.12a). */
  onShowSeaBattle: (x: number, y: number, span: readonly [number, number]) => void = () => {};

  /** Brings the place of an event into view (a click on a row of the ticker, PLAN 3.12c); main wires it to the map view. */
  onShowPlace: (x: number, y: number) => void = () => {};
  /**
   * "Go to country" (PLAN 7.175f): selects the nation and flies to its capital (ROADMAP R176; critic run 80, R80-N2: it
   * selected it alone, the camera where it was).
   */
  onGoToNation: (id: number) => void = (id) => this.onSelectNation(id);
  /**
   * The nation "Go to country" flew to, 0 for none: its panel leaves a strip of map for the capital on a short phone, and
   * no other panel does (R190, critic run 82→83, R83-N2: R186's strip cost every short phone's panel 39 px). Gone once
   * another nation is chosen.
   */
  readonly wentTo = signal(0);
  /** A row of History's place (ROADMAP R141): in the view where the page shows the map; false when it shows none (`MapView.showPlaceClear`). */
  onShowPlaceClear: (x: number, y: number) => boolean = () => false;
  /** The director's camera (ROADMAP R142); main wires it to the map view. */
  readonly director = new Director();
  /** The sea battles going on (PLAN 4.10b): the ticker lists them, a click flies to both fleets. */
  readonly seaBattles = signal<SeaBattleView[]>([]);
  /** A carrier's strikes out of a sea battle (PLAN 7.154a), for the ticker. */
  readonly carrierRaids = signal<CarrierRaidView[]>([]);
  /** Who holds the seas, and how many zones each (PLAN 4.10c), the most first; the sea-control legend. */
  readonly seaHolders = signal<{ id: number; zones: number }[]>([]);
  /** The sea zone under the cursor in the sea-control mode (PLAN 4.10c), null off the sea. */
  readonly seaHover = signal<{ name: string; holder: number } | null>(null);
  /** Who holds the air zones (PLAN 5.10), the most first, and the zone under the cursor: for the legend. */
  readonly airHolders = signal<{ id: number; zones: number }[]>([]);
  readonly airHover = signal<{ holder: number } | null>(null);

  /**
   * To war `war` (a click on its banner, PLAN 2.14e), or to `nation`'s part of it (a click on that side's name, ROADMAP
   * R277): its largest battle, else its front line; a nation with neither, its capital. Nowhere to go: the camera stays.
   */
  toWar(war: number, nation = 0): void {
    // The player's act, a battle found or none: the director's camera handed back at the click (R146).
    this.director.stop();
    void this.sim
      .warPlace(war, nation)
      .then((p) => {
        if (p?.kind === 'capital') this.onShowPlace(p.x, p.y);
        else if (p) this.onShowBattle(p.x, p.y, p.span);
      })
      .catch(() => {
        /* the worker is gone or busy with a load: the camera stays */
      });
  }

  /** The played nation's alerts on the screen (ROADMAP R281). */
  readonly playerAlerts = signal<readonly PlayerAlert[]>([]);
  /**
   * The played nation's end, while the player has not chosen what next (R336b, ADR-1232): its nation and the row that
   * ended it. Keyed by world and nation: the game pauses once at an end (`endsPaused`), and a choice made (`endChosen`)
   * is not undone by a statistics message sent before it.
   */
  readonly ended = signal<{ key: string; nation: number; row: TickerRow | null } | null>(null);
  private readonly endsPaused = new Set<string>();
  private readonly endsChosen = new Set<string>();
  /** An alert's Show: to the player's part of the war it is of, while it lasts; else to its place. */
  showAlert(r: TickerRow): void {
    const s = this.stats.peek();
    const me = s?.player ?? 0;
    const between = s?.wars.find((w) => [r.a, r.b].some((n) => n !== me && (w.attackers.includes(me) ? w.defenders : w.attackers).includes(n)) && (w.attackers.includes(me) || w.defenders.includes(me)));
    if (between && r.kind !== EventKind.CapitalCaptured) this.toWar(between.id, me);
    else this.onShowPlace(r.x, r.y);
  }

  /** To the fight of the formation whose panel is open (PLAN 3.11b): its block and the block of the enemy it faces, both in the view. Out of contact the camera stays. */
  toFight(): void {
    const f = this.formationInfo.value?.fight;
    // A fleet's (PLAN 7.126): the box of its ships and the enemy fleet's, as a sea battle's row frames its pair.
    if (f?.sea) this.onShowSeaBattle(f.x, f.y, [f.span[0] + 2 * SEA_PAIR_MARGIN, f.span[1] + 2 * SEA_PAIR_MARGIN]);
    else if (f) this.onShowBattle(f.x, f.y, f.span, true);
  }

  /**
   * Where the map comes down to for a battle fought by hand (ROADMAP R394): the formation pressed, where its panel
   * stands; the battle's own cell only for another's. The battle's cell is the middle of one side's men, up to a cell
   * and a half from the formation, and the closest view of a phone is 0.02 cells wide: the dive there showed the
   * map off to one side of the formation the player had pressed.
   */
  private diveAt(id: number, x: number, y: number): [number, number] {
    const f = this.formationInfo.value;
    return f && f.id === id ? [f.x, f.y] : [x + 0.5, y + 0.5];
  }

  /**
   * The fight of the formation whose panel is open, fought by hand in the battle diorama (ADR-1281): the game is
   * paused and held so, and the battle as the sim has it now opens over the game's page (`BattleOverlay`). Its
   * result, when the battle is over, goes to the sim as one command; left before its end, nothing comes back and
   * the game decides the battle as it would have. False: the formation is in no land battle.
   */
  async fightInDiorama(id = this.formation.value, atSea = this.formationInfo.value?.fight?.sea === true): Promise<boolean> {
    if (id === 0 || this.diorama.value || this.fightAsked.value !== 0) return false;
    this.fightOver.value = null;
    // The button says so at the press, not when the worker has answered (ROADMAP R407; critic run 101, R101-N3: a
    // running game's worker is in its hour, and the words came up to 0.4 s late).
    this.fightAsked.value = id;
    try {
      return await this.fightAskedFor(id, atSea);
    } finally {
      this.fightAsked.value = 0;
    }
  }
  /** The formation whose "Fight this battle" was pressed and whose battle the worker has not told yet (0: none). */
  readonly fightAsked = signal(0);
  private async fightAskedFor(id: number, atSea: boolean): Promise<boolean> {
    // Paused before the battle is read: the result is of the tick it was read at, and is refused at another.
    const ran = !this.paused.value;
    if (ran) this.togglePause();
    // A fleet's fight is the sea's (ADR-1294): the same overlay on the diorama's sea, and no reckoning of it left to the game.
    if (atSea) {
      const told = await this.sim.gameSeaBattle(id);
      const sea = told?.world ? { ...told, sides: [withFlag(told.sides[0]), withFlag(told.sides[1])] as [GameSeaSide, GameSeaSide] } : told;
      if (!sea) {
        // Left paused, saying so (ROADMAP R383): the press is the player's, the battle ended in the hour it raced.
        this.fightOver.value = { id, tick: this.tick.value };
        return false;
      }
      this.dioramaSummary.value = null;
      this.diorama.value = { formation: id, battle: sea, address: `diorama.html${this.godMode.value ? '?godmode=1' : ''}#sea=${encodeURIComponent(JSON.stringify(sea))}`, result: null, landed: false, arrived: false, leaving: false };
      const [sx, sy] = this.diveAt(id, sea.x, sea.y);
      void this.onDive(sx, sy, true).then(() => this.dioramaLanded(sea));
      return true;
    }
    const read = await this.sim.gameBattle(id);
    // Of 1805 and 1848 each side's flag goes with it (ROADMAP R560): the diorama's page has the tables of 1938.
    const battle = read?.world ? { ...read, sides: [withFlag(read.sides[0]), withFlag(read.sides[1])] as [GameSide, GameSide] } : read;
    if (!battle) {
      // Left paused, the panel saying the battle is over until the player resumes (ROADMAP R383; critic run 100,
      // R100-N4: resumed by itself, the words were gone in 1.7 s).
      this.fightOver.value = { id, tick: this.tick.value };
      return false;
    }
    // The last battle's card goes when another opens, not at a press that opens none (ROADMAP R347).
    this.dioramaSummary.value = null;
    // Beside the game's own page, wherever that is served from; the battle after the `#`, which no server is sent.
    this.diorama.value = { formation: id, battle, address: `diorama.html${this.godMode.value ? '?godmode=1' : ''}#game=${encodeURIComponent(JSON.stringify(battle))}`, result: null, landed: false, arrived: false, leaving: false };
    // The map comes down to the battle first; there clouds close over it and the diorama loads under them (ADR-1317).
    const [bx, by] = this.diveAt(id, battle.x, battle.y);
    void this.onDive(bx, by, false).then(() => this.dioramaLanded(battle));
    return true;
  }
  /** The formation whose "Fight this battle" found the battle over, and the hour (ROADMAP R353): its panel says so in that hour, or while the game stays paused (R383). */
  readonly fightOver = signal<{ id: number; tick: number } | null>(null);
  /** A fleet of the player's has met the enemy and the game paused on it (ADR-1295): the notice, until closed or the game goes on. */
  readonly seaMeet = signal<SeaMeet | null>(null);
  /** The meeting the statistics tell now, and the one whose notice was closed. */
  seaMeetKey = '';
  seaMeetClosed = '';
  closeSeaMeet(): void {
    this.seaMeetClosed = this.seaMeetKey;
    this.seaMeet.value = null;
  }
  /** The notice's "Fight this battle": the fleet's panel opens and its battle is fought by hand. */
  fightSeaMeet(): void {
    const m = this.seaMeet.value;
    if (!m) return;
    this.selectFormation(m.fleet);
    this.closeSeaMeet();
    void this.fightInDiorama(m.fleet, true);
  }
  /** The notice's "Show": the fleet's panel, and the map at the battle. */
  showSeaMeet(): void {
    const m = this.seaMeet.value;
    if (!m) return;
    this.selectFormation(m.fleet);
    this.onShowPlace(m.x, m.y);
  }

  /** The battle being fought in the diorama, over the game's page; `result`: it is over, and who won (0: the player's side). */
  readonly diorama = signal<{ formation: number; battle: GameBattle | GameSeaBattle; address: string; result: { winner: 0 | 1 } | null; landed: boolean; arrived: boolean; leaving: boolean; game?: ReturnType<typeof leftBySide> } | null>(null);
  /** What the last battle fought by hand cost, told over the map once the player is back, until dismissed (ADR-1287). */
  readonly dioramaSummary = signal<BattleSummary | null>(null);
  /** The battle that summary is of. */
  private summaryOf: GameBattle | GameSeaBattle | null = null;
  /** The map's camera to a place, at the zoom where the diorama takes over: done when it is there; main wires it to the map view. */
  onDive: (x: number, y: number, sea: boolean) => Promise<void> = () => Promise.resolve();
  /** The diorama is ready, a ball `home` px wide in its own view (null: it did not say): done when the map's camera is there and no closer; main wires it. */
  onDiveWithin: (home: number | null) => Promise<void> = () => Promise.resolve();
  /**
   * The same battle left to the game, reckoned while the player fights it (ADR-1288): for the end card and the summary.
   * Asked for only once the diorama shows: the worker does nothing else meanwhile, and the map's balls come from it (R395).
   */
  private reckonLeft(id: number, battle: GameBattle): void {
    void this.sim.gameBattleLeft(id).then(
      (left) => {
        if (!left) return;
        const game = leftBySide(battle, left);
        const d = this.diorama.value;
        if (d && d.battle === battle) this.diorama.value = { ...d, game };
        // Reckoned after the result was accepted: the summary has it all the same.
        if (this.summaryOf === battle && this.dioramaSummary.value) this.dioramaSummary.value = { ...this.dioramaSummary.value, game };
      },
      () => {},
    );
  }
  /** The map has come down to the battle: the overlay closes its clouds over it and only then loads the diorama, which holds the page. */
  private dioramaLanded(battle: GameBattle | GameSeaBattle): void {
    const d = this.diorama.value;
    if (d && d.battle === battle && !d.leaving) this.diorama.value = { ...d, landed: true };
  }
  /** The diorama's frame is ready: it shows once the map's camera is where it takes over. */
  async dioramaReady(home: number | null): Promise<void> {
    const battle = this.diorama.value?.battle;
    await this.onDiveWithin(home);
    const d = this.diorama.value;
    if (!d || d.battle !== battle || d.leaving) return;
    this.diorama.value = { ...d, arrived: true };
    if (!('sea' in battle)) this.reckonLeft(d.formation, battle);
  }
  /** The diorama shows now: the map's camera stands, and the width of a ball there, CSS px; main wires it to the map view. */
  onHandover: () => number = () => 0;

  /** What the diorama opens from (ROADMAP R395): the map's ball as large as it is now, and where the enemy stands from the formation pressed. */
  dioramaHandover(): BattleHandover {
    const d = this.diorama.value;
    const f = this.formationInfo.value;
    const facing = d && 'facing' in d.battle && d.battle.facing ? d.battle.facing : d && f && f.id === d.formation && f.fight ? ([f.fight.x - f.x, f.fight.y - f.y] as [number, number]) : null;
    return { ballPx: this.onHandover(), facing };
  }
  /** The map's camera back to where it was before the dive; main wires it to the map view. */
  onRise: () => void = () => {};

  /** The diorama's battle is over: its result to the sim, once, at the tick the battle was read at (the game is held paused). */
  dioramaResult(result: (Parameters<typeof resultCommand>[2] & { winner: 0 | 1 }) | (SeaResult & { sea: true })): void {
    const d = this.diorama.value;
    if (!d || d.result) return;
    // A result of the other kind of battle than the one handed over is none.
    if ('sea' in result !== 'sea' in d.battle) return;
    this.diorama.value = { ...d, result: { winner: result.winner } };
    if ('sea' in result) {
      if (!('sea' in d.battle)) return;
      this.sim.command(seaResultCommand(d.battle, d.formation, result), true);
      // Told on the land's card: a fleet is its row, its ships what it has left, one that breaks off falls back.
      const told = seaSummaryOf(d.battle, result);
      this.dioramaSummary.value = { place: told.place, atSea: { waters: told.waters }, winner: told.winner, sides: told.sides.map((s) => ({ tag: s.tag, name: s.name, before: s.before, left: s.left, formations: s.fleets.map((f) => ({ id: f.id, template: f.template, before: f.before, left: f.left, retreats: f.breaks })) })) };
      this.summaryOf = d.battle;
      this.refreshFormation();
      return;
    }
    if ('sea' in d.battle) return;
    this.sim.command(resultCommand(d.battle, d.formation, result), true);
    this.dioramaSummary.value = { ...summaryOf(d.battle, result), ...(d.game ? { game: d.game } : {}) };
    this.summaryOf = d.battle;
    // The tick is the same one: the panel's figures are asked for again, after the command.
    this.refreshFormation();
  }

  /** The overlay closes: the game is the player's again, paused as it was left. */
  closeDiorama(): void {
    const d = this.diorama.value;
    if (!d || d.leaving) return;
    // Its camera goes up to where it took over from the map (R395), then clouds close over it and part from the
    // map, which goes back to where it was (ADR-1317).
    this.diorama.value = { ...d, leaving: true };
    setTimeout(() => {
      this.onRise();
      setTimeout(() => {
        if (this.diorama.value?.battle === d.battle) this.diorama.value = null;
      }, DIORAMA_FADE_MS);
    }, !d.arrived || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ? 0 : DIORAMA_RISE_MS);
  }

  /** The formation whose panel is open (0 = none; PLAN 2.14b), set by map clicks, and what the sim says of it. */
  readonly formation = signal(0);
  readonly formationInfo = signal<FormationDetail | null>(null);
  private formationAsked = false;
  /**
   * Which formation of that id (PLAN 2.16Ri): the id's count in the first answer. A freed id is
   * given to the next formation made, and the panel is not that one's.
   */
  private formationGeneration: number | undefined;

  /** The open nation's month in parts (PLAN 7.4f34), while its panel's economy tab is open. */
  readonly economy = signal<{ nation: number; tick: number; parts: EconomyBreakdown } | null>(null);
  /** The nation whose economy tab is open (0: none), and the request in flight. */
  private economyNation = 0;
  private economyAsked = false;
  private economyAt = -Infinity;

  /** The economy tab of `nation` is open (0: closed): its parts are asked for, and kept up with the game. */
  watchEconomy(nation: number): void {
    if (nation === this.economyNation) return;
    this.economyNation = nation;
    this.economyAt = -Infinity;
    if (nation === 0) this.economy.value = null;
    this.refreshEconomy();
  }

  /** Asks for the open economy tab's parts again: one request at a time, at most every ECONOMY_MS (a scan of the map's cells in the worker). */
  refreshEconomy(): void {
    const n = this.economyNation;
    if (n === 0 || this.economyAsked) return;
    const tick = this.tick.value;
    if (this.economy.value?.nation === n && this.economy.value.tick === tick) return;
    const now = performance.now();
    if (now - this.economyAt < ECONOMY_MS) return;
    this.economyAsked = true;
    this.economyAt = now;
    void this.sim
      .economy(n)
      .then((parts) => {
        if (this.economyNation === n) this.economy.value = parts ? { nation: n, tick, parts } : null;
      })
      .catch(() => {
        /* the worker is gone or busy with a load: the tab keeps what it has */
      })
      .finally(() => {
        this.economyAsked = false;
      });
  }

  /** Opens the panel of formation `id`; 0 closes it. */
  selectFormation(id: number): void {
    if (id === this.formation.value) return;
    // The panel shown changes: folded when a tap on the map opens it (R393).
    this.panelOpened(id);
    this.formation.value = id;
    this.formationInfo.value = null;
    this.formationGeneration = undefined;
    this.refreshFormation();
  }

  /** Asks the sim for the open formation again (one request at a time). A formation that is gone closes its panel, whether or not another has its id. */
  refreshFormation(): void {
    const id = this.formation.value;
    if (id === 0 || this.formationAsked) return;
    this.formationAsked = true;
    const generation = this.formationGeneration;
    // Whether the answer was for a panel that is no longer the open one.
    let stale = false;
    void this.sim
      .formation(id, generation)
      .then((info) => {
        // Closed, or closed and opened again on the same id, while this was asked.
        stale = this.formation.value !== id || this.formationGeneration !== generation;
        if (stale) return;
        if (info === null) this.formation.value = 0;
        else this.formationGeneration = info.generation;
        this.formationInfo.value = info;
      })
      .catch(() => {
        /* the worker is gone or busy with a load: the panel keeps what it has */
      })
      .finally(() => {
        this.formationAsked = false;
        // Another formation was picked while this one was asked for.
        if (this.formation.value !== 0 && (this.formation.value !== id || stale)) this.refreshFormation();
      });
  }
  /** Statistics ranking (PLAN 1.31b): shown and metric, both persisted. */
  /**
   * The ranking, as the player left it; null: not chosen yet (ROADMAP R94a, ADR-1084). Then it is closed on a desk (it
   * was 8 % of a 1600 × 900 view, open from the start) and folded to its title on a phone, as it was (ADR-760).
   */
  readonly showStats = signal<boolean | null>(null);
  readonly rankMetric = signal<RankList>('land');
  /** Buildable templates of the scenario (PLAN 1.33b), from the worker's map layers. */
  readonly templates = signal<TemplateInfo[]>([]);
  /** The scenario's techs (PLAN 3.1e), from the worker's map layers. */
  readonly techs = signal<TechInfo[]>([]);
  /** Nation panel / war banner data from the worker (PLAN 1.31). */
  readonly stats = signal<NationStats | null>(null);
  /**
   * The historical track's event under the date (`shownEvent`, ROADMAP R64f): read each hour, told only when another
   * event is shown or new stats came, so the root is not drawn again every hour for it (ADR-1243).
   */
  readonly trackShown = computed(() => shownEvent(this.stats.value?.trackNext, this.tick.value));
  /** Whether the map has been drawn, or there is none: in a browser new to its programs they compile first (ROADMAP R510). */
  readonly mapDrawn = signal(false);
  /** Speed and pause as last reported by the worker (snapshots), for tests and diagnostics. */
  readonly worker = signal<{ speed: number | 'max'; paused: boolean } | null>(null);

  private alertsOf = '';

  constructor(
    readonly sim: SimClient,
    readonly startDay: number,
  ) {
    const lvl = load(KEY_LEVEL);
    this.speedLevel.value = lvl === null ? DEFAULT_SPEED_LEVEL : clampSpeedLevel(Number(lvl));
    this.paused.value = load(KEY_PAUSED) === '1';
    const mode = load(KEY_MAP_MODE);
    this.mapMode.value = (MAP_MODES.filter(ofItsTime) as readonly string[]).includes(mode ?? '') ? (mode as MapMode) : 'political';
    sim.onStats((m) => {
      this.stats.value = m;
      this.director.add(m.director);
      // A world loaded or begun since: the alerts were of the one before.
      const before = this.alertsOf === `${m.world}:${m.player}` ? this.playerAlerts.peek() : [];
      this.alertsOf = `${m.world}:${m.player}`;
      const next = nextPlayerAlerts(before, m.alerts ?? [], m.player, m.tick, performance.now());
      if (next !== this.playerAlerts.peek()) this.playerAlerts.value = next;
      this.readEnd(m.player, `${m.world}:${m.player}`, m.dead, m.playerEnd ?? null);
      // A nation that has died is not selected any more (PLAN 2.17e3): its panel is gone, and the
      // legend, the diplomacy colours and the brush were its still. By the statistics that list it
      // dead, not when a Kill is sent: a Kill that is refused keeps its nation and its words.
      const selected = this.selected.peek();
      if (selected !== 0 && m.dead.some((d) => d.id === selected)) this.onSelectNation(0);
    });
    // The words are for the nation whose panel sent the command: a refusal that arrives after
    // the selection has moved on is not shown, and none stays through a change of the selection
    // (PLAN 2.17e2).
    sim.onRefused((reason, base) => {
      // A map tool's (R34d; critic run 37, R37-N3: Breakthrough at peace said nothing, the God tab not open): its
      // words on the tools' bar, whatever panel is open.
      if (this.commandFromTool) this.toolRefusal.value = reason;
      if (this.selected.peek() !== this.commandFor) return;
      this.refusal.value = reason;
      this.refusalBase.value = base;
    });
    // What became of the player's orders (PLAN 4.9c): the newest last, ORDER_NEWS_KEPT at most.
    sim.onLandings((rows) => {
      // A new landing of the player's on a phone: the nation's panel gives way to the bar, which it hides there
      // (ROADMAP R48g; critic run 51, the ADR-854 objection: take control left Japan's panel open, and the bar was not
      // seen after the first order).
      const had = new Set(this.landings.peek().map((r) => r.id));
      const fresh = rows.some((r) => r.state !== 'over' && !had.has(r.id));
      if (fresh && this.selected.peek() !== 0 && typeof window !== 'undefined' && window.matchMedia?.('(max-width: 600px)').matches) this.onSelectNation(0);
      this.landings.value = rows;
    });
    sim.onOrderNews((news) => {
      // Its name as the page knows it now: one lost at sea is gone by the next snapshot (ROADMAP R39b).
      const name = news.name ?? this.nameOf?.(news.id);
      this.addOrderNews({ ...news, ...(name === undefined ? {} : { name }), seq: this.orderSeq++ });
    });
    effect(() => {
      const selected = this.selected.value;
      this.refusal.value = 0;
      // The Territory brush paints for the selected nation. With none it painted nothing, took the
      // map's clicks all the same, and no God tab was open to switch it off (PLAN 2.17e3).
      if (selected === 0 && this.godTool.peek() === 'brush') this.setGodTool(null);
      // The panel that gave way to the graph is forgotten once another nation is chosen (R181, critic run 81, R81-N4:
      // Germany chosen again after Italy had no panel, `relationsOver` still naming it).
      if (selected !== this.relationsOver.peek()) this.relationsOver.value = 0;
      if (selected !== this.wentTo.peek()) this.wentTo.value = 0;
    });
    sim.onMapLayers((m) => {
      this.templates.value = m.templates;
      this.techs.value = m.techs;
      this.setGrounds(m.terrain.data, m.terrainColors);
    });
    sim.onTerrain((data) => this.setGrounds(data, sim.mapLayers?.terrainColors ?? []));
    this.newsOpen.value = load(KEY_NEWS_OPEN) === '1';
    const shown = load(KEY_SHOW_STATS);
    this.showStats.value = shown === '1' ? true : shown === '0' ? false : null;
    const metric = load(KEY_RANK_METRIC);
    if ((RANK_LISTS.filter(ofItsTime) as readonly string[]).includes(metric ?? '')) this.rankMetric.value = metric as RankList;
    // A loaded world's formations are others, whatever their ids and counts (a load does not raise the counts).
    sim.onLoad(() => {
      this.selectFormation(0);
      this.dismissOrderNews();
    });
    sim.onSnapshotReceived((s) => {
      this.tick.value = s.tick;
      // The open formation panel follows the game.
      if (this.formation.value !== 0 && this.formationInfo.value?.tick !== s.tick) this.refreshFormation();
      this.refreshEconomy();
      this.worker.value = { speed: s.speed, paused: s.paused };
    });
  }

  /** The key's grounds from a terrain layer, the map's first or one the editor changed; as it was if it has the same classes. */
  private setGrounds(cells: Uint8Array, colors: readonly number[]): void {
    const rows = groundsOf(cells, colors);
    if (String(rows) !== String(this.grounds.peek())) this.grounds.value = rows;
  }

  /** The date shown, by the day (`day`): its hour is 0. A reader of the hour reads `tick`. */
  date() {
    return dateOfTick(this.startDay, this.day.value * 24);
  }

  /**
   * Sends the speed and pause to the worker: the persisted ones, or a forced paused start's (?paused=1, set at boot), or
   * what the player chose while the world was built (R74a). `held`: a game that is to run does not yet (R510).
   */
  apply(held = false): void {
    this.sim.setSpeed(speedOfLevel(this.speedLevel.value));
    this.sim.setPaused(held || this.paused.value);
  }

  /** The speed was set to another level, the game was paused or went on (R321a: main wires them to the interface's sounds). */
  onSpeedLevel: (level: number) => void = () => {};
  onPaused: (paused: boolean) => void = () => {};
  /** A stamp landed on a card (R460): its thud. */
  onStamp: (() => void) | null = null;

  setSpeedLevel(level: number): void {
    const l = clampSpeedLevel(level);
    const was = this.speedLevel.value;
    this.speedLevel.value = l;
    store(KEY_LEVEL, String(l));
    this.sim.setSpeed(speedOfLevel(l));
    if (l !== was) this.onSpeedLevel(l);
  }

  /** Map editor (PLAN 1.35): open, its settings and a started line's first point. */
  readonly showEditor = signal(false);
  readonly editor = signal<EditorState>({ tool: 'brush', layer: 'nation', nation: 0, terrain: 2, r: 4, mask: 'none', maskTerrain: 2, maskNation: 0, cityName: '', citySize: 2, template: -1 });
  readonly lineStart = signal<[number, number] | null>(null);
  /** The map mode to go back to when the editor's terrain layer is left (PLAN 7.4f5). */
  private modeBeforeTerrain: MapMode = 'political';

  /** Settings panel (PLAN 1.39a). */
  readonly showSettings = signal(false);

  toggleSettings(): void {
    if (!this.showSettings.value) this.closeCentre('settings');
    this.showSettings.value = !this.showSettings.value;
  }

  /**
   * Escape (PLAN 7.4f1, the critic's N7): closes one thing a press, the nearest first: an armed God
   * tool, a top-centre panel, the nuclear alert, the formation's panel, the nation's panel, the time-lapse.
   * False when nothing was open.
   */
  escape(): boolean {
    if (this.godTool.value !== null) this.setGodTool(null);
    else if (this.showEditor.value || this.showCharts.value || this.showHistory.value || this.showRelations.value || this.showSettings.value) {
      this.closeCentre('none');
      this.lineStart.value = null;
    } else if (this.nukeAlerts.value.length > 0) this.nukeAlerts.value = this.nukeAlerts.value.slice(0, -1);
    else if (this.formation.value !== 0) this.selectFormation(0);
    else if (this.selected.value !== 0) this.onSelectNation(0);
    // The time-lapse's plate (R149, critic run 76's R76-N2), after what was opened over it.
    else if (this.timeLapse.value) this.closeTimeLapse();
    else return false;
    return true;
  }

  /** Opening one top-centre panel (editor, charts, history, relations, settings) closes the others. */
  private closeCentre(except: 'editor' | 'charts' | 'history' | 'relations' | 'settings' | 'none'): void {
    if (except !== 'editor') this.showEditor.value = false;
    if (except !== 'charts') this.showCharts.value = false;
    if (except !== 'history') this.showHistory.value = false;
    if (except !== 'relations') this.showRelations.value = false;
    if (except !== 'settings') this.showSettings.value = false;
  }

  toggleEditor(): void {
    if (!this.showEditor.value) this.closeCentre('editor');
    this.showEditor.value = !this.showEditor.value;
    this.lineStart.value = null;
    // Paint with the selected nation by default.
    if (this.showEditor.value && this.editor.value.nation === 0) this.editor.value = { ...this.editor.value, nation: this.selected.value, maskNation: this.selected.value };
  }

  setEditor(s: EditorState): void {
    // The layer painted is the one shown (PLAN 7.4f5, the critic's N12): the terrain layer shows
    // the terrain mode, and the nation layer the mode it had before, political if none.
    if (s.layer !== this.editor.value.layer) {
      if (s.layer === 'terrain') {
        if (this.mapMode.value !== 'terrain') this.modeBeforeTerrain = this.mapMode.value;
        this.setMapMode('terrain');
      } else if (this.mapMode.value === 'terrain') this.setMapMode(this.modeBeforeTerrain);
    }
    if (s.tool !== this.editor.value.tool) this.lineStart.value = null;
    // A refusal's words are of the nation it was for (PLAN 7.24b: the nearest base of its).
    if (s.nation !== this.editor.value.nation) this.refusal.value = 0;
    this.editor.value = s;
  }

  /**
   * A map click while the editor is open: paints (a line needs two clicks) or applies a scenario
   * tool at the clicked cell (`city` is the nearest city row, `province` the clicked province).
   */
  editorClick(x: number, y: number, city = 0, province = 0): boolean {
    if (!this.showEditor.value) return false;
    const s = this.editor.value;
    switch (s.tool) {
      case 'city':
        if (s.cityName.trim() !== '') this.command({ kind: 'spawnCity', x: x + 0.5, y: y + 0.5, name: s.cityName, size: s.citySize });
        return true;
      case 'removeCity':
        if (city !== 0) this.command({ kind: 'removeCity', city });
        return true;
      case 'capital':
        if (city !== 0 && s.nation !== 0) this.command({ kind: 'setCapital', nation: s.nation, city });
        return true;
      case 'core':
      case 'uncore':
        if (province !== 0 && s.nation !== 0) this.command({ kind: 'setCore', province, nation: s.nation, on: s.tool === 'core' });
        return true;
      case 'fleet':
      case 'wing':
        // The editor's forces (PLAN 7.13a): of its nation, at the water or the airbase by the click.
        if (s.nation !== 0 && s.template >= 0) this.command({ kind: s.tool === 'fleet' ? 'spawnFleet' : 'spawnWing', nation: s.nation, x: x + 0.5, y: y + 0.5, template: s.template });
        return true;
      default:
        break;
    }
    const cx = x + 0.5;
    const cy = y + 0.5;
    if (s.tool === 'line' && !this.lineStart.value) {
      this.lineStart.value = [cx, cy];
      return true;
    }
    const [x0, y0] = s.tool === 'line' ? this.lineStart.value! : [cx, cy];
    this.editPaint(s.tool as 'brush' | 'line' | 'bucket', x0, y0, cx, cy);
    this.lineStart.value = null;
    return true;
  }

  /** Paints with the editor's layer, value, radius and mask; `stroke` joins a dragged stroke. */
  private editPaint(tool: 'brush' | 'line' | 'bucket', x: number, y: number, x2: number, y2: number, stroke?: 'start' | 'more'): void {
    const s = this.editor.value;
    const mask = s.mask === 'none' ? null : { kind: s.mask, value: s.mask === 'terrain' ? s.maskTerrain : s.maskNation };
    this.command({ kind: 'editPaint', layer: s.layer, tool, x, y, x2, y2, r: s.r, value: s.layer === 'nation' ? s.nation : s.terrain, mask, ...(stroke ? { stroke } : {}) });
  }

  /**
   * Painting by dragging (PLAN 1.44): the tool that paints on a primary-button drag, or null.
   * While the editor is open that is its brush or its line (its other tools are click tools,
   * and the editor takes the map's clicks before God Mode does); otherwise the God Mode
   * territory brush, when a nation is selected to paint for (PLAN 1.44b). The map view asks
   * this, and the camera leaves that button to the tool.
   */
  dragTool(): 'brush' | 'line' | 'god' | null {
    if (this.showEditor.value) {
      const tool = this.editor.value.tool;
      return tool === 'brush' || tool === 'line' ? tool : null;
    }
    return this.godTool.value === 'brush' && this.selected.value !== 0 ? 'god' : null;
  }

  /** Where the drag is: its tool, and the last point (brushes) or the press (line), in world cells. */
  private drag: { tool: 'brush' | 'line' | 'god'; x: number; y: number } | null = null;

  /**
   * The God Mode territory brush (PLAN 2.17b): the editor's nation paint for the selected nation,
   * owner and controller together, so the land is the nation's and not land it occupies. A
   * dragged stroke is one step of the editor's undo history.
   */
  private godPaint(tool: 'brush' | 'line', x: number, y: number, x2: number, y2: number, stroke: 'start' | 'more'): void {
    this.command({ kind: 'editPaint', layer: 'nation', tool, x, y, x2, y2, r: BRUSH_RADIUS, value: this.selected.value, mask: null, stroke }, stroke === 'start' ? 'act' : 'more');
  }

  /** A press at world (x, y): a brush stamps and opens a stroke; the line waits for the release. */
  dragStart(x: number, y: number): void {
    const tool = this.dragTool();
    if (!tool) return;
    this.drag = { tool, x, y };
    if (tool === 'brush') this.editPaint('brush', x, y, x, y, 'start');
    else if (tool === 'god') this.godPaint('brush', x, y, x, y, 'start');
  }

  /** The pointer entered another cell: a brush paints the way there, as part of its stroke. */
  dragMove(x: number, y: number): void {
    const d = this.drag;
    if (!d || d.tool === 'line') return;
    if (d.tool === 'brush') this.editPaint('line', d.x, d.y, x, y, 'more');
    else this.godPaint('line', d.x, d.y, x, y, 'more');
    d.x = x;
    d.y = y;
  }

  /**
   * The release. A line dragged to another cell is painted from the press to the release;
   * released in the cell of the press, it is a click of the two-click line.
   */
  dragEnd(x: number, y: number): void {
    const d = this.drag;
    this.drag = null;
    if (d?.tool !== 'line') return;
    if (Math.floor(d.x) === Math.floor(x) && Math.floor(d.y) === Math.floor(y)) {
      this.editorClick(Math.floor(x), Math.floor(y));
      return;
    }
    this.editPaint('line', d.x, d.y, x, y);
    this.lineStart.value = null;
  }

  /** The drag was taken away (a second finger): what a brush painted stays, a line is not drawn. */
  dragCancel(): void {
    this.drag = null;
  }

  /** Statistics charts panel (PLAN 1.34b). */
  readonly showCharts = signal(false);

  toggleCharts(): void {
    if (!this.showCharts.value) this.closeCentre('charts');
    this.showCharts.value = !this.showCharts.value;
  }

  /** History log panel (PLAN 1.34a). */
  readonly showHistory = signal(false);

  toggleHistory(): void {
    if (!this.showHistory.value) this.closeCentre('history');
    this.showHistory.value = !this.showHistory.value;
  }

  /**
   * The borders' time-lapse (ROADMAP R143b): its player while open, null otherwise; `lapseStep` the step on show (a
   * signal for the bar). Opened from History: the game pauses, History closes, the map plays the record.
   */
  readonly timeLapse = signal<TimeLapsePlayer | null>(null);
  readonly lapseStep = signal(0);
  /** Whether the open time-lapse plays (its button and Space, R149). */
  readonly lapsePlaying = signal(false);
  /** Shows a time-lapse's map on the view, or the game's again (null); main wires it to the map view. */
  onTimeLapseMap: (map: Uint16Array | null, colors?: Uint32Array) => void = () => {};

  async openTimeLapse(): Promise<void> {
    if (!this.paused.value) this.togglePause();
    if (this.showHistory.value) this.showHistory.value = false;
    const data = await this.sim.timeLapse();
    // Resumed while the plate loaded (ROADMAP R362, critic run 98's R98-N2: the world ran 126 hours under it): the
    // resume wins, as it closes an open plate.
    if (!this.paused.value) return;
    const player = new TimeLapsePlayer(data);
    player.seek(player.steps);
    this.timeLapse.value = player;
    this.lapseStep.value = player.step;
    this.onTimeLapseMap(player.map, player.data.colors);
  }

  /** To step `i` of the open time-lapse (0 the start). */
  seekTimeLapse(i: number): void {
    const p = this.timeLapse.value;
    if (!p || !p.seek(i)) return;
    this.lapseStep.value = p.step;
    this.onTimeLapseMap(p.map);
  }

  closeTimeLapse(): void {
    if (!this.timeLapse.value) return;
    this.timeLapse.value = null;
    this.lapsePlaying.value = false;
    this.onTimeLapseMap(null);
  }

  /** The relations graph (ROADMAP R1, ADR-806). */
  readonly showRelations = signal(false);

  /**
   * The nation whose panel was open as the graph opened, 0 for none (R175, critic run 80, R80-N1: on a phone Relations
   * stood under it, 45 of 81 of the graph's points covered): on a phone that panel gives way to the graph until a nation
   * is chosen (in the graph, or another), or the graph closes.
   */
  readonly relationsOver = signal(0);

  toggleRelations(): void {
    if (!this.showRelations.value) this.closeCentre('relations');
    this.showRelations.value = !this.showRelations.value;
    this.relationsOver.value = this.showRelations.value ? this.selected.value : 0;
  }

  /**
   * The news on a desk (ROADMAP R94b, ADR-1085): the latest event alone until opened (the earlier ones were 2.9 % of a
   * 1600 × 900 view with a year's news), and kept as the player left it.
   */
  readonly newsOpen = signal(false);

  toggleNews(): void {
    this.newsOpen.value = !this.newsOpen.value;
    store(KEY_NEWS_OPEN, this.newsOpen.value ? '1' : '0');
  }

  /** Opens or closes the ranking; `shown`: whether it is shown now (not chosen yet, that is the layout's to say). */
  toggleStats(shown: boolean = this.showStats.value ?? false): void {
    this.showStats.value = !shown;
    store(KEY_SHOW_STATS, this.showStats.value ? '1' : '0');
  }

  setRankMetric(m: RankList): void {
    this.rankMetric.value = m;
    store(KEY_RANK_METRIC, m);
  }

  setMapMode(mode: MapMode): void {
    this.mapMode.value = mode;
    store(KEY_MAP_MODE, mode);
    this.onMapMode(mode);
  }

  /** God Mode (PLAN 1.32b): the God tab in the nation panel and map tools. */
  readonly godMode = signal(false);
  /** Active God map tool and, for a breakthrough, its first point. */
  readonly godTool = signal<GodTool | null>(null);
  /** How many provinces the Spawn nation tool's nation starts with (PLAN 7.4f26, AoC's initial size). */
  readonly spawnSize = signal(5);
  /** The Nuke tool's size (PLAN 7.16a): a thermonuclear bomb, or a fission one. */
  readonly nukeThermonuclear = signal(false);
  private battleStart: [number, number] | null = null;

  toggleGod(): void {
    this.godMode.value = !this.godMode.value;
    if (!this.godMode.value) this.setGodTool(null);
    // The editor sends its commands this way too: none of its refusals is the God tab's.
    this.refusal.value = 0;
  }

  /** Why the sim did not carry out the last command sent from here (`Refusal`; 0 = it did; PLAN 2.17a). */
  readonly refusal = signal(0);
  /** With a wing of the editor refused for want of an airbase (PLAN 7.24b): the nearest of its nation's with room, null for none. */
  readonly refusalBase = signal<RefusedBase | null | undefined>(undefined);
  /** What became of the player's orders of formations, the newest last (PLAN 4.9c; `seq` numbers them). */
  readonly orderNews = signal<(OrderNews & { seq: number })[]>([]);
  /** Each formation's newest order news, for its panel: kept whatever the ticker's rows drop (ROADMAP R57c). */
  readonly lastOrderNews = signal(new Map<number, OrderNews & { seq: number }>());
  private addOrderNews(n: OrderNews & { seq: number }): void {
    this.orderNews.value = keepOrderNews([...this.orderNews.peek(), n]);
    this.lastOrderNews.value = withLastNews(this.lastOrderNews.peek(), n);
  }
  /** The player's landings in rows (ROADMAP R47a): those under way, and those over for a day with their outcome. */
  readonly landings = signal<LandingRow[]>([]);
  /** A formation's name as the map last drew it (set by the game; ROADMAP R39b: a notice keeps it). */
  nameOf: ((id: number) => string | undefined) | undefined;
  private orderSeq = 0;
  /**
   * For each formation ordered from here, the `seq` the next order news was to take when its last
   * order was sent (ROADMAP R24c, critic run 36, R36-N1): a refusal before it is older than an order
   * given since, and its notice goes, even for an order to the same place.
   */
  readonly orderedAt = signal(new Map<number, number>());
  /** Forgets the order news (a click on one, a new game). */
  dismissOrderNews(seq?: number): void {
    this.orderNews.value = seq === undefined ? [] : this.orderNews.peek().filter((n) => n.seq !== seq);
    this.lastOrderNews.value = withoutNews(this.lastOrderNews.peek(), seq);
  }
  /** The selection when the last command was sent: a refusal is shown to that nation's panel only. */
  private commandFor = 0;
  /** Why the sim did not carry out the last command a map tool's click sent (R34d; 0: it did, or none sent since). */
  readonly toolRefusal = signal(0);
  /** Whether the last command was sent by a map tool's click (`pick`). */
  private commandFromTool = false;
  private picking = false;

  /**
   * Issues a command, applied at once (also while paused). `god`: a God Mode act (ROADMAP R81b): 'act' begins one, the
   * world saved before it for the bar's Undo; 'more' goes on with the one begun (a dragged stroke of the brush).
   * Anything else (a player's order, an edit, a nation taken) is no act, and leaves nothing to undo.
   */
  command(cmd: Command, god?: 'act' | 'more'): void {
    this.refusal.value = 0;
    this.toolRefusal.value = 0;
    this.commandFromTool = this.picking;
    this.commandFor = this.selected.peek();
    if (cmd.kind === 'moveFormation' || cmd.kind === 'paradrop') this.orderedAt.value = new Map(this.orderedAt.peek()).set(cmd.id, this.orderSeq);
    if (god === 'act') this.actSeq++;
    if (god) this.undone.value = null;
    this.sim.command(cmd, true, god ? this.actSeq : undefined);
  }

  /** The God Mode acts begun (R81b): each one's id, so the worker saves once for a dragged stroke. */
  private actSeq = 0;
  /** The date the last Undo went back to, said on the God Mode bar until the next act (R81b); null: none. */
  readonly undone = signal<number | null>(null);

  /** Undoes the last God Mode act (R81b): the world as it was before it; what was told of the world since goes. */
  undoGod(tick: number): void {
    this.dismissOrderNews();
    this.refusal.value = 0;
    this.toolRefusal.value = 0;
    this.battleStart = null;
    void this.sim.undo().then(() => {
      this.undone.value = tick;
    });
  }

  /**
   * One click's orders of the selection, applied together at once (ROADMAP R29a; critic run 40,
   * R40-B2): one at a time, a whole landing re-clicked told all but the last "the rest keep the old
   * landing", and each order chose transports while the rest still held the landing's.
   */
  /** A landing's cancel from its row (ROADMAP R48a): its divisions' orders are the worker's; each counts as ordered now. */
  cancelLanding(row: LandingRow): void {
    const at = new Map(this.orderedAt.peek());
    for (const d of row.divisions) at.set(d.id, this.orderSeq);
    this.orderedAt.value = at;
    this.sim.cancelLanding(row.id);
  }

  commands(cmds: Command[]): void {
    if (cmds.length === 0) return;
    this.refusal.value = 0;
    this.toolRefusal.value = 0;
    this.commandFromTool = false;
    this.commandFor = this.selected.peek();
    const at = new Map(this.orderedAt.peek());
    for (const cmd of cmds) if (cmd.kind === 'moveFormation' || cmd.kind === 'paradrop') at.set(cmd.id, this.orderSeq);
    this.orderedAt.value = at;
    this.sim.commands(cmds, true);
  }

  /**
   * Told when a click orders divisions all of which already have the landing it is for (ROADMAP R34j; critic run 36,
   * R36-N3: the re-click was taken in silence, the panel unchanged): an order's news, "the order changes nothing".
   * Asked of the sim before the orders are sent (`overSea`, read-only), so it reads the landings they had.
   */
  tellSameLanding(ids: readonly number[], x: number, y: number, nation: number): void {
    if (ids.length === 0) return;
    void this.sim.overSea([...ids], x, y).then((h) => {
      if (h.how !== 1 || !h.same || h.marks.length !== 1) return;
      const id = ids[0]!;
      const name = this.nameOf?.(id);
      const news: OrderNews = { kind: 'sameLanding', id, nation, reason: ids.length, x, y, tick: this.tick.peek() };
      this.addOrderNews({ ...news, ...(name === undefined ? {} : { name }), seq: this.orderSeq++ });
    });
  }

  /** Begins the Halve's art on the map (`MapView.startHalving`); returns the ms until its fingers snap (0: no art). Main wires it. */
  onHalve: (() => number) | null = null;
  private halving = false;
  /**
   * God Mode's Halve (ROADMAP R429): the hand comes up, and at the snap of its fingers the command goes: half of the
   * world's people and of every formation. The tool is put away; a second press while the hand is up is nothing.
   */
  halve(): void {
    this.godTool.value = null;
    if (this.halving) return;
    const go = (): void => {
      this.halving = false;
      this.command({ kind: 'godHalve' }, 'act');
    };
    const wait = this.onHalve?.() ?? 0;
    if (wait <= 0) return go();
    this.halving = true;
    setTimeout(go, wait);
  }

  setGodTool(tool: GodTool | null): void {
    this.toolRefusal.value = 0;
    this.godTool.value = this.godTool.value === tool ? null : tool;
    this.battleStart = null;
  }

  /**
   * A map click while a God tool is active (cell x, y; its province). Returns true when the
   * tool used the click (the map then does not select).
   */
  pick(x: number, y: number, province: number, city = 0, troops: readonly number[] = []): boolean {
    this.picking = true;
    try {
      return this.pickTool(x, y, province, city, troops);
    } finally {
      this.picking = false;
    }
  }

  private pickTool(x: number, y: number, province: number, city: number, troops: readonly number[]): boolean {
    const tool = this.godTool.value;
    const nation = this.selected.value;
    if (!tool) return false;
    if (tool === 'move') {
      // Set down (ROADMAP R289): the selection stands at the cell clicked, one act; with none selected the tool waits.
      if (troops.length === 0) return true;
      this.command({ kind: 'godMove', ids: [...troops].sort((a, b) => a - b), x: x + 0.5, y: y + 0.5 }, 'act');
      this.godTool.value = null;
      return true;
    }
    if (tool === 'city') {
      // A city founded in the game (PLAN 7.4f18, AoC's God panel): a town at the cell clicked,
      // on the land of whoever holds it; the tool stays for the next one.
      this.command({ kind: 'spawnCity', x: x + 0.5, y: y + 0.5, name: t('god.newCityName'), size: 2 }, 'act');
      return true;
    }
    if (tool === 'raze') {
      // The city by the click (within two cells) is razed; the tool stays.
      if (city !== 0) this.command({ kind: 'removeCity', city }, 'act');
      return true;
    }
    if (tool === 'nation') {
      // A nation set down (PLAN 7.4f26): the province clicked and the nearest of its holder's,
      // the size chosen in all; the tool stays for the next one, as Found city's.
      if (province > 0) this.command({ kind: 'spawnNation', province, size: this.spawnSize.value }, 'act');
      return true;
    }
    if (tool === 'revolt') {
      if (province > 0) this.command({ kind: 'spawnRevolt', province }, 'act');
      this.godTool.value = null;
    } else if (tool === 'nuke') {
      // God Mode's strike (PLAN 6.6a): a bomb at the cell clicked, at once.
      this.command({ kind: 'godNuke', x: x + 0.5, y: y + 0.5, thermonuclear: this.nukeThermonuclear.peek() }, 'act');
      this.godTool.value = null;
    } else if (tool === 'pancake') {
      // God Mode's giant pancake (ROADMAP R423): it comes down at the cell clicked; one at a time, said when refused.
      this.command({ kind: 'godPancake', x: x + 0.5, y: y + 0.5 }, 'act');
      this.godTool.value = null;
    } else if (tool === 'battle') {
      if (!this.battleStart) {
        this.battleStart = [x, y];
        return true;
      }
      if (nation !== 0) this.command({ kind: 'forceBreakthrough', nation, x: this.battleStart[0], y: this.battleStart[1], toX: x, toY: y }, 'act');
      this.battleStart = null;
      this.godTool.value = null;
    }
    // The territory brush paints through the drag path (`dragStart`, PLAN 1.44b) and stays
    // active. Its click arrives here only with no nation selected: nothing to paint for.
    return true;
  }

  /** The played nation's end from a statistics message (`ended`): shown, and the game paused the first time. */
  private readEnd(player: number, key: string, dead: readonly { id: number }[], row: TickerRow | null): void {
    const over = player !== 0 && dead.some((d) => d.id === player) && !this.endsChosen.has(key);
    if (!over) {
      if (this.ended.peek() !== null) this.ended.value = null;
      return;
    }
    const was = this.ended.peek();
    if (!was || was.key !== key || was.row?.i !== row?.i) this.ended.value = { key, nation: player, row };
    if (!this.endsPaused.has(key)) {
      this.endsPaused.add(key);
      if (!this.paused.peek()) this.togglePause();
    }
  }

  /** The player chose what next at its nation's end (`ended`): the screen goes, and does not come back for that end. */
  endChosen(): void {
    const e = this.ended.peek();
    if (!e) return;
    this.endsChosen.add(e.key);
    this.ended.value = null;
  }

  togglePause(): void {
    // A battle of the diorama's is fought in one hour of the game's: the game waits (ADR-1281).
    if (this.diorama.value && this.paused.value) return;
    // Resumed under the time-lapse, the plate closes: the game ran beneath a past month's map with its news hidden (R158,
    // critic run 77: 96 hours in 4 s).
    if (this.paused.value && this.timeLapse.value) this.closeTimeLapse();
    this.paused.value = !this.paused.value;
    // Resumed: "This battle is over" has been read (ROADMAP R383).
    if (!this.paused.value) this.fightOver.value = null;
    store(KEY_PAUSED, this.paused.value ? '1' : '0');
    this.sim.setPaused(this.paused.value);
    this.onPaused(this.paused.value);
  }

  /** Space = pause, `,` = slower, `.` = faster. Ignored while typing in a form field. */
  installKeys(target: Window): void {
    // A battle on its way to the diorama, or in it, has the page: no key reaches the map, its panels or the clock
    // under the clouds (ROADMAP R408; critic run 101, R101-N4: Escape closed the formation's panel behind them and the
    // battle still came). Under the clouds Escape leaves, as their button does. First, and in the capture: before
    // every other listener of the window. The key's own doing (a focused button's Enter, Tab) is left alone.
    target.addEventListener(
      'keydown',
      (e) => {
        const d = this.diorama.value;
        if (!d && this.fightAsked.value === 0) return;
        e.stopImmediatePropagation();
        if (e.key === 'Escape' && d && !d.arrived && !e.repeat) this.closeDiorama();
      },
      { capture: true },
    );
    target.addEventListener('keydown', (e) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        // A key held is one press (R322): its repeats would pause and resume at the keyboard's rate. The speed's
        // keys do repeat, to run along the range.
        if (e.repeat) return;
        // While the time-lapse is open, Space plays and pauses it, not the game under it (R149, R76-N2).
        if (this.timeLapse.value) this.lapsePlaying.value = !this.lapsePlaying.value;
        else this.togglePause();
      } else if (e.code === 'Period') this.setSpeedLevel(this.speedLevel.value + 1);
      else if (e.code === 'Comma') this.setSpeedLevel(this.speedLevel.value - 1);
    });
  }
}

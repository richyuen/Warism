/**
 * The game map view: consumes sim snapshots (dirty tiles → id textures, nations → palette,
 * formations → instanced markers) and renders every animation frame with GPU interpolation
 * between the previous and current tick.
 */
import { drawTaking, takerOf } from '../render/fx/taking';
import { CityLabelLayer, NAME_CLEAR_PX, type CityPoint, type LabelMemory, type NameObstacle } from '../render/labels/cityLabels';
import { LABEL_STRIDE } from '../shared/nationLabels';
import { FlagStore } from './flagStore';
import type { LandingMark } from '../shared/protocol';
import { shotSound, type ActSound, type BattleHeard, type BattleVoice } from '../shared/sound';
import { drawCorridors, type CorridorMark } from '../render/fx/corridors';
import { drawHolds, type HoldMark } from '../render/fx/holds';
import { changedCells, ControlFlashes } from '../render/fx/flashes';
import { arrowFill, drawMoveArrows, groupMarches, ownSideLength, wayStart, type DrawnArrow, type March } from '../render/units/moveArrows';
import { AT_REST, drawLandingMark, drawMarkers, drawOrderArrows, drawVoyages, idsAt, MARKER_H, MARKER_W, markerMorph, MORPH_MS, orderLine, orderShown, strengthText, T1_MAX_M, T1_MIN_M, type MarkerInput, type MarkerMorph, type OrderArrow, type OrderViewer, type PlacedMarker } from '../render/units/markers';
import { type Box, type CommanderMark, type CommanderPlate, drawPins, drawPlates, drawRiders, layoutPlates, PLATE_FONT, plateAt } from '../render/units/commanderPlates';
import { BATTLE_TAG_M, drawTags, followTags, layoutTags, type PlacedTag, type TagInput, type TagObstacle } from '../render/units/tags';
import { MarkerStacks, STACK_RULE_TIGHT, type StackItem } from '../render/units/markerStacks';
import { COUNTER_SCALE, CounterLayer, counterNation, heroScaleAt, type CounterSource, type HeroCounter, quietAlphaAt } from '../render/units/counters';
import { drawSeaBattles } from '../render/units/seaBattles';
import { drawSieges, type SiegeMark } from '../render/units/sieges';
import { FlagAtlas, NO_FLAG_SLOT } from '../render/units/flagAtlas';
import { BallState, HERO_BIT, HERO_SCALE, HeroPass, HURT_SHIFT, hurtLevel, LIES_BIT } from '../render/units/ballShader';
import { heroKindOf, heroSideCanvas, heroTopCanvas, topMuzzle, topRing } from '../render/units/heroArt';
import { HeroLayer, heroSideBox, heroSideMuzzle, heroTopHalf, heroTopMuzzle, heroTopTint, type HeroSprite, type HeroTop } from '../render/units/heroLayer';
import { DeadBalls } from '../render/units/deadBalls';
import { airFxSize, drawSorties, type PlacedSortie } from '../render/units/sorties';
import { AirFx, airSoundOf } from '../render/fx/air';
import { NukeFx } from '../render/fx/nuke';
import { TierHandover } from '../render/units/handover';
import { smallShare, spriteAlpha } from '../render/units/elementSprite';
import { figureCells, figureCount, figureOffsets, firingFigure, fitScales, shownSide, T3_MAX_M, type FiringFigure } from '../render/units/individuals';
import { FireFx } from '../render/fx/fire';
import { HullFx } from '../render/fx/hulls';
import { WreckFx } from '../render/fx/wrecks';
import { drawHalving, HALVING_MS, SNAP_MS, type HalvingShown } from '../render/fx/halving';
import { drawPancake, drawPancakeReach, DROP_MS, FLAT, JUMP, SINK, STRIDE_KM, WALK, type PancakeShown, type PancakeView, type ReachShown } from '../render/fx/pancake';
import { drawRuins, type Ruin } from '../render/fx/ruins';
import { FADE_MS, progress, running, smooth, SwitchBank, TimedSwitch, ZOOM_HYSTERESIS } from '../render/timing';
import { DIRECTOR_VIEW_MAX_KM, DIRECTOR_VIEW_MAX_M_PX, type Fight } from './director';
import { BLOCK_STRIDE, NO_HEALTH, FormationFlag, marching, tierOf, type SnapshotElements, type Subscription, type TemplateInfo } from '../shared/protocol';
import { fingerKeepsBox, SUBSCRIPTION_PAD, TOUCH_SUBSCRIPTION_PAD, viewSubscription } from './subscription';
import { PerfMeter, PerfSweep, perfSweepWanted, perfWanted, type PerfSkip } from './perfMeter';
import { battleViewM, SEA_VIEW_MAX_M } from './battleView';

/** Flags are drawn at capitals from this zoom (`zoomOf`), at this size (PLAN 1.37b). */
/** At Max (R53p): a gap between snapshots is taken as at most this (a stall is not the pace); and a new gap's weight. */
const MAX_GAP_CAP_MS = 1000;
const MAX_GAP_WEIGHT = 0.25;
/** The page's lasting boxes a city's or a nation's name keeps clear of (ROADMAP R110): the war banners. Not the bars: a name under one is not seen whether it gives way or not, and the bottom bar's height changes with God Mode's tools (the spec godUndoPicture1938). */
const NAME_COVER_SELECTOR = '.war-banner, .war-more';
const FLAG_MIN_SCALE = 3;
const FLAG_PX_W = 24;
const FLAG_PX_H = 16;
/** A flag that makes way for a counter stands this many px above it (frame included), and takes this long to move. */
const FLAG_CLEAR_PX = 3;
const FLAG_MOVE_MS = 150;
/** Further than this above its usual place a flag no longer reads as its capital's: it is left out. */
const FLAG_MAX_RISE = 40;
import { drawNationLabels, fadeNationLabels, GlyphSprites, landInk, layoutNationLabels, movedNationLabels, type NameInk, PHONE_GLYPHS_A_FRAME, type Measure, type NameCover, type PlacedNationLabel } from '../render/labels/nationLabels';
import { fullName, t, type MessageKey } from '../ui/i18n';
import { DEFAULT_UNIT_LOOK, Frame, isFootFrame, isShipFrame, shownFrame, smallFrameOf, turretOf, type UnitLook, type Worn, wornBy, wornOf } from '../shared/unitLooks';
import { landColor, modeColor, ownColours, type MapMode, type Relation } from '../shared/mapModes';
import { CORRIDOR_STRIDE, NATION_STRIDE, NationField, RAID_STRIDE, SEA_STRIDE, SIEGE_STRIDE, VOYAGE_STRIDE, type FortInfo, type FortMark, type Snapshot, type SnapshotCommander } from '../shared/protocol';
import { SEAM_MARGIN, cellOfPoint, itemOffsets, minScale, screenToWorld, worldToScreen, wrapOffsets, type Camera, type MapGeometry } from '../render/camera';
import { groundShareAt, groundWarp } from '../render/map/ground';
import { GROUND_CAP, GroundInstances } from '../render/map/GroundInstances';
import { MapRenderer } from '../render/map/MapRenderer';
import { coastBit, coastMask, nearestSure, type CoastMask } from '../shared/landMask';
import { drawRoads, RoadNet, ROAD_FLOATS } from '../render/fx/roads';
import { cityIndex, groundCap, scatter, SCATTER_STRIDE, type Scatter, type ScatterWorld } from '../render/map/scatter';
import { ATLAS_FRAMES, drawUnitAtlas, shipHullShare } from '../render/units/atlas';
import { marchFraction, PROXY_STRIDE, ProxyRenderer } from '../render/units/ProxyRenderer';
import { appendTurrets, TurretAims } from '../render/units/turrets';
import { SLOT_GAP_CELLS, shipElementMinPx, shipFrameMinPx, shipSideCells } from '../render/units/ships';
import { appendWakes } from '../render/units/wakes';
import { contactLines, drawContactLines, type ContactForm, type ContactLine } from '../render/units/contactLines';
import { drawEnemyPointers, enemyPointers, POINTER_FONT, type EnemyPointer, type PointerSource } from '../render/units/enemyPointers';
import { lightGroundBlend, SEA_COLOR, spriteTint, SpriteTints, terrainLuma } from '../render/units/tint';
import { hash2 } from '../render/hash';
import { CameraController } from './input/CameraController';
import { handoverBallPx } from '../shared/battleHandover';
import { BALL_R } from '../render/units/ballShader';
import type { MapLayers, SimClient } from './simClient';
import { setSizeScale, sizeScale, zoomOf } from '../render/sizeScale';
import { loadMapFonts, NAME_FONT, NAME_WEIGHT } from '../render/labels/fonts';
import type { FortHover, MapHover } from '../ui/mapHover';
import { drawsAsPhone } from '../ui/usePhone';

/**
 * A tool that paints on a primary-button drag (PLAN 1.44). Positions are world cells, fractional,
 * with x not wrapped. While `active()`, a press calls `start`, every further cell the pointer
 * enters `move`, and the release `end` (`cancel` when the drag is taken away: a second finger, a
 * lost pointer); the camera does not pan on that button meanwhile.
 */
/** A copy of a snapshot's element section that outlives the snapshot's buffers. */
function copyElements(e: SnapshotElements): SnapshotElements {
  const n = e.count;
  return {
    count: n,
    id: e.id.slice(0, n),
    formation: e.formation.slice(0, n),
    nation: e.nation.slice(0, n),
    frame: e.frame.slice(0, n),
    strength: e.strength.slice(0, n),
    size: e.size.slice(0, n),
    x: e.x.slice(0, n),
    y: e.y.slice(0, n),
    prevX: e.prevX.slice(0, n),
    prevY: e.prevY.slice(0, n),
    facing: e.facing.slice(0, n),
    flags: e.flags.slice(0, n),
    hit: e.hit.slice(0, n),
    truncated: e.truncated,
  };
}

export interface PaintDrag {
  active(): boolean;
  start(x: number, y: number): void;
  move(x: number, y: number): void;
  end(x: number, y: number): void;
  cancel(): void;
}

/** Size in cells of a formation's stand-in sprite: drawn at T2 and T3 where no elements have arrived (`drawSprites`). */
const MARKER_CELLS = 0.9;
/**
 * And at most this many px (PLAN 2.7n3). A stand-in stands for a formation, as a marker does:
 * it does not grow with the zoom. At 0.9 cells it was 17,611 px wide at 1 m/px, and a formation
 * some kilometres from the view covered it in its nation's tint.
 */
const STAND_IN_MAX_PX = 48;
/** How far over his place the plate of a commander on a pin is, CSS px (ROADMAP R553b): clear of a nation's counter there; at the close tiers of his formation's men, whose tag is not in the view. */
const COMMANDER_LIFT = 15;
const COMMANDER_LIFT_CLOSE = 26;
/** The commander among his men: his ball's radius at the least, CSS px, and as a share of an element's ball. */
const RIDER_MIN_PX = 8;
const RIDER_SIZE = 1.15;
/** How much of half a hero's picture from above its hull reaches, bow and stern (ROADMAP R288b: the rest of the box is clear, or a gun's barrel). */
const TOP_REACH = 0.72;
/** Element sprite size in cells: a little under the slot spacing (PLAN 2.3). */
const ELEMENT_CELLS = 0.026;
/** The selection's colour, and the radius of its ring at the far tiers, CSS px (`drawSelection`). */
const SELECTION_GOLD = '#ffe28a';
const SELECTION_RING_PX = 12;
/** The radius of a selected wing's mark (ADR-767), CSS px. */
const WING_MARK_PX = 14;
/** A Shift-drag shorter than this is a Shift-click (CSS px); a finger that moves more before its long press pans. */
const BOX_SLACK_PX = 6;
/** How long a finger is held still for its drag to draw the selection box (ms). */
const LONG_PRESS_MS = 450;
/** How long after a touch tap's lift its click may come (`ghost`, R335): Chromium sends it within a frame or two. */
const GHOST_CLICK_MS = 700;
/** And at least this many CSS px, before the size setting. */
const ELEMENT_MIN_PX = 5;
/**
 * The least size of an element of tanks at T2, CSS px (PLAN 7.9d, critic run 7: "at T2 nothing tells
 * armour from infantry but the counter's text"): where elements are at their least size (5 px, from
 * about 100 m/px out) a tank element is the small mark, a solid slab, at this size, and the others
 * are at ELEMENT_MIN_PX.
 */
export const TANK_ELEMENT_MIN_PX = 8;
/**
 * The least size of each frame's element sprite at T2, CSS px, for the renderer: `TANK_ELEMENT_MIN_PX`
 * for the tank hulls and the small mark, a ship's whose hull is SHIP_ELEMENT_MIN_HULL_PX (PLAN 7.132).
 */
const ELEMENT_FRAME_MIN_PX: readonly number[] = Array.from({ length: ATLAS_FRAMES }, (_, f) =>
  isShipFrame(f) ? shipElementMinPx(f) : turretOf(f) >= 0 || f === Frame.tankSmall ? TANK_ELEMENT_MIN_PX : 0,
);
/**
 * The same for the countryballs (PLAN 7.174d): a turret, drawn as its hull's barrel, is its hull's
 * size, so the barrel reaches out of that ball.
 */
const BALL_FRAME_MIN_PX: readonly number[] = ELEMENT_FRAME_MIN_PX.map((v, f) => (f === Frame.turretLight || f === Frame.turretMedium || f === Frame.turretHeavy ? TANK_ELEMENT_MIN_PX : v));
/** Where the camera goes for an event of the ticker (`showPlace`, PLAN 3.12c): this many km across the view, a country and its neighbours. */
const PLACE_VIEW_KM = 1500;
/** A row of History's place (`showPlaceClear`, ROADMAP R141): this many CSS px of map about it, on each side; the points tried this far apart. */
const PLACE_CLEAR_PX = 60;
const PLACE_CLEAR_STEP = 20;
/** T3 (PLAN 2.6): a figure is at least this many px, so that a block reads at 30 m/px. */
const FIGURE_MIN_PX = 2.5;
/** Below this many m/px the last element section is kept for building the figures (twice T3's limit: a wheel step away). */
const T3_KEEP_M = 60;
/** Figures in one build: six times the 10,000 proxies of the PLAN 2.3 bench. */
const MAX_INDIVIDUALS = 60_000;
/** A wreck is drawn the size of its element's sprite, at most this (CSS px): at T3 the sprite's size is not a size any more. */
const WRECK_MAX_PX = 30;

/** The most px per CSS px on a touch screen (ADR-1152): the WebGL map's, and the names' and units' 2D canvases' (ADR-1243). */
const PHONE_GL_DPR = 2;
/**
 * On a touch screen, the least time between two draws of the game's own motion, ms (ADR-1243): some 30 a second on a
 * 60 Hz screen (every second frame; under 1000 / 30, so a frame a little early is not put off to the third). The
 * camera's motion and a resize draw at once.
 */
export const PHONE_FRAME_MS = 30;

/** While fingers pinch, the view's box goes to the worker at most this often (ADR-1244; 100 ms otherwise). */
export const PINCH_SUB_MS = 300;
/** Label typeface (system UI stack: every script renders). */
const LABEL_FONT = NAME_FONT;
/** The nation names are measured at this size and scaled (a width is linear in the size). */
const LABEL_MEASURE_PX = 100;
/** Widths kept at most (the names and their glyphs, in every language shown): beyond it they are measured again. */
const LABEL_WIDTHS_MAX = 20_000;

/** A dive to a battle is taken as done after this long at the most, in ms. */
const DIVE_MS_MOST = 2500;

export class MapView {
  readonly gl: WebGL2RenderingContext;
  readonly controller: CameraController;
  /** Current map mode and the nation data it is derived from (latest snapshot). */
  mapMode: MapMode = 'political';
  /** Label overlay (PLAN 1.29) and the last layout (tests read it). */
  private readonly overlay: HTMLCanvasElement;
  private labelData: { data: Float64Array; names: string[] } | null = null;
  nationLabels: PlacedNationLabel[] = [];
  readonly cityLabels: CityLabelLayer;
  /** True once the worker's fine coast and terrain layers arrived (PLAN 1.28b). */
  hasFineCoast = false;
  /** Whether the coast's finer bits are in the renderer (ROADMAP R515). */
  hasFineShore = false;
  private readonly ownColor = new Map<number, number>();
  /** What the foot of a nation wears where that is not what the units' types have (ROADMAP R557). */
  private readonly hats = new Map<number, Worn>();
  /** Whose foot fires lying down (ROADMAP R559). */
  private readonly lying = new Set<number>();
  /** A name's ink in a map mode that prints the land in other colours than its nations' own (R473). */
  private readonly nameInks = new Map<number, NameInk>();
  /** The nations founded in the game (PLAN 2.15c): their flags are made, not the scenario's. */
  private readonly founded = new Set<number>();
  private readonly allianceLeader = new Map<number, number>();
  private readonly overlordOf = new Map<number, number>();
  private readonly income = new Map<number, number>();
  private readonly atWar = new Set<number>();
  private readonly warPairs = new Set<number>();
  private readonly controlGrid: Uint16Array;
  /** The owners, beside the controllers (PLAN 7.4f7: the tooltip says "occupied by"). */
  private readonly ownerGrid: Uint16Array;
  private provinceGrid: Uint16Array | null = null;
  private terrainColors: number[] | null = null;
  /** The terrain of each cell, and of each terrain whether it is a light ground for a grey's tint (ADR-676). */
  private terrainCells: Uint8Array | null = null;
  private terrainLumas: number[] = [];
  /**
   * The fine land mask the worker sent, as its coast (PLAN 2.9b, 7.1l7): where nothing of the
   * scatter stands. The mask itself is on the GPU, for the coast of T2 and T3.
   */
  coast: CoastMask | null = null;

  /** The bands of rows the fine mask is on the GPU in (PLAN 7.1l9; tests): 0 before it came, or where it does not fit. */
  get maskBands(): number {
    return this.map.maskBands;
  }

  /** The fine mask's bit at pixel (`px`, `py`), as the worker has it (tests); false before it came. */
  maskBit(px: number, py: number): boolean {
    return this.coast !== null && coastBit(this.coast, px, py);
  }
  private cities: MapLayers['cities'] = [];
  /** The scenario's fortresses (ROADMAP R528); none in a world without. */
  private forts: readonly FortInfo[] = [];
  /** The roads between neighbouring towns (ROADMAP R440c, `RoadNet`), drawn with the ground; the picture's alone. */
  private readonly roadNet = new RoadNet();
  /** Whether they are drawn (tests compare), how many there are, and how many the last frame drew. */
  roads = true;
  roadsDrawn = 0;
  get roadCount(): number {
    return this.roadNet.roads.length / ROAD_FLOATS;
  }
  /** How many times their net was made (tests; ROADMAP R497). */
  get roadNetsMade(): number {
    return this.roadNet.made;
  }
  /** The city labels as each recent God Mode act began, by its number (R84i): what its Undo puts back. */
  private readonly labelMemories = new Map<number, LabelMemory>();

  /**
   * The cities to the layer of names and dots and to the buildings, each at the nearest point of
   * sure land of the coast within two cells (PLAN 7.4g1): 387 of the 1938 start's 5,757 were not on
   * sure land, 140 on a water pixel, their dots in the drawn sea at T2 and T3. The editor's picks
   * (`cityNear`) and the sim keep the cities' own places. Before the coast came: as they are.
   */
  private placeCities(): void {
    const c = this.coast;
    const placed = c ? this.cities.map((city) => {
      const [x, y] = nearestSure(c, this.geo.w, this.geo.h, city.x, city.y, this.geo.wrapX);
      return x === city.x && y === city.y ? city : { ...city, x, y };
    }) : this.cities;
    this.cityLabels.setCities(this.withForts(placed));
    // The roads between them (ROADMAP R440c): once the coast has come, which says where a road would cross water.
    if (c) this.roadNet.of(placed, this.geo.w, this.geo.wrapX, c, (x, y) => coastBit(c, Math.floor(x * c.k), Math.floor(y * c.k)));
    if (this.scatterWorld) this.scatterWorld.cities = cityIndex(placed, this.geo.w, this.geo.h, this.geo.kmPerCell, this.geo.wrapX);
    this.scatterKey = '';
  }

  /** The towns with the fortresses they are, and the fortresses that are no towns as points of their own, for the layer of names and dots (ROADMAP R528). */
  private withForts(placed: MapLayers['cities']): CityPoint[] {
    if (this.forts.length === 0) return placed;
    const at = new Map(this.forts.filter((f) => f.city !== 0).map((f) => [f.city, f]));
    const mark = ({ id, men, holds, sea }: FortInfo): { fort: FortMark } => ({ fort: { id, men, holds, ...(sea ? { sea } : {}) } });
    return [...placed.map((c) => (at.has(c.id) ? { ...c, ...mark(at.get(c.id)!) } : c)), ...this.forts.filter((f) => f.city === 0).map((f) => ({ name: f.name, x: f.x, y: f.y, size: 1, capital: false, ...mark(f) }))];
  }

  /** The city row nearest cell (x, y) within `reach` cells, or 0 (editor tools, PLAN 1.36); two of the map's default size where its own are finer. */
  cityNear(x: number, y: number, reach = 2 * Math.max(1, sizeScale)): number {
    let best = 0;
    let bestD = reach;
    for (const c of this.cities) {
      let dx = Math.abs(c.x - (x + 0.5));
      if (this.geo.wrapX) dx = Math.min(dx, this.geo.w - dx);
      const d = Math.hypot(dx, c.y - (y + 0.5));
      if (d <= bestD) {
        bestD = d;
        best = c.id;
      }
    }
    return best;
  }
  /** Selected nation (0 = none; PLAN 1.30) and the hook the app uses to show it. */
  selected = 0;
  onSelect: (id: number) => void = () => {};
  /** A tap or click on the map begins (true) and ends (false) being handled: the panels it opens are folded on a phone (ROADMAP R393). */
  onTap: (on: boolean) => void = () => {};
  private readonly map: MapRenderer;
  private readonly proxies: ProxyRenderer;
  /** The trees, rocks and buildings of T2 and T3 (PLAN 2.8c2): drawn over the map, under the units. */
  private readonly groundThings: GroundInstances;
  /** What the scatter needs of the world: set when the map layers come, kept up with the editor's terrain and cities. */
  private scatterWorld: ScatterWorld | null = null;
  /** The view the instances in hand were scattered for. */
  private scatterKey = '';
  /** The scatter of the last frame that drew instances (tests and stats); null: none were drawn. */
  groundScatter: Scatter | null = null;
  /** What the scatter writes: as many instances as the view can hold (`groundCap`). */
  private scatterOut = new Float32Array(0);
  /** The share of the ground of T2 and T3, and of what stands on it, in the frame drawn last (tests). */
  groundShare = 0;
  /** Told of the nation under the mouse (PLAN 7.4f7): its owner, its holder and the client point; null off land. */
  onHover: ((h: MapHover | null) => void) | null = null;
  /** The client point of a mouse at rest on the map with no button down, or null (PLAN 7.81a). */
  private mouseAt: { x: number; y: number } | null = null;
  /** What `onHover` was told last, as a key: told again only when it changes (PLAN 7.81a). */
  private hoverKey = '';
  /** Whether the ground of T2 and T3 is the most of the picture (PLAN 7.4f3): occupied land is a tint there, not hatched. */
  groundShown = false;
  /** Told when `groundShown` changes. */
  onGroundShown: ((shown: boolean) => void) | null = null;
  /**
   * Called once when the browser takes the WebGL context away (iOS Safari does under memory pressure, or with the
   * page in the background): the map's textures and buffers are gone, and nothing drawn on it shows any more while
   * the labels' 2D canvases go on moving. The game saves and boots again from the save (`game.tsx`).
   */
  onContextLost: (() => void) | null = null;
  /** The battles in view a snapshot brings, for the sound (ROADMAP R292c); null: none listens. */
  onBattle: ((b: BattleHeard) => void) | null = null;
  /** A sound of one of God's acts, at the frame that draws it (ROADMAP R436): the Halve's snap, the pancake's step, leap and flop. */
  onAct: ((s: ActSound) => void) | null = null;
  /** The WebGL context was lost: the map is not drawn again in this page. */
  contextLost = false;
  /** No mouse to hover with: a phone's or a tablet's screen (ADR-1152). */
  readonly touchScreen: boolean;

  /**
   * The WebGL map's px per CSS px: the screen's, at most PHONE_GL_DPR on a touch screen (ADR-1152: an iPhone's 3 is
   * 2.25 times the GPU memory of 2).
   */
  get glDpr(): number {
    const dpr = window.devicePixelRatio || 1;
    return this.touchScreen ? Math.min(dpr, PHONE_GL_DPR) : dpr;
  }
  /**
   * The 2D canvases' px per CSS px (the names, the cities, the units' counters and flags): as the map's, at most
   * PHONE_GL_DPR on a touch screen (ADR-1243, the user's choice: both are cleared and drawn again each frame, and an
   * iPhone's 3 is 2.25 times the px of 2). A desk keeps the screen's own.
   */
  get overlayDpr(): number {
    return this.glDpr;
  }
  /** Whether the instances are drawn (off: the ground without them; tests of the ground's texture). */
  instances = true;
  /** Whether the element sprites and figures are drawn (off: tests read the ground they stand on). */
  sprites = true;
  private snapArrival = 0;
  /** The length of the step the sprites are on, ms; 0: they stand where the tick has them. */
  private tickMs = 0;
  /** At Max (R53p, ADR-891): the gap between snapshots of new ticks, smoothed, ms (0: none yet), and when the last came. */
  private maxGapMs = 0;
  private maxArrival = -1;
  private lastFrame = -1;
  /** When the view last drew (`frameAt`), and a draw put off by a phone's pace that the next frame owes (ADR-1243). */
  private lastDrawAt = -Infinity;
  private drawOwed = false;
  /** Something changed since the last draw (snapshot, resize, camera). */
  private dirty = true;
  private lastCam: Camera = { cx: NaN, cy: NaN, scale: NaN };
  private raf = 0;
  /** Frames rendered (test API / stats). */
  frames = 0;
  lastTick = -1;
  /** A game was loaded and no snapshot of it has come yet (`worldLoaded`). */
  private loaded = false;
  /** Snapshots applied (tests: one of a tick already in hand does not move `lastTick`). */
  snapshots = 0;
  /** The timings on screen (`?perf=1`, ADR-1252), and their box; null without the parameter. */
  private readonly perf: PerfMeter | null = null;
  private readonly perfBox: HTMLElement | null = null;
  /** The sweep (`?perf=sweep`, ADR-1253): a part of the frame left undrawn at a time while the map moves. */
  private readonly perfSweep: PerfSweep | null = null;
  /** What the timings had seen made, and whether a pinch was on, at the frame before (the slow frames' notes, ADR-1256). */
  private perfSeen = { glyphs: 0, glyphMs: 0, balls: 0, pinching: false };
  /**
   * What this frame made (name glyphs, counter balls) and whether the fingers just lifted, toward the next frame's gap
   * (ADR-1256): a frame's canvases are drawn on the phone after its code, so a slow gap is the work of the frame before.
   */
  private notePerf(pinching: boolean): void {
    const perf = this.perf!;
    const seen = this.perfSeen;
    const glyphs = this.glyphSprites.made;
    const glyphMs = this.glyphSprites.ms;
    const balls = this.counters.ballsMade + this.quietCounters.ballsMade;
    perf.note('glyphs', glyphs - seen.glyphs);
    // The main thread's part of them, to the tenth of a ms (ADR-1258): the rest of a slow gap is the phone's drawing.
    if (glyphs > seen.glyphs) perf.note('glyph ms', Math.max(0.1, Math.round((glyphMs - seen.glyphMs) * 10) / 10));
    perf.note('balls', balls - seen.balls);
    if (seen.pinching && !pinching) perf.note('lift');
    this.perfSeen = { glyphs, glyphMs, balls, pinching };
  }

  /**
   * A frame the view does not draw makes a few of the names' glyphs at the next sizes a zoom asks for (ADR-1257), unless
   * a finger is down (a gesture's frames are drawn, and its first one is not to wait on these).
   */
  private namesAhead(): void {
    if (this.controller.touching) return;
    const n = this.glyphSprites.ahead();
    if (n > 0) this.perf?.note('ahead', n);
  }

  /** Whether the sweep's step leaves `part` undrawn. */
  private perfSkips(part: PerfSkip): boolean {
    return this.perfSweep?.skips(part) ?? false;
  }

  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly geo: MapGeometry,
    private readonly sim: SimClient,
    /** The tags of the scenario's nation table (`ScenarioInfo.nationTags`): whose flags it gives. */
    private readonly nationTags: readonly string[] = [],
    /** The largest texture to make, px; 0 the GPU's (tests: a weaker GPU, PLAN 7.1l9). */
    maxTexture = 0,
  ) {
    // A touch screen's GPU is a phone's or a tablet's (ADR-1152): iOS takes the context away under memory pressure
    // (ADR-1151). Its map is drawn at most at PHONE_GL_DPR, and the frame drawn is not kept once shown (the screenshot
    // draws in its own task, `captureMap`). Elsewhere it is kept: tests read the map's pixels after a frame.
    this.touchScreen = drawsAsPhone(); // an iPad with a trackpad too (ADR-1262)
    // A phone draws a new glyph some 7 to 9 ms after the frame's code (ADR-1258): 3 a frame, not 8.
    if (this.touchScreen) this.glyphSprites.perFrame = PHONE_GLYPHS_A_FRAME;
    // The timings on screen, asked for by the page's address (`?perf=1`, ADR-1252).
    if (typeof location !== 'undefined' && typeof document !== 'undefined' && perfWanted(location.search)) {
      this.perf = new PerfMeter();
      if (perfSweepWanted(location.search)) this.perfSweep = new PerfSweep();
      const box = document.createElement('pre');
      box.className = 'perf-meter';
      box.style.cssText = 'position:fixed;left:4px;top:max(4px,env(safe-area-inset-top));z-index:99999;margin:0;padding:4px 6px;font:11px/1.25 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,0.65);pointer-events:none;white-space:pre';
      document.body.appendChild(box);
      this.perfBox = box;
    }
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: !this.touchScreen });
    if (!gl) throw new Error('WebGL2 is required');
    this.gl = gl;
    setSizeScale(geo.scale ?? 1);
    this.map = new MapRenderer(gl, geo.w, geo.h, { wrapX: geo.wrapX, cellM: geo.kmPerCell * 1000, maxTexture });
    this.map.setColor(0, SEA_COLOR);
    const atlas = drawUnitAtlas();
    this.proxies = new ProxyRenderer(gl, atlas);
    this.groundThings = new GroundInstances(gl);
    this.elementProxies = new ProxyRenderer(gl, atlas);
    this.individualProxies = new ProxyRenderer(gl, atlas);
    this.heroLayer = new HeroLayer(gl);
    // At its least zoom, on the scenario's own place (R522) or the middle of the map.
    const [cx, cy] = geo.at ?? [geo.w / 2, geo.h / 2];
    this.controller = new CameraController(canvas, geo, { cx, cy, scale: 0 });
    sim.onSnapshotReceived((s) => {
      if (!this.perf) return this.apply(s);
      this.perf.count('snap');
      this.perf.note('snap');
      this.perf.time('snap', () => this.apply(s));
    });
    sim.onLoad(() => this.worldLoaded());
    // R84i (critic run 69's R69-N6): an Undo puts the city names back where they stood as the act began.
    sim.onAct((act) => {
      this.labelMemories.set(act, this.cityLabels.memory());
      for (const k of this.labelMemories.keys()) if (k < act - 3) this.labelMemories.delete(k);
    });
    sim.onUndo((act) => {
      const m = this.labelMemories.get(act);
      if (m) this.cityLabels.recall(m);
      this.labelMemories.clear();
      this.dirty = true;
    });
    canvas.addEventListener('webglcontextlost', (e) => {
      // Asked for back (preventDefault), though the view does not rebuild its GPU state in place: the page boots again.
      e.preventDefault();
      if (this.contextLost) return;
      this.contextLost = true;
      console.warn('Warism: the WebGL context was lost');
      this.onContextLost?.();
    });
    this.controlGrid = new Uint16Array(geo.w * geo.h);
    this.ownerGrid = new Uint16Array(geo.w * geo.h);
    // A paint tool takes the primary button (PLAN 1.44): the press starts a stroke that follows
    // the pointer from cell to cell until the release, and the camera leaves that button alone.
    // World x is not wrapped here, so a stroke crosses the seam of a map that loops; beyond an
    // edge of one that does not, the sim paints nothing (PLAN 3.12Rse2).
    this.controller.leftPans = (e) => !this.paint?.active() && !(e && e.pointerType !== 'touch' && e.shiftKey && this.boxable());
    const worldAt = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return screenToWorld(this.controller.cam, e.clientX - r.left, e.clientY - r.top, canvas.clientWidth, canvas.clientHeight);
    };
    let stroke: { id: number; cx: number; cy: number } | null = null;
    // The nation under a mouse at rest on the map (PLAN 7.4f7, the critic's "no tooltip on
    // hover"): its owner and its holder, and where the cursor is; none while a button is down.
    // The point is kept, and read again after every frame drawn (PLAN 7.81a, the critic's stale
    // tooltip, six runs): a wheel zoom, a Go to, a key pan or a new snapshot under a mouse that
    // does not move changes what is under it.
    canvas.addEventListener('pointermove', (e) => {
      if (!this.onHover || e.pointerType !== 'mouse') return;
      this.mouseAt = e.buttons !== 0 ? null : { x: e.clientX, y: e.clientY };
      this.readHover();
    });
    canvas.addEventListener('pointerleave', (e) => {
      // A finger lifted is no leave: a tap's hover (`hoverAt`) stays till the next touch.
      if (e.pointerType === 'touch') return;
      this.mouseAt = null;
      this.readHover();
    });
    // A finger down: the hover a tap set (`hoverAt`) goes; a pan or a pinch has none (ROADMAP R34k3).
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || !this.mouseAt) return;
      this.mouseAt = null;
      this.readHover();
    });
    // A finger down anywhere else (a panel's ×, the bar): it goes too (ROADMAP R331). Before, it stood over what the
    // next tap opened until a finger touched the map again.
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || !this.mouseAt || e.target === canvas) return;
      this.mouseAt = null;
      this.readHover();
    });
    // The formation under a mouse at a battle (R81i): its tag is whole while the mouse is on it or its elements.
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = canvas.getBoundingClientRect();
      this.tagMouse = e.buttons !== 0 ? null : { x: e.clientX - r.left, y: e.clientY - r.top };
      if (this.readTagHover()) this.dirty = true;
    });
    canvas.addEventListener('pointerleave', () => {
      this.tagMouse = null;
      if (this.readTagHover()) this.dirty = true;
    });
    // The sea zone under the cursor in the sea-control mode (PLAN 4.10c), told when it changes.
    canvas.addEventListener('pointermove', (e) => {
      if (this.mapMode !== 'seaControl' && this.mapMode !== 'airControl') return;
      const [wx, wy] = worldAt(e);
      if (this.mapMode === 'seaControl') this.hoverSea(wx, wy);
      else this.hoverAir(wx, wy);
    });
    window.addEventListener('pointermove', (e) => {
      if (!stroke || e.pointerId !== stroke.id) return;
      const [wx, wy] = worldAt(e);
      if (Math.floor(wx) === stroke.cx && Math.floor(wy) === stroke.cy) return;
      stroke.cx = Math.floor(wx);
      stroke.cy = Math.floor(wy);
      this.paint?.move(wx, wy);
    });
    window.addEventListener('pointerup', (e) => {
      if (!stroke || e.pointerId !== stroke.id) return;
      stroke = null;
      this.paint?.end(...worldAt(e));
    });
    window.addEventListener('pointercancel', (e) => {
      if (!stroke || e.pointerId !== stroke.id) return;
      stroke = null;
      this.paint?.cancel();
    });
    // The player's selection box: a Shift-drag of the mouse (Ctrl+Shift: out of the selection), a
    // long press of one finger and its drag. Under BOX_SLACK_PX it is a click (Shift toggles one).
    let longPress: ReturnType<typeof setTimeout> | null = null;
    const local = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const endBox = (): void => {
      if (longPress) clearTimeout(longPress);
      longPress = null;
      if (this.box?.active) this.requestDraw();
      this.box = null;
    };
    window.addEventListener('pointermove', (e) => {
      const b = this.box;
      if (!b || e.pointerId !== b.id) return;
      const [sx, sy] = local(e);
      if (!b.active) {
        // A finger that moves before its long press pans: no box.
        if (b.touch) {
          if (Math.hypot(sx - b.x0, sy - b.y0) > BOX_SLACK_PX) endBox();
          return;
        }
        if (Math.hypot(sx - b.x0, sy - b.y0) <= BOX_SLACK_PX) return;
        b.active = true;
      }
      [b.x1, b.y1] = [sx, sy];
      this.requestDraw();
    });
    window.addEventListener('pointercancel', (e) => {
      if (this.box && e.pointerId === this.box.id) endBox();
    });
    // Click (no drag) of the primary button selects the nation under the cursor.
    let down: [number, number] | null = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (this.box) {
        // A second finger: the box goes, and the two fingers move the map.
        endBox();
        return;
      }
      if (this.boxable() && !this.paint?.active()) {
        const [sx, sy] = local(e);
        if (e.pointerType === 'touch') {
          const id = e.pointerId;
          this.box = { id, x0: sx, y0: sy, x1: sx, y1: sy, remove: false, active: false, touch: true };
          longPress = setTimeout(() => {
            longPress = null;
            const b = this.box;
            if (!b || b.id !== id) return;
            // The finger is the box's now: the camera lets it go, and its lift is no click.
            this.controller.release(id);
            b.active = true;
            down = null;
            this.requestDraw();
          }, LONG_PRESS_MS);
        } else if (e.shiftKey) {
          this.box = { id: e.pointerId, x0: sx, y0: sy, x1: sx, y1: sy, remove: e.ctrlKey || e.metaKey, active: false, touch: false };
          canvas.setPointerCapture?.(e.pointerId);
        }
      }
      if (stroke) {
        // A second finger: the stroke stops where it is and the two fingers move the map.
        stroke = null;
        this.paint?.cancel();
        return;
      }
      if (this.paint?.active()) {
        const [wx, wy] = worldAt(e);
        stroke = { id: e.pointerId, cx: Math.floor(wx), cy: Math.floor(wy) };
        canvas.setPointerCapture?.(e.pointerId);
        this.paint.start(wx, wy);
        return;
      }
      down = [e.clientX, e.clientY];
    });
    // The click a touch tap sends after its lift goes to whatever stands under the finger by then: the panel the lift
    // has just opened, its chip, its name or its × (ROADMAP R335). A tap the map acted on is the map's alone: the click
    // that follows it there, on anything but the map, is dropped. A second tap is a click of its own.
    let ghost: { x: number; y: number; until: number } | null = null;
    document.addEventListener(
      'click',
      (e) => {
        const g = ghost;
        ghost = null;
        if (!g || e.target === canvas || performance.now() > g.until || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 12) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
    // A new press is a new tap: a tap sends no second press before its click, so the record is the last tap's no more.
    document.addEventListener('pointerdown', () => (ghost = null), true);
    canvas.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      const b = this.box;
      if (b && b.id === e.pointerId) {
        if (b.active) {
          const [sx, sy] = local(e);
          [b.x1, b.y1] = [sx, sy];
          // A long press is the box alone (PLAN 7.175d, the user's decision: the phone's Diplomacy
          // toggle opens the menu; from PLAN 7.171 a long press held still on another nation's land
          // opened it, and on an iPhone a long press does not reach the page).
          this.onBoxSelect?.(this.formationsInBox(b.x0, b.y0, b.x1, b.y1, this.selectionNation), b.remove);
          endBox();
          down = null;
          return;
        }
        endBox();
      }
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) {
        if (e.pointerType === 'touch') ghost = { x: e.clientX, y: e.clientY, until: performance.now() + GHOST_CLICK_MS };
        const r = canvas.getBoundingClientRect();
        const sx = e.clientX - r.left;
        const sy = e.clientY - r.top;
        // A pointer toward an enemy off the frame (PLAN 7.34d): the camera goes to that enemy's block, at the same zoom.
        // The phone's Diplomacy toggle on (PLAN 7.175d): the tap opens the menu of the nation there.
        if (this.menuTap?.()) {
          this.onContextClick?.(this.nationAt(sx, sy), sx, sy, e.clientX, e.clientY);
          down = null;
          return;
        }
        const enemy = this.enemyPointerAt(sx, sy);
        const pos = enemy === 0 ? null : this.formationPos(enemy);
        if (pos) {
          this.controller.set({ ...this.controller.cam, cx: this.unwrapped(pos[0], this.controller.cam.cx), cy: pos[1] });
          down = null;
          return;
        }
        const cell = this.cellAt(sx, sy);
        // A God Mode map tool or a player order consumes the click (PLAN 1.32b/1.33a); otherwise
        // it selects the nation.
        this.onTap(true);
        try {
          if (!(this.onPick && cell && this.onPick(cell[0], cell[1], sx, sy, e.shiftKey, e.pointerType === 'touch'))) {
            // A touch screen's tap on another nation's ground while one is played: its menu, not its panel (ADR-1264).
            const nation = this.nationAt(sx, sy);
            if (!this.tapMenu?.(nation, e.clientX, e.clientY)) this.select(nation);
          }
        } finally {
          this.onTap(false);
        }
      }
      down = null;
    });
    // A click (no drag) of the secondary button: the menu of the nation there (`onContextClick`).
    let downR: [number, number] | null = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) downR = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointerup', (e) => {
      if (e.button !== 2) return;
      if (downR && Math.hypot(e.clientX - downR[0], e.clientY - downR[1]) < 5) {
        const r = canvas.getBoundingClientRect();
        const sx = e.clientX - r.left;
        const sy = e.clientY - r.top;
        this.onContextClick?.(this.nationAt(sx, sy), sx, sy, e.clientX, e.clientY);
      }
      downR = null;
    });
    this.overlay = document.createElement('canvas');
    this.overlay.className = 'map-labels map-nations';
    canvas.insertAdjacentElement('afterend', this.overlay);
    // The world's sheet lies on the table's felt with a paper margin (R456, ADR-1383): a frame over the map's edges,
    // drawn over every layer of the map and under the game's cards; the map keeps its size and takes no click from it.
    const sheet = document.createElement('div');
    sheet.className = 'map-sheet';
    this.overlay.insertAdjacentElement('afterend', sheet);
    // City dots and names (PLAN 1.5; review after 1.29: they had only been wired into the bench
    // view), on a canvas under the overlay. The nation names are drawn on it too, under them
    // (PLAN 2.7t).
    const cityCanvas = document.createElement('canvas');
    cityCanvas.className = 'map-labels map-cities';
    canvas.insertAdjacentElement('afterend', cityCanvas);
    this.cityLabels = new CityLabelLayer(cityCanvas, geo);
    // The names' face (PLAN 7.4e): what was measured with the fallback goes when it comes.
    void loadMapFonts().then(() => {
      this.labelWidths.clear();
      this.cityLabels.fontLoaded();
      this.counters.fontLoaded();
      this.quietCounters.fontLoaded();
      this.dirty = true;
    });
    sim.onLabels((m) => {
      this.labelData = { data: m.data, names: m.names.map(fullName) };
      this.dirty = true;
    });
    sim.onFlags((custom, identities) => {
      this.flags.setCustom(custom, identities);
      this.dirty = true;
    });
    sim.onCities((cities, forts) => {
      this.cities = cities;
      this.forts = forts;
      this.placeCities();
      this.dirty = true;
    });
    sim.onTerrain((data, landChanged) => {
      if (!this.terrainColors) return;
      this.map.setTerrain(this.geo.w, this.geo.h, data, this.terrainColors);
      this.terrainCells = data;
      // Imported land/water: coasts follow the cells until it matches the start again.
      this.map.useLand(!landChanged);
      this.hasFineCoast = !landChanged;
      if (this.scatterWorld) {
        this.scatterWorld.terrain = data;
        this.scatterWorld.mask = landChanged ? null : this.coast;
      }
      this.scatterKey = '';
      this.dirty = true;
    });
    // Who holds the air of each air zone (PLAN 5.7c), for its map mode.
    sim.onAirControl((holder, zones) => {
      if (zones) {
        this.map.setAirZones(this.geo.w, this.geo.h, zones);
        this.airZoneOf = zones.slice();
      }
      this.map.setAirHolders(holder);
      this.airHolder = holder.slice();
      // The holders and their zones, for the legend (PLAN 5.10), the most first; the contested apart.
      const count = new Map<number, number>();
      for (let z = 1; z < this.airHolder.length; z++) if (this.airHolder[z]! !== 0) count.set(this.airHolder[z]!, (count.get(this.airHolder[z]!) ?? 0) + 1);
      this.onAirHolders([...count].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([id, zones]) => ({ id, zones })));
      this.airHovered = -1;
      this.dirty = true;
    });
    sim.onSeaControl((holder, zones, names) => {
      if (zones) {
        this.map.setSeaZones(this.geo.w, this.geo.h, zones);
        this.seaZoneOf = zones.slice();
        this.seaNames = names ?? [];
      }
      this.map.setSeaHolders(holder);
      this.seaHolder = holder.slice();
      // The holders and their zones, for the legend (PLAN 4.10c), the most first.
      const count = new Map<number, number>();
      for (let z = 1; z < this.seaHolder.length; z++) if (this.seaHolder[z]! !== 0) count.set(this.seaHolder[z]!, (count.get(this.seaHolder[z]!) ?? 0) + 1);
      this.onSeaHolders([...count].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([id, zones]) => ({ id, zones })));
      this.dirty = true;
    });
    // God Mode's pancake (ROADMAP R423): from where it is drawn now to where the sim has it, over the time an hour takes.
    sim.onPancake((p) => {
      const now = performance.now();
      const was = this.pancake;
      if (!p) this.pancake = null;
      else {
        const at = was ? this.pancakeAt(now) : null;
        const from: [number, number] = at ? [at.x, at.y] : [p[0]!, p[1]!];
        // The short way round a looping map.
        if (this.geo.wrapX && Math.abs(p[0]! - from[0]) > this.geo.w / 2) from[0] += p[0]! > from[0] ? this.geo.w : -this.geo.w;
        const km = Math.hypot(p[0]! - from[0], p[1]! - from[1]) * this.geo.kmPerCell;
        this.pancake = {
          from,
          to: [p[0]!, p[1]!],
          start: now,
          ms: was ? Math.min(600, Math.max(30, now - was.start)) : 0,
          phase: p[2]!,
          hours: p[3]!,
          len: p[4]!,
          reach: { rx: p[5]!, ry: p[6]! },
          crushed: (was?.crushed ?? 0) + (p[7]! > 0 ? 1 : 0),
          walked: at ? at.walked : 0,
          km,
          facing: p[0]! !== from[0] ? Math.sign(p[0]! - from[0]) : (was?.facing ?? 1),
          // Seen first in the first hour of its walk, it comes down from the sky; seen later (a save loaded), it stands.
          dropped: was ? was.dropped : p[2]! === WALK && p[3]! <= 1 ? now : -Infinity,
        };
      }
      this.dirty = true;
    });
    // A struck city's ruin (PLAN 7.11b).
    sim.onRuins((bursts) => {
      this.ruins = [];
      for (let i = 0; i + 4 <= bursts.length; i += 4) this.ruins.push({ x: bursts[i]!, y: bursts[i + 1]!, age: bursts[i + 2]!, yieldN: bursts[i + 3]! });
      this.dirty = true;
    });
    // Fallout for its map mode (PLAN 6.3c).
    sim.onFallout((cells, levels) => {
      this.map.setFallout(this.geo.w, this.geo.h, cells, levels);
      this.falloutCells = cells.length;
      this.dirty = true;
    });
    sim.onUnrest((u) => {
      this.map.setUnrest(u);
      this.dirty = true;
    });
    sim.onElevation((e) => {
      this.map.setElevation(e.w, e.h, e.data);
      this.dirty = true;
    });
    sim.onLandMask((mask, shore) => {
      // The scatter's water, read on the CPU whatever the GPU takes, and the coast of T2 and T3
      // (PLAN 2.9b2). Where the texture does not fit, the drawn coast stays the coverage's.
      // The bits go to the GPU; the page keeps only the coast's (16.8 MB → 2.8 for the Earth's:
      // PLAN 7.1l7), which says the same of every pixel.
      this.coast = coastMask(mask, this.geo.w);
      this.hasFineShore = this.map.setLandMask(mask, shore) && shore !== undefined;
      if (this.scatterWorld) this.scatterWorld.mask = this.coast;
      // The cities' dots on sure land of this coast (PLAN 7.4g1), whichever came first.
      if (this.cities.length > 0) this.placeCities();
      this.scatterKey = '';
      this.dirty = true;
    });
    sim.onMapLayers((m) => {
      this.map.setLand(m.land.w, m.land.h, m.land.data);
      this.map.setTerrain(m.terrain.w, m.terrain.h, m.terrain.data, m.terrainColors);
      this.terrainColors = m.terrainColors;
      this.terrainCells = m.terrain.data;
      this.terrainLumas = m.terrainColors.map(terrainLuma);
      this.cities = m.cities;
      this.forts = m.forts ?? [];
      this.templates = m.templates;
      this.map.setProvinces(this.geo.w, this.geo.h, m.province);
      this.provinceGrid = m.province;
      this.hasFineCoast = true;
      this.scatterWorld = { w: this.geo.w, h: this.geo.h, wrapX: this.geo.wrapX, kmPerCell: this.geo.kmPerCell, terrain: m.terrain.data, mask: this.coast, cities: cityIndex([], this.geo.w, this.geo.h, this.geo.kmPerCell, this.geo.wrapX) };
      this.placeCities();
      this.dirty = true;
    });
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  get camera(): Camera {
    return this.controller.cam;
  }

  /** Whether the map can be drawn: in a browser new to its program not before that has compiled (R510). */
  get ready(): boolean {
    return this.map.ready;
  }

  /** Copies what the view needs; the snapshot's buffers go back to the worker next frame. */
  private apply(s: Snapshot): void {
    const T = s.tiles.size;
    // The cells that change hands with this snapshot flash (ROADMAP R90b): not those of a game's first snapshot,
    // at a start or after a load.
    const flash = this.lastTick >= 0 && !this.loaded;
    const taken: number[] = [];
    for (let k = 0; k < s.tiles.count; k++) {
      const t = s.tiles.ids[k]!;
      const tx = t % s.tiles.tilesX;
      const ty = (t - tx) / s.tiles.tilesX;
      // While a time-lapse plays its own map (ROADMAP R143b), the grids are kept and the textures left to it.
      if (!this.lapse) this.map.updateTile(tx, ty, T, s.tiles.owner, s.tiles.controller, k * T * T);
      // CPU copy of control for picking (click → nation).
      for (let r = 0; r < T; r++) {
        const y = ty * T + r;
        if (y >= this.geo.h) break;
        const x0 = tx * T;
        const n = Math.min(T, this.geo.w - x0);
        if (flash) changedCells(this.controlGrid.subarray(y * this.geo.w + x0, y * this.geo.w + x0 + n), s.tiles.controller.subarray(k * T * T + r * T, k * T * T + r * T + n), n, x0, y, taken);
        this.controlGrid.set(s.tiles.controller.subarray(k * T * T + r * T, k * T * T + r * T + n), y * this.geo.w + x0);
        this.ownerGrid.set(s.tiles.owner.subarray(k * T * T + r * T, k * T * T + r * T + n), y * this.geo.w + x0);
      }
    }
    if (flash) this.flashes.add(taken, performance.now());
    else this.flashes.clear();
    this.atWar.clear();
    this.warPairs.clear();
    for (let i = 0; i + 1 < s.wars.length; i += 2) {
      const a = s.wars[i]!;
      const b = s.wars[i + 1]!;
      this.atWar.add(a);
      this.atWar.add(b);
      this.warPairs.add(a < b ? a * 65536 + b : b * 65536 + a);
    }
    // The fronts (ROADMAP R90a): the borders between what two nations at war hold.
    this.lastWars = Array.from(s.wars);
    if (!this.lapse && this.map.setWars(s.wars)) this.dirty = true;
    // What the view knows of each nation is what this snapshot says, and of no other nation: a
    // snapshot has a row for every nation of its world. A world loaded into a running game can
    // have fewer (PLAN 2.7q): the flag of a nation made by a revolt stayed over its capital after
    // a scenario without that nation was imported.
    this.ownColor.clear();
    this.hats.clear();
    this.lying.clear();
    this.founded.clear();
    this.allianceLeader.clear();
    this.overlordOf.clear();
    this.income.clear();
    this.capitals.clear();
    for (let i = 0; i < s.nations.count; i++) {
      const o = i * NATION_STRIDE;
      const id = s.nations.data[o + NationField.id]!;
      this.ownColor.set(id, s.nations.data[o + NationField.color]!);
      if (s.nations.data[o + NationField.founded] === 1) this.founded.add(id);
      const hat = wornOf(s.nations.data[o + NationField.hat]!);
      if (hat) this.hats.set(id, hat);
      if (s.nations.data[o + NationField.lies] === 1) this.lying.add(id);
      this.allianceLeader.set(id, s.nations.data[o + NationField.alliance]!);
      this.overlordOf.set(id, s.nations.data[o + NationField.overlord]!);
      this.income.set(id, s.nations.data[o + NationField.income]!);
      // A destroyed nation's row stays, with where its capital last was: it has no flag to fly.
      if (s.nations.data[o + NationField.living] === 1) this.capitals.set(id, [s.nations.data[o + NationField.capitalX]!, s.nations.data[o + NationField.capitalY]!]);
    }
    this.applyPalette();
    // The living nations' flags, before the sprites take their slots (PLAN 7.174b).
    this.syncFlagAtlas();
    const f = s.formations;
    const arrived = performance.now();
    // At Max a snapshot is some ticks on from the one before: its sprites go from where they are drawn now (R53p).
    // So does the one of a pause at Max, which the worker sends after the ticks it was running.
    if (s.tick !== this.lastTick && s.tickMs <= 0 && s.speed === 'max' && !this.loaded && (!s.paused || this.maxArrival >= 0)) this.glideFrom(s, this.tickProgress(arrived));
    // Copies for picking and selection rings (the snapshot buffers go back to the pool).
    // The selected ids' generations before, to tell a formation from one that took its id.
    const genBefore = new Map<number, number>();
    for (const id of this.selectedFormations) {
      const i = this.formIds.indexOf(id);
      if (i >= 0) genBefore.set(id, this.formGen[i]!);
    }
    this.formIds = f.id.slice(0, f.count);
    this.formGen = f.generation.slice(0, f.count);
    this.formNation = f.nation.slice(0, f.count);
    this.formX = f.x.slice(0, f.count);
    this.formY = f.y.slice(0, f.count);
    this.formPrevX = f.prevX.slice(0, f.count);
    this.formPrevY = f.prevY.slice(0, f.count);
    this.blockX = new Float64Array(f.count);
    this.blockY = new Float64Array(f.count);
    this.blockPrevX = new Float64Array(f.count);
    this.blockPrevY = new Float64Array(f.count);
    for (let i = 0; i < f.count; i++) {
      this.blockX[i] = f.block[i * BLOCK_STRIDE]!;
      this.blockY[i] = f.block[i * BLOCK_STRIDE + 1]!;
      this.blockPrevX[i] = f.block[i * BLOCK_STRIDE + 2]!;
      this.blockPrevY[i] = f.block[i * BLOCK_STRIDE + 3]!;
    }
    this.formStrength = f.strength.slice(0, f.count);
    this.formTemplate = f.template.slice(0, f.count);
    this.formFlags = f.flags.slice(0, f.count);
    this.formFacing = f.facing.slice(0, f.count);
    this.formTarget = f.target.slice(0, f.count);
    this.formEnemy = f.enemy.slice(0, f.count);
    this.formHealth = f.health.slice(0, f.count);
    this.formWayStart = f.wayStart.slice(0, f.count + 1);
    this.formWay = f.way.slice(0, f.wayStart[f.count] ?? 0);
    this.formFront = f.front.slice(0, f.count * 2);
    this.ownSide.clear();
    this.majors = s.majors.slice();
    this.taking = s.taking.slice();
    this.voyages = s.voyages.slice();
    this.commanders = s.commanders ?? [];
    this.seas = s.seas.slice();
    this.sieges = s.sieges.slice();
    this.cityLabels.setBesieged(new Set(this.siegeRows().map((r) => r[0]!)));
    this.holds = s.holds.slice();
    this.corridors = s.corridors.slice();
    // The corridors in force, for the legend and the tooltip (ROADMAP R286): told when one comes, goes or starts a day.
    const corridorKey = Array.from(this.corridors, (v, k) => (k % CORRIDOR_STRIDE === 7 ? Math.ceil(v) : v)).join(',');
    if (corridorKey !== this.corridorKey) {
      this.corridorKey = corridorKey;
      this.onCorridors(this.corridors);
    }
    this.sorties = s.sorties.slice();
    // The sea battles going on, for the ticker (PLAN 4.10b): told when the set changes.
    const seaKey = Array.from(this.seas, (v, k) => (k % SEA_STRIDE === 3 || k % SEA_STRIDE === 4 ? v : Math.round(v))).join(',');
    if (seaKey !== this.seaKey) {
      this.seaKey = seaKey;
      this.onSeaBattles(this.seaBattles());
    }
    // A carrier's strikes out of a sea battle, for the ticker (PLAN 7.154a): told when the set changes.
    this.raids = s.raids.slice();
    const raidKey = Array.from(this.raids, (v, k) => (k % RAID_STRIDE >= 4 && k % RAID_STRIDE < 8 ? v : Math.round(v))).join(',');
    if (raidKey !== this.raidKey) {
      this.raidKey = raidKey;
      this.onCarrierRaids(this.carrierRaids());
    }
    // A selected formation that is gone, or whose id is another nation's by now (PLAN 2.16Rk), or
    // another formation's of the same nation (PLAN 7.4f23).
    let dropped = false;
    for (const id of this.selectedFormations) {
      const i = this.formIds.indexOf(id);
      const same = i >= 0 && (!genBefore.has(id) || genBefore.get(id) === this.formGen[i]);
      if (same && (this.selectionNation === 0 || this.formNation[i] === this.selectionNation)) continue;
      this.selectedFormations.delete(id);
      dropped = true;
    }
    if (dropped) this.onSelectionDropped?.();
    const p = this.proxies;
    p.reserve(f.count);
    p.originX = Math.floor(this.geo.w / 2);
    p.originY = Math.floor(this.geo.h / 2);
    this.heroKinds.clear();
    this.heroStandIns.length = 0;
    for (let i = 0; i < f.count; i++) {
      const o = i * PROXY_STRIDE;
      // A hero's picture (ROADMAP R288): by its template's name.
      if (this.heroAt(i)) {
        this.heroKinds.set(this.formIds[i]!, heroKindOf(this.templates[this.formTemplate[i]!]!.nameKey));
        this.heroStandIns.push(i);
      }
      // The stand-in sprites of T2 and T3 (`drawSprites`): where the block stands.
      const b = i * BLOCK_STRIDE;
      p.data[o] = f.block[b + 2]! - p.originX;
      p.data[o + 1] = f.block[b + 3]! - p.originY;
      // Unwrap across the seam so interpolation never sweeps the whole map.
      p.data[o + 2] = this.unwrapped(f.block[b]!, f.block[b + 2]!) - p.originX;
      p.data[o + 3] = f.block[b + 1]! - p.originY;
      p.data[o + 4] = f.facing[i]!;
      p.data[o + 5] = MARKER_CELLS * sizeScale;
      p.data[o + 6] = 0;
      p.data[o + 7] = 1;
      const col = this.nationColor(f.nation[i]!);
      p.colors[i * 4] = (col >> 16) & 255;
      p.colors[i * 4 + 1] = (col >> 8) & 255;
      p.colors[i * 4 + 2] = col & 255;
      p.colors[i * 4 + 3] = 255;
      p.flagSlots[i] = this.flagAtlas.slotOf(f.nation[i]!);
      // A hero's stand-in at twice its kind's size (PLAN 7.184b2).
      p.states[i] = this.heroAt(i) ? HERO_BIT : 0;
    }
    p.upload(f.count);
    // The elements of the snapshot before, for the tanks lost since (PLAN 3.6d). Not across a
    // load: the snapshot before is of another game, whichever way the clock went (PLAN 3.7n).
    const elementsBefore = this.loaded ? null : this.elementSection;
    this.loaded = false;
    this.uploadElements(s.elements);
    this.dirty = true;
    // The sprites' clock starts with a new tick. A snapshot of the tick in hand (a new
    // subscription, a pause, another speed) brings the same step again: they go on from where
    // they are, at the new tick length (PLAN 2.7h).
    // A pause has no tick length. The sprites finish the step they are on at the length it had,
    // and then stand (PLAN 2.7y): put at the tick's end at once, every marching sprite jumped by
    // the rest of its step in the frame of the pause.
    // At Max the step is as long as snapshots of new ticks come apart (R53p, ADR-891).
    const step = this.stepMs(s, arrived);
    if (s.tick !== this.lastTick) {
      this.snapArrival = arrived;
      this.tickMs = step;
    } else if (step > 0 && step !== this.tickMs) {
      this.snapArrival = arrived - this.tickProgress(arrived) * step;
      this.tickMs = step;
    }
    const shots = this.fire.add(s.fires.count, s.fires.data, arrived, s.tickMs, this.geo, this.figureOfShooter());
    if (shots > 0) this.turretAims.add(this.fire.shots.slice(-shots), arrived, s.tickMs);
    this.firesDropped = s.fires.dropped;
    this.wrecks.add(s.events.count, s.events.data, arrived, s.tick);
    this.deadBalls.add(s.events.count, s.events.data, arrived, (id) => {
      const i = this.elementIdBefore.indexOf(id);
      return i < 0 ? -1 : this.elementNationBefore[i]!;
    });
    this.airFx.add(s.events.count, s.events.data, arrived);
    this.nukeFx.add(s.events.count, s.events.data, arrived);
    if (this.onBattle) this.onBattle(this.battleHeard(s, arrived, shots));
    // A tank lost under fire burns: the snapshot says which elements were fired at, the fire
    // records only of the shots with an end in the box (PLAN 3.6e5). What a battalion, a battery
    // and a half-track company lose lies there too (PLAN 3.11d).
    this.hulls.add(elementsBefore, s.elements, arrived, s.tick);
    this.lastTick = s.tick;
    this.snapshots++;
  }

  /**
   * A game was loaded into this one (`SimClient.onLoad`; PLAN 3.7n). The worker's reply to the
   * load comes before the first snapshot of the loaded game, and after the last of the game
   * before. What the view drew of that game's fighting is gone with it: its hulls, wrecks and
   * shots, and the turrets turned to them. The loaded game's first snapshot makes no hull: the
   * elements in hand are not its own of an hour before. The tick does not tell a load: a later
   * save of the same game has the same elements by id, formation and size.
   */
  private worldLoaded(): void {
    this.loaded = true;
    this.hulls.clear();
    this.wrecks.clear();
    this.deadBalls.clear();
    this.airFx.clear();
    this.nukeFx.clear();
    this.fire.clear();
    this.turretAims.clear();
    this.dirty = true;
  }

  /**
   * The length of the step a snapshot starts, ms: its tick's length at a fixed speed; at Max (R53p, ADR-891) the gap
   * between snapshots of new ticks, smoothed, and so for the pause's snapshot of new ticks at Max; else 0 paused.
   * A snapshot of the tick in hand leaves the gap as it was.
   */
  /**
   * What snapshot `s` brings of the battles in view (R292c): its `shots` new shots and the air's new marks (born at
   * `now`), each with where on the screen it is (0 left to 1 right), the formations in view in contact, and how many km
   * the view is across. Only what is on the screen: a shot the view would cull is not heard either.
   */
  private battleHeard(s: Snapshot, now: number, shots: number): BattleHeard {
    const cam = this.controller.cam;
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    const offs = this.geo.wrapX ? [-this.geo.w, 0, this.geo.w] : [0];
    const panOf = (x: number, y: number): number | null => {
      for (const off of offs) {
        const [sx, sy] = worldToScreen(cam, x + off, y, vw, vh);
        if (sx >= 0 && sy >= 0 && sx <= vw && sy <= vh) return vw > 0 ? sx / vw : 0.5;
      }
      return null;
    };
    const voices: BattleVoice[] = [];
    const powder = this.fire.powder;
    const rides = this.ridersOf(s, powder && shots > 0);
    for (const shot of shots > 0 ? this.fire.shots.slice(-shots) : []) {
      const pan = panOf(shot.x0, shot.y0);
      if (pan !== null) voices.push({ kind: shotSound(shot.weapon, powder, rides.has(shot.shooter)), at: shot.start, pan });
    }
    // The air's marks of this snapshot: a dogfight, a strike's bombs, flak (`airSoundOf`); spread over its first 600 ms.
    for (const m of this.airFx.marks) {
      const kind = m.born === now ? airSoundOf(m.kind) : null;
      if (kind === null) continue;
      const pan = panOf(m.x, m.y);
      if (pan !== null) voices.push({ kind, at: now + (m.seed % 600), pan });
    }
    // The formations in view in contact, each where it is on the screen: the rumble's and the far front's (R312).
    const contacts: number[] = [];
    const f = s.formations;
    for (let i = 0; i < f.count; i++) {
      if ((f.flags[i]! & FormationFlag.engaged) === 0) continue;
      const pan = panOf(f.x[i]!, f.y[i]!);
      if (pan !== null) contacts.push(pan);
    }
    return { now, metresPerPx: this.metresPerPx, voices, engaged: contacts.length, paused: s.paused, kmAcross: (this.metresPerPx * vw) / 1000, contacts, ...(powder ? { powder } : {}) };
  }

  /** The elements of `s` that ride (R556: their fire is a sortie of horse), where `asked`; none otherwise. */
  private ridersOf(s: Snapshot, asked: boolean): ReadonlySet<number> {
    const riders = new Set<number>();
    const e = s.elements;
    for (let i = 0; asked && i < e.count; i++) if (e.frame[i] === Frame.horse) riders.add(e.id[i]!);
    return riders;
  }

  private stepMs(s: Snapshot, arrived: number): number {
    if (s.tickMs > 0) {
      this.maxArrival = -1;
      return s.tickMs;
    }
    if (s.speed !== 'max') {
      this.maxArrival = -1;
      return 0;
    }
    if (s.paused) {
      // A pause at Max comes with the ticks run before it: they are a step of the pace, and then the sprites stand.
      const step = s.tick !== this.lastTick && this.maxArrival >= 0 ? this.maxGapMs : 0;
      this.maxArrival = -1;
      return step;
    }
    if (s.tick !== this.lastTick) {
      const gap = this.maxArrival < 0 ? 0 : arrived - this.maxArrival;
      // A stall (a hidden tab, a busy machine) counts as a second at most. A pace taken wrong makes the sprites slower
      // or faster, never jump: each step starts where they are drawn.
      const g = Math.min(gap, MAX_GAP_CAP_MS);
      if (g > 0) this.maxGapMs = this.maxGapMs > 0 ? this.maxGapMs + (g - this.maxGapMs) * MAX_GAP_WEIGHT : g;
      this.maxArrival = arrived;
    }
    return this.maxGapMs;
  }

  /**
   * At Max (R53p, ADR-891): the snapshot's sprites start their step where those of the snapshot before are drawn at
   * `t`, by element id and by formation id and generation; one not in the snapshot before stands where it is. The
   * snapshot's own places a tick before would make each glide an hour of the several the snapshot is on and jump the
   * rest. Its arrays are written in place: the worker writes them all again for the next.
   */
  private glideFrom(s: Snapshot, t: number): void {
    const e = s.elements;
    const before = new Map<number, number>();
    for (let j = 0; j < this.elementId.length; j++) before.set(this.elementId[j]!, j);
    for (let i = 0; i < e.count; i++) {
      const j = before.get(e.id[i]!);
      if (j === undefined) {
        e.prevX[i] = e.x[i]!;
        e.prevY[i] = e.y[i]!;
        continue;
      }
      const px = this.elementPrevX[j]!;
      const x = this.unwrapped(this.elementX[j]!, px);
      e.prevX[i] = this.unwrapped(px + (x - px) * t, e.x[i]!);
      e.prevY[i] = this.elementPrevY[j]! + (this.elementY[j]! - this.elementPrevY[j]!) * t;
    }
    const f = s.formations;
    const formBefore = new Map<number, number>();
    for (let j = 0; j < this.formIds.length; j++) formBefore.set(this.formIds[j]!, j);
    const lerp = (a: number, b: number): number => a + (b - a) * t;
    for (let i = 0; i < f.count; i++) {
      const o = i * BLOCK_STRIDE;
      const j = formBefore.get(f.id[i]!);
      if (j === undefined || this.formGen[j] !== f.generation[i]) {
        f.prevX[i] = f.x[i]!;
        f.prevY[i] = f.y[i]!;
        f.block[o + 2] = f.block[o]!;
        f.block[o + 3] = f.block[o + 1]!;
        continue;
      }
      f.prevX[i] = this.unwrapped(lerp(this.formPrevX[j]!, this.unwrapped(this.formX[j]!, this.formPrevX[j]!)), f.x[i]!);
      f.prevY[i] = lerp(this.formPrevY[j]!, this.formY[j]!);
      f.block[o + 2] = this.unwrapped(lerp(this.blockPrevX[j]!, this.unwrapped(this.blockX[j]!, this.blockPrevX[j]!)), f.block[o]!);
      f.block[o + 3] = lerp(this.blockPrevY[j]!, this.blockY[j]!);
    }
  }

  /**
   * How far the sprites are on their way from the tick before to the tick in hand at `now`, 0–1.
   * A tick that came while the game was paused has no length: they stand where it has them. At Max the step is the
   * gap between snapshots (R53p). A pause in a tick with a length lets them finish the step (PLAN 2.7y).
   */
  tickProgress(now = performance.now()): number {
    return this.tickMs > 0 ? Math.max(0, Math.min(1, (now - this.snapArrival) / this.tickMs)) : 1;
  }

  /** Switches the map mode (a palette swap: no id texture is re-uploaded). */
  setMapMode(mode: MapMode): void {
    if (mode === this.mapMode) return;
    this.mapMode = mode;
    this.map.fillMode = mode === 'terrain' ? 1 : mode === 'revolts' ? 2 : mode === 'seaControl' ? 3 : mode === 'airControl' ? 4 : mode === 'fallout' ? 5 : 0;
    this.applyPalette();
    this.dirty = true;
  }

  private applyPalette(): void {
    // A time-lapse's colours are each nation's own, those gone since too (ROADMAP R143b): restored when it closes.
    if (this.lapse) return;
    const overlords = new Set(this.overlordOf.values());
    const colorOf = (id: number): number | null => (id !== 0 ? (this.ownColor.get(id) ?? null) : null);
    let maxIncome = 0;
    for (const v of this.income.values()) maxIncome = Math.max(maxIncome, v);
    const sel = this.selected;
    const ownInk = ownColours(this.mapMode, sel !== 0);
    this.nameInks.clear();
    for (const [id, own] of this.ownColor) {
      const n = {
        own,
        allianceLeader: colorOf(this.allianceLeader.get(id) ?? 0),
        overlord: colorOf(this.overlordOf.get(id) ?? 0),
        hasPuppets: overlords.has(id),
        atWar: this.atWar.has(id),
        relation: this.relationTo(sel, id),
        incomeT: maxIncome > 0 ? Math.log1p(Math.max(0, this.income.get(id) ?? 0)) / Math.log1p(maxIncome) : 0,
      };
      const colour = modeColor(this.mapMode, n);
      this.map.setColor(id, colour);
      if (!ownInk) this.nameInks.set(id, landInk(landColor(this.mapMode, colour)));
    }
  }

  /** Relation of `id` to the selected nation `sel` (diplomacy mode, PLAN 1.30). */
  private relationTo(sel: number, id: number): Relation {
    if (sel === 0) return 'none';
    if (id === sel) return 'self';
    if (this.warPairs.has(sel < id ? sel * 65536 + id : id * 65536 + sel)) return 'enemy';
    const al = this.allianceLeader.get(sel) ?? 0;
    if (al !== 0 && this.allianceLeader.get(id) === al) return 'ally';
    if (this.overlordOf.get(id) === sel || this.overlordOf.get(sel) === id) return 'subject';
    return 'neutral';
  }

  /** Display name of nation `id` from the label data (null if it has no label). */
  nationName(id: number): string | null {
    const d = this.labelData;
    if (!d) return null;
    for (let i = 0; i < d.names.length; i++) if (d.data[i * LABEL_STRIDE] === id) return d.names[i]!;
    return null;
  }

  /**
   * Called on every choice of a nation, the one already selected among them (R184, critic run 82, R82-B2: the nation whose
   * panel Relations hid, chosen again from the Ranking, changed nothing and got no panel).
   */
  onChoose: (id: number) => void = () => {};

  /** Selects a nation (0 = none): diplomacy mode colours relations to it. */
  select(id: number): void {
    this.onChoose(id);
    if (id === this.selected) return;
    this.selected = id;
    this.onSelect(id);
    this.applyPalette();
    this.dirty = true;
  }

  /** The nation controlling the cell under a CSS-px point, 0 for none. */
  /**
   * Map click hook (God tools PLAN 1.32b, player orders PLAN 1.33a): the clicked cell, the CSS-px
   * point and Shift; returns true to consume the click.
   */
  onPick: ((x: number, y: number, sx: number, sy: number, shift: boolean, touch?: boolean) => boolean) | null = null;

  /**
   * The hover at the canvas's point (`sx`, `sy`), as a mouse's there (ROADMAP R34k3; critic run 39, R39-N2: a touch
   * screen has no hover, and the landing an order goes to was never shown before the tap ordered it): a tap's.
   * It stays until the next finger down.
   */
  hoverAt(sx: number, sy: number): void {
    const r = this.canvas.getBoundingClientRect();
    this.mouseAt = { x: r.left + sx, y: r.top + sy };
    this.readHover();
  }
  /**
   * A click of the secondary button (no drag: a drag of it pans) at CSS px (sx, sy) of the map
   * and the page's (cx, cy), with the nation of the ground there (the player's menu of a nation).
   */
  onContextClick: ((nation: number, sx: number, sy: number, cx: number, cy: number) => void) | null = null;
  /** Asked at a tap (PLAN 7.175d): true when the phone's Diplomacy toggle was on, and the tap opens the menu (`onContextClick`). */
  menuTap: (() => boolean) | null = null;
  /**
   * Asked at a click that gives no order and picks no formation, before it selects the nation there (ADR-1264): true when
   * it opened that nation's menu at the page's (cx, cy) instead (a touch screen, a nation played, the tap on another's).
   */
  tapMenu: ((nation: number, cx: number, cy: number) => boolean) | null = null;

  /** The tool that paints on a primary-button drag, if any (PLAN 1.44; the editor's brush and line). */
  paint: PaintDrag | null = null;

  /** Whether the map renders east–west wrap copies (looping map; PLAN 1.39b1 option). */
  get wrapsX(): boolean {
    return this.geo.wrapX;
  }

  /** Unit-size setting (PLAN 1.39a): multiplies formation marker sizes. */
  unitScale = 1;

  /** Unit-look setting (PLAN 7.174, ADR-777): countryballs or the classic sprites and markers. */
  unitLook: UnitLook = DEFAULT_UNIT_LOOK;

  /** Asks for a redraw on the next frame. */
  requestDraw(): void {
    this.dirty = true;
  }

  /** The formation whose panel is open, or 0 (PLAN 2.14f3): its marker at T1 and its tag at T2 and T3 have a frame. */
  private picked = 0;
  /** The hero counter last clicked and the place in its fold of the hero it opened (`formationPick`). */
  private foldRound: { key: string; at: number } | null = null;
  get pickedFormation(): number {
    return this.picked;
  }
  set pickedFormation(id: number) {
    if (id === this.picked) return;
    this.picked = id;
    this.dirty = true;
  }

  /** The landings an order over the sea under the cursor is for, each marked (ADR-827, ROADMAP R27b, R28b; `SeaHint.marks`). */
  private marks: LandingMark[] = [];
  /** Each of `landingMarks` off the screen: the edge arrow pointing the way to it, CSS px; null where it is on it (ROADMAP R34k2). */
  landingEdges: ({ x: number; y: number } | null)[] = [];
  get landingMarks(): LandingMark[] {
    return this.marks;
  }
  set landingMarks(m: LandingMark[]) {
    if (m.length === this.marks.length && m.every((k, i) => k.water === this.marks[i]!.water && k.land === this.marks[i]!.land && k.same === this.marks[i]!.same)) return;
    this.marks = m;
    if (m.length === 0) this.landingEdges = [];
    this.dirty = true;
  }
  /** The first of `landingMarks`, or null. */
  get landingMark(): LandingMark | null {
    return this.marks[0] ?? null;
  }

  /** Player-selected formations (PLAN 1.33a), ringed on the overlay. */
  readonly selectedFormations = new Set<number>();
  /** Whose the selected formations are (0 = anyone's): one of another nation leaves the selection. */
  selectionNation = 0;
  /** Called when a snapshot took formations out of the selection. */
  onSelectionDropped: (() => void) | null = null;
  /** A selection box drawn by the player (`formationsInBox`): its formations, to add or (Ctrl+Shift) to take out. Null: no boxes. */
  onBoxSelect: ((ids: number[], remove: boolean) => void) | null = null;
  /** The selection box being drawn, CSS px of the map: from its press to the pointer; `active` once it is a box and not a click. */
  box: { id: number; x0: number; y0: number; x1: number; y1: number; remove: boolean; active: boolean; touch: boolean } | null = null;
  /** The screen boxes of the selected formations' elements in the frame drawn (`drawFormationTags`), per copy of the map. */
  private selectionBoxes: [number, number, number, number][] = [];
  /** The selection's marks drawn in the last frame, CSS px (tests): a frame around a T1 marker, a ring where none is drawn, a frame around the elements close in. */
  selectionMarks: { kind: 'ring' | 'marker' | 'frame' | 'wing'; x0: number; y0: number; x1: number; y1: number }[] = [];
  /** Where the wing selected in the Actions tab is (world cells), for its mark (ADR-767); null: none. */
  markedWing: (() => [number, number] | null) | null = null;
  /** The followed wing's id (ROADMAP R81g): while its planes are drawn in the view, its mark stands on them. */
  markedWingId: (() => number | null) | null = null;
  private formIds = new Uint32Array(0);
  /** Each formation's `generation` (PLAN 7.4f23): which formation of an id was selected. */
  private formGen = new Uint32Array(0);
  private formNation = new Uint16Array(0);
  private formX = new Float64Array(0);
  private formY = new Float64Array(0);
  /**
   * Where each formation's block stands (PLAN 3.11a): its elements' middle, which for one in
   * contact is up to `DEPLOY_REACH` from `formX`, `formY`, the place of its T1 marker.
   */
  private blockX = new Float64Array(0);
  private blockY = new Float64Array(0);
  /** Where the marker and the block stood a tick before, for the place a followed formation is drawn at (`followPoint`). */
  private formPrevX = new Float64Array(0);
  private formPrevY = new Float64Array(0);
  private blockPrevX = new Float64Array(0);
  private blockPrevY = new Float64Array(0);
  private formStrength = new Uint32Array(0);
  private formTemplate = new Uint16Array(0);
  /** A hero's health in percent, NO_HEALTH for any other formation (ROADMAP R11). */
  private formHealth = new Uint8Array(0);
  private formFlags = new Uint8Array(0);
  /** What each formation's block faces, radians (PLAN 7.11a: the line of contact). */
  private formFacing = new Float32Array(0);
  private formTarget = new Uint32Array(0);
  /** Each formation's enemy in contact (PLAN 7.34d), 0 for none. */
  private formEnemy = new Uint32Array(0);
  /** The ways left of the fleets under way (PLAN 4.7d; `Snapshot.formations.way`). */
  private formWayStart = new Uint32Array(1);
  private formWay = new Float32Array(0);
  /** Where each formation on an advance presses on the front, `x, y` in cells by twos; NaN for the others (ROADMAP R241). */
  private formFront = new Float32Array(0);
  private majors = new Float32Array(0);
  /** The cells being taken, as the snapshot packs them (ROADMAP R105), and how many glows the last frame drew of them. */
  taking = new Uint32Array(0);
  takingDrawn = 0;
  /** The glow of ground being taken drawn (a test's switch). */
  takingShown = true;
  /** The voyages over the sea (ROADMAP R17c; `Snapshot.voyages`). */
  private voyages = new Float32Array(0);
  /** The commanders of the last snapshot (ROADMAP R553b), and their plates as the last frame drew them, CSS px (clicks, names, tests). */
  private commanders: readonly SnapshotCommander[] = [];
  commanderPlates: CommanderPlate[] = [];
  /** The way each looks, by his row: that of his last move. */
  private readonly commanderLook = new Map<number, 1 | -1>();
  /** The plate last clicked, by its men's formations, and the place in it of the one it opened (as `foldRound`). */
  private plateRound: { key: string; at: number } | null = null;
  private seas = new Float32Array(0);
  /** The sieges that go on (ROADMAP R528; `Snapshot.sieges`), and their marks as last drawn. */
  private sieges = new Float32Array(0);
  siegeMarks: SiegeMark[] = [];
  private siegeRows(): Float32Array[] {
    return Array.from({ length: this.sieges.length / SIEGE_STRIDE }, (_, i) => this.sieges.subarray(i * SIEGE_STRIDE, (i + 1) * SIEGE_STRIDE));
  }
  /** The player's landings held at sea (ROADMAP R53e; `Snapshot.holds`). */
  private holds = new Float32Array(0);
  /** The breakthrough corridors in force (ROADMAP R53e; `Snapshot.corridors`). */
  private corridors = new Float32Array(0);
  private raids = new Float32Array(0);
  private raidKey = '';
  private corridorKey = '';
  /** Cells with fallout in the last message (PLAN 6.3c; tests). */
  falloutCells = 0;
  /** Who holds each air zone's air, by zone (PLAN 5.7c; 0 none, `AIR_CONTESTED`). */
  airHolder = new Uint16Array(0);
  /** The air zone of each cell (PLAN 5.7c), as the worker sent it. */
  airZoneOf = new Uint16Array(0);
  /** The sorties in the air (PLAN 5.7a, SORTIE_STRIDE each), their launches from the snapshot's tick. */
  private sorties = new Float32Array(0);
  private seaKey = '';
  /** Called when the sea battles going on change (PLAN 4.10b; the ticker's rows). */
  onSeaBattles: (battles: SeaBattleView[]) => void = () => {};
  /** The breakthrough corridors in force (`Snapshot.corridors`), told when they change (ROADMAP R286). */
  onCorridors: (rows: Float32Array) => void = () => {};
  /** A carrier's strikes out of a sea battle, when the set changes (PLAN 7.154a). */
  onCarrierRaids: (raids: CarrierRaidView[]) => void = () => {};
  /** Where the sea battles' marks were drawn in the last frame (tests). */
  seaMarks: { x: number; y: number }[] = [];
  /** Where the held landings' marks were drawn in the last frame (ROADMAP R53e; tests). */
  holdMarks: HoldMark[] = [];
  /** Where the breakthrough corridors were drawn in the last frame (ROADMAP R53e; tests). */
  corridorMarks: CorridorMark[] = [];
  /** The sorties placed on screen at the last frame (PLAN 5.7a), for tests. */
  sortieMarks: PlacedSortie[] = [];
  /** The air's fights, bombs and flak (PLAN 5.7b). */
  airFx = new AirFx();
  /** Nuclear bursts' flash, shockwave and cloud (PLAN 6.6b). */
  nukeFx = new NukeFx();

  /** Sea control (PLAN 4.10c): each cell's zone, each zone's holder and sea's name, as the worker sent them. */
  private seaZoneOf = new Uint16Array(0);
  private seaHolder = new Uint16Array(0);
  private seaNames: string[] = [];
  private seaHovered = -1;
  /** The holders of the seas and how many zones each holds, the most first (the legend). */
  onSeaHolders: (holders: { id: number; zones: number }[]) => void = () => {};
  /** The zone under the cursor in the sea-control mode, or null off the sea (the legend). */
  onSeaHover: (zone: { name: string; holder: number } | null) => void = () => {};

  /** The zone at (x, y), in cells, with its sea's name and holder; null where no zone is. */
  seaZoneAt(x: number, y: number): { zone: number; name: string; holder: number } | null {
    const { w, h } = this.geo;
    const cx = ((Math.floor(x) % w) + w) % w;
    const cy = Math.floor(y);
    if (cy < 0 || cy >= h || this.seaZoneOf.length !== w * h) return null;
    const zone = this.seaZoneOf[cy * w + cx]!;
    return zone === 0 ? null : { zone, name: this.seaNames[zone] ?? '', holder: this.seaHolder[zone] ?? 0 };
  }

  /** Tells the zone at (x, y) when it is another than the last (PLAN 4.10c; the pointer, tests). */
  hoverSea(x: number, y: number): void {
    const at = this.seaZoneAt(x, y);
    const key = at ? at.zone * 65536 + at.holder : 0;
    if (key === this.seaHovered) return;
    this.seaHovered = key;
    this.onSeaHover(at ? { name: at.name, holder: at.holder } : null);
  }

  /** The holders of the air zones and how many each holds, the most first (PLAN 5.10; `AIR_CONTESTED` for the contested). */
  onAirHolders: (holders: { id: number; zones: number }[]) => void = () => {};
  /** The air zone under the cursor in the air-superiority mode: its holder (0 none), or null where no zone is (the legend). */
  onAirHover: (zone: { holder: number } | null) => void = () => {};
  private airHovered = -1;

  /** The air zone at (x, y), in cells, with its holder; null where no zone is. */
  airZoneAt(x: number, y: number): { zone: number; holder: number } | null {
    const { w, h } = this.geo;
    const cx = ((Math.floor(x) % w) + w) % w;
    const cy = Math.floor(y);
    if (cy < 0 || cy >= h || this.airZoneOf.length !== w * h) return null;
    const zone = this.airZoneOf[cy * w + cx]!;
    return zone === 0 ? null : { zone, holder: this.airHolder[zone] ?? 0 };
  }

  /** Tells the air zone at (x, y) when it is another than the last, or its holder changed (PLAN 5.10; the pointer, tests). */
  hoverAir(x: number, y: number): void {
    const at = this.airZoneAt(x, y);
    const key = at ? at.zone * 65536 + at.holder : 0;
    if (key === this.airHovered) return;
    this.airHovered = key;
    this.onAirHover(at ? { holder: at.holder } : null);
  }

  /** Where formation `f`'s elements are drawn, cells, from the last snapshot (PLAN 5.9: a strike's bombs at T3). */
  elementPlaces(f: number): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < this.elementCount; i++) if (this.elementFormation[i] === f) out.push([this.elementX[i]!, this.elementY[i]!]);
    return out;
  }

  /** A carrier's strikes out of a sea battle, from the last snapshot (PLAN 7.154a). */
  carrierRaids(): CarrierRaidView[] {
    const out: CarrierRaidView[] = [];
    const r = this.raids;
    for (let i = 0; i + RAID_STRIDE <= r.length; i += RAID_STRIDE) out.push({ kx: r[i]!, ky: r[i + 1]!, tx: r[i + 2]!, ty: r[i + 3]!, by: r[i + 4]!, on: r[i + 5]!, ashore: r[i + 6] === 1, fleet: r[i + 7]!, both: { x: r[i + 8]!, y: r[i + 9]!, w: r[i + 10]!, h: r[i + 11]! } });
    return out;
  }

  /** The sea battles going on, from the last snapshot (PLAN 4.10b). */
  seaBattles(): SeaBattleView[] {
    const out: SeaBattleView[] = [];
    for (let i = 0; i + SEA_STRIDE <= this.seas.length; i += SEA_STRIDE) {
      const s = this.seas;
      out.push({ x: s[i]!, y: s[i + 1]!, r: s[i + 2]!, a: s[i + 3]!, b: s[i + 4]!, cx: s[i + 5]!, cy: s[i + 6]!, span: [s[i + 7]!, s[i + 8]!], pair: s[i + 11]! < 0 ? null : { x: s[i + 9]!, y: s[i + 10]!, w: s[i + 11]!, h: s[i + 12]! }, strike: s[i + 15]! > 0 ? { x: s[i + 13]!, y: s[i + 14]!, by: s[i + 15]!, both: { x: s[i + 20]!, y: s[i + 21]!, w: s[i + 22]!, h: s[i + 23]! } } : null, closing: s[i + 18]! < 0 ? null : { x: s[i + 16]!, y: s[i + 17]!, w: s[i + 18]!, h: s[i + 19]! } });
    }
    return out;
  }
  private templates: TemplateInfo[] = [];
  /** The nation names' glyphs, each drawn once at a size of the ladder (PLAN 7.4f29). */
  readonly glyphSprites = new GlyphSprites();
  /** While fingers pinch, each nation name's ladder size, held (ADR-1244); undefined between pinches. */
  private heldNameSizes: Map<number, number> | undefined;
  /** T1 markers drawn last frame, CSS px (tests), and the layer's opacity (PLAN 2.1). */
  markerRects: PlacedMarker[] = [];
  /** The stacks of the T1 markers: which are in one, and the fade of a change (PLAN 2.7s1). */
  readonly markerStacks = new MarkerStacks();
  markerOpacity = 0;
  /** T0 counters (PLAN 2.2). */
  readonly counters = new CounterLayer();
  /** The counters of nations at peace beyond QUIET_FROM_M (ROADMAP R108): a layer of their own, under the others, fading out. */
  readonly quietCounters = new CounterLayer();
  /** Nations at peace keep their counters at the world's zoom (a test's switch: as before R108). */
  quietCountersKept = false;
  /**
   * Which of two unit layers shows at each tier boundary, and the cross-fade between them (PLAN
   * 1.45a, 2.7b): T0 counters ↔ T1 markers, T1 markers ↔ T2 element sprites, T2 sprites ↔ T3
   * individuals.
   */
  readonly handover = new TierHandover(T1_MAX_M);
  readonly tactical = new TierHandover(T1_MIN_M, MORPH_MS);
  readonly close = new TierHandover(T3_MAX_M);
  /** The nearer layer's share at each of them, in the frame being drawn (`tierShares`). */
  readonly shares = { markers: 0, elements: 0, individuals: 0 };
  /** The markers on their way into the sprites, in the frame being drawn (PLAN 2.7c). */
  morph: MarkerMorph = AT_REST;
  /** The fire of the elements in view at T2 (PLAN 2.4), and the worker's count of fires it dropped. */
  readonly fire = new FireFx();
  firesDropped = 0;
  /** Where the turrets of the tanks that fire point (PLAN 3.6b). */
  readonly turretAims = new TurretAims();
  /** The ends of elements at T2 and the wrecks they leave (PLAN 2.4b). */
  readonly wrecks = new WreckFx();
  /** The balls of the elements destroyed (PLAN 7.174e): drawn in the ball look only. */
  readonly deadBalls = new DeadBalls();
  /** The tanks lost between two snapshots, where they stood: burning, or left behind (PLAN 3.6d); and the fallen, the guns and the half-tracks (PLAN 3.11d). */
  readonly hulls = new HullFx();

  /**
   * True while a unit layer still animates: a counter split, merge or fold, a handover between
   * two tiers, a capital flag making way for a counter, a shot on its way, a turret off its
   * hull's facing, or the burst of an element's end. (A wreck then lies and smokes for seconds: `frame` keeps drawing for it,
   * but it is not a change to wait for.)
   */
  unitsAnimating(now = performance.now()): boolean {
    const handing = this.handover.animating(now) || this.tactical.animating(now) || this.close.animating(now) || this.flagsIn.animating(now) || this.cityLabels.animating(now) || this.nameStates.animating(now);
    return this.counters.animating(now) || this.quietCounters.animating(now) || this.markerStacks.animating(now) || handing || running(now, this.flagMoveStart, FLAG_MOVE_MS) || this.fire.animating(now) || this.turretAims.animating(now) || this.wrecks.bursting(now) || this.airFx.animating(now) || this.nukeFx.animating(now);
  }

  /** Opacity of the element sprites, their figures and their fire in the frame being drawn: in as the T1 markers go out. */
  get elementOpacity(): number {
    return this.shares.elements;
  }

  /**
   * The layers' shares for a frame at `now`: each handover is asked once a frame. The figures
   * of T3 are built here, in the frame the close tier wants them, from the elements at hand: a
   * snapshot subscribed at T3 is a frame or two away, and the cross-fade needs both layers.
   */
  private tierShares(now: number): void {
    const m = this.metresPerPx;
    // A pinch's frames keep the unit layer they began with (ADR-1246): no counters giving way to markers, nor markers
    // shrinking into sprites, under moving fingers; the change, if the zoom still wants it, comes with the lift.
    const hold = this.controller.pinching;
    this.shares.markers = this.handover.share(m, now, hold);
    // T1 ↔ T2 in two parts: the box and the sprites cross-fade first, then the bar goes.
    const change = markerMorph(this.tactical.linear(m, now, hold));
    this.shares.elements = change.elements;
    this.morph = change.morph;
    const wanted = m <= (this.close.near ? T3_MAX_M * ZOOM_HYSTERESIS : T3_MAX_M);
    // The countryballs are one ball an element at T3 too (SPEC 8.2): their look draws no figures,
    // so none is built or uploaded in it (ADR-1154). Figures built in Classic before a switch are
    // let go, so that neither their turrets are turned nor their muzzles fire; a switch back to
    // Classic builds them again from the section kept.
    const balls = this.unitLook === 'balls';
    if (balls && this.individualCount > 0) {
      this.individualCount = 0;
      this.individualTurrets = 0;
      this.individualsBuilt = false;
    }
    // The figures are drawn while the close tier is on and while it fades out: for as long,
    // they are of the snapshot in hand (PLAN 2.7j).
    if (!balls && (wanted || this.close.animating(now)) && !this.individualsBuilt && this.elementSection) this.buildIndividuals(this.elementSection);
    // Which of the two close layers shows is a matter of the zoom, with one exception: elements
    // whose figures cannot be drawn (their section not kept yet, or more figures than the cap)
    // keep their sprites. Where there are no elements at all there is nothing to keep, and the
    // close tier stays as the zoom has it (PLAN 2.7p). It went off there, and a pan onto a
    // formation turned it on again with its fade: 250 ms of element sprites at the zoom of figures.
    // The balls stand for their elements at either tier, so in their look the zoom alone decides.
    const figures = balls || (this.individualsBuilt && this.individualCount > 0);
    this.shares.individuals = this.close.share(figures || this.elementCount === 0 ? m : Infinity, now);
    this.individualsShown = this.close.near === true;
  }
  /** The last frame drawn left a unit animation unfinished (see `frameAt`). */
  private unitsAnimated = false;

  /** Element sprites (PLAN 2.3) from the snapshot's interest-managed elements section. */
  private readonly elementProxies: ProxyRenderer;
  /** Elements in the last snapshot (tests). */
  elementCount = 0;
  elementTruncated = false;
  elementId = new Uint32Array(0);
  elementFormation = new Uint32Array(0);
  elementX = new Float64Array(0);
  /** Each element's nation (PLAN 7.174e), and the ids and nations of the snapshot before. */
  elementNation = new Uint16Array(0);
  private elementIdBefore = new Uint32Array(0);
  private elementNationBefore = new Uint16Array(0);
  elementY = new Float64Array(0);
  /** Where each element's step starts, as uploaded (at Max where it was drawn when the snapshot came; R53p). */
  elementPrevX = new Float64Array(0);
  elementPrevY = new Float64Array(0);
  elementStrength = new Uint16Array(0);
  /** The flags of each element's formation, as the snapshot carried them (`FormationFlag`; tests). */
  elementFlags = new Uint8Array(0);
  /** The units of each element when whole, as the snapshot carried them (tests). */
  elementSize = new Uint16Array(0);
  /** The opacity element sprite `i` was uploaded with: what is left of the element (tests). */
  elementAlpha(i: number): number {
    return this.elementProxies.data[i * PROXY_STRIDE + 7]!;
  }
  /** The facing element sprite `i` was uploaded with, radians (tests). */
  elementFacing(i: number): number {
    return this.elementProxies.data[i * PROXY_STRIDE + 4]!;
  }
  /** The flag-atlas slot element sprite `i` was uploaded with (PLAN 7.174b; tests). */
  elementFlagSlot(i: number): number {
    return this.elementProxies.flagSlots[i]!;
  }
  /** The ball state element sprite `i` was uploaded with (`BallState` bits; PLAN 7.174e; tests). */
  elementBallState(i: number): number {
    return this.elementProxies.states[i]!;
  }
  /** The aim of element `i`'s turret as last uploaded, radians, or null for an element without one (PLAN 7.174d; tests). */
  elementTurretAim(i: number): number | null {
    for (let k = 0; k < this.elementTurrets; k++) if (this.elementTurretOwner[k] === i) return this.elementProxies.data[(this.elementCount + k) * PROXY_STRIDE + 4]!;
    return null;
  }
  /** The side of element `i`'s ball in CSS px, by the ball program's rule (PLAN 7.174d; tests). */
  elementBallPx(i: number): number {
    return Math.max(ELEMENT_CELLS * sizeScale * this.controller.cam.scale, ELEMENT_MIN_PX, BALL_FRAME_MIN_PX[this.elementFrame(i)]!) * this.unitScale * this.elementHeroScale(i);
  }
  /** HERO_SCALE for element sprite `i` of a hero, else 1 (PLAN 7.184b2). */
  elementHeroScale(i: number): number {
    return (this.elementProxies.states[i]! & HERO_BIT) !== 0 ? HERO_SCALE : 1;
  }
  /** Whether element sprite `i` was uploaded as walking (tests). */
  elementWalks(i: number): boolean {
    return this.elementProxies.data[i * PROXY_STRIDE + 6]! % 1 > 0.25;
  }
  /** The atlas frame element sprite `i` and figure `j` were uploaded with (`Frame`; tests). */
  elementFrame(i: number): number {
    return Math.floor(this.elementProxies.data[i * PROXY_STRIDE + 6]!);
  }
  individualFrame(j: number): number {
    return Math.floor(this.individualProxies.data[j * PROXY_STRIDE + 6]!);
  }
  /** Whether figure `j` was uploaded as walking (tests). */
  individualWalks(j: number): boolean {
    return this.individualProxies.data[j * PROXY_STRIDE + 6]! % 1 > 0.25;
  }
  /** The tint of element sprite `i` as it was uploaded: [r, g, b] (tests). */
  elementTint(i: number): [number, number, number] {
    const c = this.elementProxies.colors;
    return [c[i * 4]!, c[i * 4 + 1]!, c[i * 4 + 2]!];
  }
  /** The wakes uploaded with the element sprites (PLAN 4.7b; tests). */
  elementWakes = 0;
  /** The last subscription sent (tests). */
  subscription: Subscription | null = null;
  private lastSub = '';
  private lastSubAt = -1;

  private uploadElements(e: SnapshotElements): void {
    const p = this.elementProxies;
    this.elementCount = e.count;
    this.elementTruncated = e.truncated;
    // The nations of the elements before, for the balls of those this snapshot ends (PLAN 7.174e).
    this.elementIdBefore = this.elementId;
    this.elementNationBefore = this.elementNation;
    // Copies for tests (the snapshot buffers go back to the pool).
    this.elementId = e.id.slice(0, e.count);
    this.elementFormation = e.formation.slice(0, e.count);
    this.elementNation = e.nation.slice(0, e.count);
    this.elementX = e.x.slice(0, e.count);
    this.elementY = e.y.slice(0, e.count);
    this.elementPrevX = e.prevX.slice(0, e.count);
    this.elementPrevY = e.prevY.slice(0, e.count);
    this.elementStrength = e.strength.slice(0, e.count);
    this.elementFlags = e.flags.slice(0, e.count);
    this.elementSize = e.size.slice(0, e.count);
    // A tank is its hull and, after all the elements, its turret (PLAN 3.6a).
    let hulls = 0;
    for (let i = 0; i < e.count; i++) if (turretOf(e.frame[i]!) >= 0) hulls++;
    // And a ship under way its wake, after them (PLAN 4.7b).
    let ships = 0;
    for (let i = 0; i < e.count; i++) if (isShipFrame(e.frame[i]!) && marching(e.flags[i]!)) ships++;
    p.reserve(e.count + hulls + ships);
    const heroes = this.heroIdSet();
    this.heroElements.length = 0;
    p.originX = Math.floor(this.geo.w / 2);
    p.originY = Math.floor(this.geo.h / 2);
    for (let i = 0; i < e.count; i++) {
      const o = i * PROXY_STRIDE;
      if (heroes.has(e.formation[i]!)) this.heroElements.push(i);
      p.data[o] = e.prevX[i]! - p.originX;
      p.data[o + 1] = e.prevY[i]! - p.originY;
      p.data[o + 2] = this.unwrapped(e.x[i]!, e.prevX[i]!) - p.originX;
      p.data[o + 3] = e.y[i]! - p.originY;
      p.data[o + 4] = e.facing[i]!;
      p.data[o + 5] = ELEMENT_CELLS * sizeScale;
      // The walk is for a formation on the march: one that holds in contact stands (PLAN 2.11e).
      // Infantry in contact is down and firing (PLAN 2.14c2).
      p.data[o + 6] = shownFrame(e.frame[i]!, (e.flags[i]! & FormationFlag.engaged) !== 0) + (marching(e.flags[i]!) ? marchFraction(e.id[i]!) : 0);
      // What is left of the element: its share of its size (PLAN 2.11g; an empty one is gone from the sim).
      p.data[o + 7] = spriteAlpha(e.strength[i]!, e.size[i]!);
      p.colors.set(this.spriteRgba(e.nation[i]!, e.frame[i]!, e.x[i]!, e.y[i]!), i * 4);
      p.flagSlots[i] = this.flagAtlas.slotOf(e.nation[i]!);
      // The ball's face (PLAN 7.174e): angry while its formation is engaged, flinching while fired at.
      // Its losses (PLAN 7.178): cracks and plasters, by the share of its men left.
      // A hero's sprite is drawn twice its kind's size (PLAN 7.184b2).
      p.states[i] = ((e.flags[i]! & FormationFlag.engaged) !== 0 ? BallState.engaged : 0) | (e.hit[i] ? BallState.hit : 0) | (hurtLevel(e.strength[i]!, e.size[i]!) << HURT_SHIFT) | (heroes.has(e.formation[i]!) ? HERO_BIT : 0);
      // Men who lie down with an earlier time's hat on (ROADMAP R559): the classic sprite's business, a ball keeps its hat.
      if ((e.flags[i]! & FormationFlag.engaged) !== 0 && this.lying.has(e.nation[i]!) && isFootFrame(e.frame[i]!)) p.states[i]! |= LIES_BIT;
    }
    this.elementTurrets = hulls;
    this.elementTurretOwner = new Uint32Array(hulls);
    const withTurrets = appendTurrets(p.data, p.colors, e.count, this.elementTurretOwner);
    // A turret shakes with its hull's flinch, and is a hero's size with it.
    for (let k = 0; k < hulls; k++) p.states[e.count + k] = p.states[this.elementTurretOwner[k]!]!;
    // A wake takes its ship's state (a hero's size; the balls draw no wake).
    const all = appendWakes(p.data, p.colors, e.count, withTurrets, p.states);
    // Turrets and wakes have no flag (PLAN 7.174d draws a turret as its hull's barrel, no wake).
    p.flagSlots.fill(NO_FLAG_SLOT, e.count, all);
    this.elementWakes = all - withTurrets;
    p.upload(all);
    // Near T3 the section is kept, so that the figures can be built in the frame the close tier
    // comes in (`tierShares`); the snapshot's own arrays go back to the worker.
    this.elementsZoom = this.metresPerPx;
    this.elementSection = this.elementsZoom < T3_KEEP_M ? copyElements(e) : null;
    this.individualsBuilt = false;
  }

  /**
   * The turrets of the last snapshot's element sprites: instances `elementCount` and on of the
   * element layer, and the sprite each stands on (PLAN 3.6a; tests).
   */
  elementTurrets = 0;
  elementTurretOwner = new Uint32Array(0);
  /** The facing turret `k` of the element sprites and of the figures has in the instance data, radians (tests). */
  elementTurretFacing(k: number): number {
    return this.elementProxies.data[(this.elementCount + k) * PROXY_STRIDE + 4]!;
  }
  individualTurretFacing(k: number): number {
    return this.individualProxies.data[(this.individualCount + k) * PROXY_STRIDE + 4]!;
  }
  /**
   * The small frames' share in the element sprites of the last frame that drew them, 0–1
   * (`smallShare` of `elementPx`), and what element sprite `i` is drawn as at a share of 1
   * (`Frame`; PLAN 3.6e3b; tests). The turrets are not drawn there.
   */
  elementSmall = 0;
  elementSmallFrame(i: number): number {
    return smallFrameOf(this.elementFrame(i));
  }
  /** Whether the last frame turned turrets: the next one puts them back on their hulls. */
  private turretsTurned = false;

  /**
   * Turns the turrets of both sprite layers to where they point at `now` (PLAN 3.6b): the
   * facing of a turret's instance is written again, and the turrets uploaded if any changed.
   * Nothing is done while no tank in the view has fired for a while.
   */
  private turnTurrets(now: number): void {
    const turning = this.turretAims.animating(now);
    if (!turning && !this.turretsTurned) return;
    this.turretsTurned = turning;
    const layers = [
      { p: this.elementProxies, first: this.elementCount, n: this.elementTurrets, owner: this.elementTurretOwner, ids: this.elementId },
      { p: this.individualProxies, first: this.individualCount, n: this.individualTurrets, owner: this.individualTurretOwner, ids: this.individualOwner },
    ];
    for (const { p, first, n, owner, ids } of layers) {
      let changed = false;
      for (let k = 0; k < n; k++) {
        const h = owner[k]!;
        const o = (first + k) * PROXY_STRIDE + 4;
        const a = Math.fround(this.turretAims.angleAt(ids[h]!, p.data[h * PROXY_STRIDE + 4]!, now));
        if (p.data[o] === a) continue;
        p.data[o] = a;
        changed = true;
      }
      if (changed) p.uploadRange(first, n);
    }
  }

  /** The elements of the last snapshot, kept while the camera is near T3. */
  private elementSection: SnapshotElements | null = null;

  /**
   * The figure a shooter's volley leaves (PLAN 3.6c), for the shots of the snapshot in hand:
   * of the elements kept near T3. None while the camera is further out, and for a shooter the
   * view does not hold (fire is sent for a target in view too).
   */
  private figureOfShooter(): ((shooter: number, tick: number) => FiringFigure | null) | undefined {
    const e = this.elementSection;
    if (!e) return undefined;
    let index: Map<number, number> | null = null;
    let fit: Float32Array | null = null;
    return (shooter, tick) => {
      if (!index) {
        index = new Map();
        for (let i = 0; i < e.count; i++) index.set(e.id[i]!, i);
      }
      const i = index.get(shooter);
      if (i === undefined) return null;
      // Its figures as drawn: fitted to their neighbours (PLAN 7.34c2).
      fit ??= fitScales(e);
      return firingFigure(shooter, tick, e.frame[i]!, e.strength[i]!, e.size[i]!, e.facing[i]!, (e.flags[i]! & FormationFlag.engaged) !== 0, fit[i]!, this.unitLook !== 'balls' && this.lying.has(e.nation[i]!));
    };
  }
  /** m/px of the camera when the last element section arrived (tests). */
  elementsZoom = Infinity;

  /** T3 individuals (PLAN 2.6): the elements of the last snapshot, each as its figures. */
  private readonly individualProxies: ProxyRenderer;
  /** Whether they stand for the elements now held: built from the last snapshot's section. */
  private individualsBuilt = false;
  /** Figures of the last build, each with its element's id and its place in cells (tests). */
  individualCount = 0;
  /** The turrets of the figures: instances `individualCount` and on, and the figure each stands on (PLAN 3.6a; tests). */
  individualTurrets = 0;
  individualTurretOwner = new Uint32Array(0);
  individualOwner = new Uint32Array(0);
  /** Each figure's side as built, cells (PLAN 7.34c2; tests): its class's, by its element's fit. */
  individualCells = new Float64Array(0);
  individualX = new Float64Array(0);
  individualY = new Float64Array(0);
  /** ms the last build took, and whether the close tier is the one shown or fading in (tests). */
  individualsBuildMs = 0;
  individualsShown = false;

  /**
   * Expands the elements into their figures (`render/units/individuals`). Previous and current
   * place get the same offset, so the GPU's interpolation carries a figure with its element.
   * The origin is the camera's cell: at 1 m/px an offset from the middle of the map would step
   * by 2.4 m in f32.
   */
  private buildIndividuals(e: SnapshotElements): void {
    const t0 = performance.now();
    let total = 0;
    let hulls = 0;
    let ships = 0;
    for (let i = 0; i < e.count; i++) {
      const n = figureCount(e.strength[i]!, e.size[i]!);
      total += n;
      if (turretOf(e.frame[i]!) >= 0) hulls += n;
      if (isShipFrame(e.frame[i]!) && marching(e.flags[i]!)) ships += n;
    }
    // More than the renderer is measured for: the element sprites stay (never at T3 in practice,
    // where a view holds a few formations).
    if (total > MAX_INDIVIDUALS) {
      this.individualCount = 0;
      this.individualTurrets = 0;
      this.individualsBuilt = true;
      return;
    }
    const p = this.individualProxies;
    p.reserve(total + hulls + ships);
    p.originX = Math.floor(this.controller.cam.cx);
    p.originY = Math.floor(this.controller.cam.cy);
    const owner = new Uint32Array(total);
    const cellsOf = new Float64Array(total);
    // Vehicles fitted to the room their neighbours leave (PLAN 7.34c2).
    const fit = fitScales(e);
    const xs = new Float64Array(total);
    const ys = new Float64Array(total);
    const heroes = this.heroIdSet();
    this.heroFigures.clear();
    let j = 0;
    for (let i = 0; i < e.count; i++) {
      const n = figureCount(e.strength[i]!, e.size[i]!);
      if (n === 0) continue;
      if (heroes.has(e.formation[i]!)) this.heroFigures.set(e.id[i]!, j);
      const frame = e.frame[i]!;
      // The grid of the whole element: what is left of it stands where it stood (PLAN 2.10b).
      // In contact the men of a battalion lie in ranks at the front of its ground (PLAN 7.21a).
      const inContact = (e.flags[i]! & FormationFlag.engaged) !== 0;
      const side = shownSide(frame, figureCount(e.size[i]!, e.size[i]!), inContact);
      // A ship is drawn its own length (PLAN 4.7b).
      const s = fit[i]!;
      const size = isShipFrame(frame) ? shipSideCells(frame, this.geo.kmPerCell) : figureCells(side) * s;
      const off = figureOffsets(e.id[i]!, side, n, e.facing[i]!);
      // At its copy nearest the origin (PLAN 7.4f47): a figure just west of the seam, the camera just
      // east of it, was 2,047 cells from the origin of its f32 offsets, where a step is some 2.4 m
      // (2 px at T3), and drawn through the copy a map's width over.
      const near = this.geo.wrapX ? this.geo.w * Math.round((p.originX - e.x[i]!) / this.geo.w) : 0;
      const x = this.unwrapped(e.x[i]!, e.prevX[i]!) + near;
      const px0 = e.prevX[i]! + near;
      const moving = marching(e.flags[i]!);
      const rgba = this.spriteRgba(e.nation[i]!, frame, e.x[i]!, e.y[i]!);
      const flagSlot = this.flagAtlas.slotOf(e.nation[i]!);
      // A hero's figure is drawn twice its kind's size (PLAN 7.184b2).
      const state = heroes.has(e.formation[i]!) ? HERO_BIT : 0;
      for (let k = 0; k < n; k++, j++) {
        const o = j * PROXY_STRIDE;
        const dx = off[k * 2]! * s;
        const dy = off[k * 2 + 1]! * s;
        p.data[o] = px0 + dx - p.originX;
        p.data[o + 1] = e.prevY[i]! + dy - p.originY;
        p.data[o + 2] = x + dx - p.originX;
        p.data[o + 3] = e.y[i]! + dy - p.originY;
        p.data[o + 4] = e.facing[i]!;
        p.data[o + 5] = size;
        p.data[o + 6] = shownFrame(frame, inContact, this.lying.has(e.nation[i]!)) + (moving ? marchFraction(hash2(e.id[i]!, k)) : 0);
        p.data[o + 7] = 1;
        p.colors.set(rgba, j * 4);
        p.flagSlots[j] = flagSlot;
        p.states[j] = state;
        owner[j] = e.id[i]!;
        cellsOf[j] = size;
        xs[j] = e.x[i]! + dx;
        ys[j] = e.y[i]! + dy;
      }
    }
    // Every tank's turret, after all the figures (PLAN 3.6a).
    this.individualTurrets = hulls;
    this.individualTurretOwner = new Uint32Array(hulls);
    // And a ship under way its wake (PLAN 4.7b).
    const withTurrets = appendTurrets(p.data, p.colors, total, this.individualTurretOwner);
    for (let k = 0; k < hulls; k++) p.states[total + k] = p.states[this.individualTurretOwner[k]!]!;
    const figuresAll = appendWakes(p.data, p.colors, total, withTurrets, p.states);
    p.flagSlots.fill(NO_FLAG_SLOT, total, figuresAll);
    p.upload(figuresAll);
    this.individualCount = total;
    this.individualOwner = owner;
    this.individualCells = cellsOf;
    this.individualX = xs;
    this.individualY = ys;
    this.individualsBuilt = true;
    this.individualsBuildMs = performance.now() - t0;
  }

  /**
   * Interest management (SPEC §8): the view's subscription, sent at most 10 times a second and
   * only when its key has changed (`viewSubscription`).
   */
  private maybeSubscribe(now: number): void {
    // A pinch changes the view's box every frame, and each change had the worker send a snapshot at once (ADR-1244):
    // while fingers pinch, a new box is sent at most every PINCH_SUB_MS.
    if (now - this.lastSubAt < (this.controller.pinching ? PINCH_SUB_MS : 100)) return;
    const cam = this.controller.cam;
    const [vw, vh] = [this.canvas.clientWidth, this.canvas.clientHeight];
    // A finger on the map keeps the box in hand while it holds the view (ADR-1251): a gesture's first frames, and most
    // of a pinch in, have no snapshot of the worker's to take in. At T0 it keeps it while the zoom stays there (ADR-1252).
    // After the lift the box is the view's again.
    if (this.controller.touching && this.subscription && fingerKeepsBox(this.subscription, cam, vw, vh, this.geo.kmPerCell, this.geo.wrapX ? this.geo.w : 0)) return;
    const { sub, key } = viewSubscription(cam, vw, vh, this.geo.kmPerCell, this.touchScreen ? TOUCH_SUBSCRIPTION_PAD : SUBSCRIPTION_PAD);
    if (key === this.lastSub) return;
    this.lastSub = key;
    this.lastSubAt = now;
    this.subscription = sub;
    this.sim.subscribe(sub);
    this.perf?.count('box');
  }

  /**
   * Brings a battle at (x, y) into view (PLAN 2.14e): the camera flies onto it (PLAN 2.14f5b4), to
   * BATTLE_VIEW_M per pixel, where the blocks of two divisions front to front are whole in the
   * view with their tags (PLAN 2.14c1). A small view shows the same ground at more metres a
   * pixel (BATTLE_VIEW_KM across and half of it down), but stays where elements are drawn.
   *
   * With `span` (the two blocks' middles that far apart in cells, east-west and north-south,
   * about (x, y)) the view holds both: further out than BATTLE_VIEW_M where they stand more
   * than a battle's view apart. For a formation's fight (`fight`, PLAN 3.11b) it stays at T3
   * where the view is large enough for the battle's own zoom to be; for a war's battle (PLAN
   * 4.1d1) it goes as far out as holds the two, within T2 (`battleViewM`).
   */
  /** Where the camera was before `dive`, for `rise`. */
  private before: Camera | null = null;
  /** Where a `rise` is flying back to, while it flies: a dive begun on the way is from there, not from the air (R406). */
  private risingTo: Camera | null = null;
  /** That rise's own flight: another flight since (the player's "To its fight", a pan that ended it) is not it. */
  private rising: object | null = null;

  /** A ball's width on the map, CSS px, per px a cell, before any least size. */
  private get ballCells(): number {
    return ELEMENT_CELLS * sizeScale * this.unitScale * BALL_R;
  }

  /** The width of an element's ball at the camera's zoom, CSS px: what the diorama opens at (R395). */
  get ballPx(): number {
    return this.ballCells * this.controller.cam.scale;
  }

  /**
   * To a place, at the zoom where the diorama takes a battle fought by hand over (ADR-1286, ROADMAP R395): down to it,
   * or back out from a closer view (`handoverBallPx`). Done when the camera is there, or after `DIVE_MS_MOST` whatever it does.
   */
  dive(x: number, y: number, sea = false): Promise<void> {
    // Pressed again while the map still rises from the last battle: "where it was" is where that rise was going
    // (ROADMAP R406; critic run 101, R101-N2: left at a scale of 6.27 from 11.12).
    this.before = this.risingTo && this.rising !== null && this.controller.flight === this.rising ? this.risingTo : { ...this.controller.cam };
    this.risingTo = null;
    const el = this.canvas;
    const scale = handoverBallPx(el.clientWidth, el.clientHeight, this.ballPx, sea) / this.ballCells;
    this.controller.flyTo({ cx: x, cy: y, scale });
    return this.landed();
  }

  /** The dive is there and the diorama has told how wide a ball is in its own view (`home`): the map goes back out to that where it is closer (R395). */
  async diveWithin(home: number | null): Promise<void> {
    await this.landed();
    if (home === null || home * 1.03 >= this.ballPx) return;
    this.controller.flyTo({ ...this.controller.cam, scale: home / this.ballCells });
    await this.landed();
  }

  /** Done when no flight is under way, or after `DIVE_MS_MOST` of it, not counting the time the page stands still. */
  private landed(): Promise<void> {
    this.dirty = true;
    let last = performance.now();
    let flown = 0;
    return new Promise((done) => {
      const wait = setInterval(() => {
        const now = performance.now();
        flown += Math.min(now - last, 100);
        last = now;
        if (this.controller.flies && flown < DIVE_MS_MOST && !document.hidden) return;
        clearInterval(wait);
        done();
      }, 40);
    });
  }

  /** The map stands where the diorama takes over: the same view is there to come back to. */
  stay(): void {
    this.controller.halt();
  }

  /** Back to where the camera was before the dive. */
  rise(): void {
    if (!this.before) return;
    this.controller.flyTo(this.before);
    this.risingTo = this.before;
    this.rising = this.controller.flight;
    this.before = null;
    this.dirty = true;
  }

  showBattle(x: number, y: number, span?: readonly [number, number], fight = false): void {
    const el = this.canvas;
    const m = battleViewM(el.clientWidth, el.clientHeight, this.geo.kmPerCell, span, fight);
    this.controller.flyTo({ cx: x, cy: y, scale: (this.geo.kmPerCell * 1000) / m });
    this.dirty = true;
  }

  /**
   * The page's panels at the view's sides (game.tsx: the ranking, a nation's or a formation's
   * panel), in CSS px of the page: what a sea battle's view keeps its fleets clear of.
   */
  sidePanels: () => { x: number; y: number; w: number; h: number }[] = () => [];

  /** Called each turn of the view's loop after the camera moved (the director's camera, ROADMAP R142). */
  onFrame: ((now: number) => void) | null = null;

  /** Whether the world point (x, y) is in the view, `inset` CSS px inside its edges (the nearer way round a looping map). */
  inView(x: number, y: number, inset = 0, uncovered = false): boolean {
    const c = this.controller.cam;
    const [vw, vh] = [this.canvas.clientWidth, this.canvas.clientHeight];
    let dx = x - c.cx;
    if (this.geo.wrapX) dx -= this.geo.w * Math.round(dx / this.geo.w);
    const [sx, sy] = [dx * c.scale + vw / 2, (y - c.cy) * c.scale + vh / 2];
    if (!(sx >= inset && sy >= inset && sx <= vw - inset && sy <= vh - inset)) return false;
    // `uncovered`: no panel over the place (R150, critic run 76's R76-N3: the director counted seen what History hid).
    if (!uncovered) return true;
    const at = this.canvas.getBoundingClientRect();
    return document.elementFromPoint(at.left + sx, at.top + sy) === this.canvas;
  }

  /**
   * A sea battle's view (PLAN 4.12a): its fleets' box (`span` cells across, about (x, y)) in the
   * band of the view between the panels at its sides, the band's middle over the box's; as far
   * out as holds the box (`battleViewM`), up to SEA_VIEW_MAX_M, in T1 for a battle at a
   * carrier's reach. The row of the ticker flew to the battle's place, by one side's fleet, and
   * at most 250 m/px: the other side was 23.7 cells off, or under the ranking.
   */
  showSeaBattle(x: number, y: number, span: readonly [number, number]): void {
    const el = this.canvas;
    const vw = el.clientWidth;
    const at = el.getBoundingClientRect();
    let left = 0;
    let right = vw;
    for (const p of this.sidePanels()) {
      if (p.w <= 0 || p.h <= 0) continue;
      const l = p.x - at.left;
      if (l + p.w / 2 < vw / 2) left = Math.max(left, l + p.w);
      else right = Math.min(right, l);
    }
    // Panels that leave less than a third of the view: the whole view, as for a battle on land.
    if (right - left < vw / 3) [left, right] = [0, vw];
    const m = battleViewM(right - left, el.clientHeight, this.geo.kmPerCell, span, false, SEA_VIEW_MAX_M);
    const scale = (this.geo.kmPerCell * 1000) / m;
    this.controller.flyTo({ cx: x - ((left + right) / 2 - vw / 2) / scale, cy: y, scale });
    this.dirty = true;
  }

  /** A living nation's capital (cells), null for none known: where "Go to country" flies (ROADMAP R176). */
  capitalOf(id: number): readonly [number, number] | null {
    return this.capitals.get(id) ?? null;
  }

  /**
   * The km across a cut of the director's (ROADMAP R339): as tall as a place's view is wide, `DIRECTOR_VIEW_MAX_KM` and
   * `DIRECTOR_VIEW_MAX_M_PX` at most (a place's view where that is less).
   */
  directorViewKm(): number {
    const [vw, vh] = [Math.max(1, this.canvas.clientWidth), Math.max(1, this.canvas.clientHeight)];
    return Math.max(PLACE_VIEW_KM, Math.min(DIRECTOR_VIEW_MAX_KM, (vw * DIRECTOR_VIEW_MAX_M_PX) / 1000, (PLACE_VIEW_KM * vw) / vh));
  }

  /** The cells across a view `showPlace` makes `km` across, and down (ROADMAP R339: how far a director's cut may aim off a place). */
  placeViewCells(km = PLACE_VIEW_KM): [number, number] {
    const across = km / this.geo.kmPerCell;
    return [across, (across * this.canvas.clientHeight) / Math.max(1, this.canvas.clientWidth)];
  }

  private fightsTick = -1;
  private fightsNow: Fight[] = [];

  /**
   * The fights of the last snapshot (ROADMAP R339, the director's): its formations in contact counted on a grid a
   * quarter of a cut's view (`placeViewCells`) a square, each square's at the one in contact nearest the middle of
   * those in it (a place where one is, not between them), the largest first.
   */
  fights(): readonly Fight[] {
    if (this.fightsTick === this.lastTick) return this.fightsNow;
    this.fightsTick = this.lastTick;
    const square = Math.max(1, this.placeViewCells()[0] / 4);
    const keyOf = (x: number, y: number): number => Math.floor(x / square) * 100_000 + Math.floor(y / square);
    const engaged: number[] = [];
    const bins = new Map<number, { sx: number; sy: number; n: number; at: [number, number]; d: number }>();
    for (let i = 0; i < this.formFlags.length; i++) {
      if ((this.formFlags[i]! & FormationFlag.engaged) === 0) continue;
      engaged.push(i);
      const [x, y] = [this.formX[i]!, this.formY[i]!];
      const b = bins.get(keyOf(x, y));
      if (b) [b.sx, b.sy, b.n] = [b.sx + x, b.sy + y, b.n + 1];
      else bins.set(keyOf(x, y), { sx: x, sy: y, n: 1, at: [x, y], d: Infinity });
    }
    for (const i of engaged) {
      const [x, y] = [this.formX[i]!, this.formY[i]!];
      const b = bins.get(keyOf(x, y))!;
      const d = Math.hypot(x - b.sx / b.n, y - b.sy / b.n);
      if (d < b.d) [b.d, b.at] = [d, [x, y]];
    }
    this.fightsNow = [...bins.values()].map((b) => ({ x: b.at[0], y: b.at[1], n: b.n })).sort((a, b) => b.n - a.n);
    return this.fightsNow;
  }

  /** Brings the place of an event into view (PLAN 3.12c): the camera flies to (x, y), PLACE_VIEW_KM across the view. */
  showPlace(x: number, y: number, km = PLACE_VIEW_KM): void {
    this.controller.flyTo({ cx: x, cy: y, scale: (Math.max(1, this.canvas.clientWidth) * this.geo.kmPerCell) / km });
    this.dirty = true;
  }

  /**
   * A row of History's place (ROADMAP R141): as `showPlace`, but at the point of the view nearest its middle where the
   * map is what the page shows, PLACE_CLEAR_PX about it too (`elementFromPoint`: the History panel, the bars, the ticker
   * and the side panels stand over the map, and do not move with the camera). False, the camera left as it is, when the
   * page leaves no such point (a phone's view under the panel): the caller closes the panel and calls `showPlace`.
   * `margin`: the clear room asked about the point, PLACE_CLEAR_PX unless a caller asks less (R179). `km`: the view's
   * width (a director's cut, R339). `keep`: another place that must land `inset` px inside the view under no panel too
   * (a row's, when the director aims off it toward a fight).
   */
  showPlaceClear(x: number, y: number, margin = PLACE_CLEAR_PX, km = PLACE_VIEW_KM, keep?: { x: number; y: number; inset: number }): boolean {
    const el = this.canvas;
    const at = el.getBoundingClientRect();
    const [vw, vh] = [el.clientWidth, el.clientHeight];
    const open = (px: number, py: number): boolean => px >= 0 && py >= 0 && px < vw && py < vh && document.elementFromPoint(at.left + px, at.top + py) === el;
    const m = margin;
    // A smaller margin looks on a finer grid: a strip of map between a phone's panel and its ticker (R179).
    const step = Math.min(PLACE_CLEAR_STEP, Math.max(4, m));
    const clear = (px: number, py: number): boolean => open(px, py) && open(px - m, py) && open(px + m, py) && open(px, py - m) && open(px, py + m);
    const points: [number, number][] = [];
    for (let py = m; py < vh - m; py += step) for (let px = m; px < vw - m; px += step) points.push([px, py]);
    points.sort((p, q) => Math.hypot(p[0] - vw / 2, p[1] - vh / 2) - Math.hypot(q[0] - vw / 2, q[1] - vh / 2));
    const scale = (Math.max(1, vw) * this.geo.kmPerCell) / km;
    // Where `keep` lands with (x, y) at a point (the panels stand over the map: they do not move with the camera).
    const kept = (px: number, py: number): boolean => {
      if (!keep) return true;
      let dx = keep.x - x;
      if (this.geo.wrapX) dx -= this.geo.w * Math.round(dx / this.geo.w);
      const [qx, qy] = [px + dx * scale, py + (keep.y - y) * scale];
      return qx >= keep.inset && qy >= keep.inset && qx <= vw - keep.inset && qy <= vh - keep.inset && open(qx, qy);
    };
    const p = points.find(([px, py]) => clear(px, py) && kept(px, py));
    if (!p) return false;
    this.controller.flyTo({ cx: x - (p[0] - vw / 2) / scale, cy: y - (p[1] - vh / 2) / scale, scale });
    this.dirty = true;
    return true;
  }

  /** A time-lapse's map on show (ROADMAP R143b), or null: the game's. */
  private lapse: Uint16Array | null = null;
  /** The wars of the last snapshot, for the fronts when a time-lapse closes. */
  private lastWars: number[] = [];

  /**
   * Shows `map` (row-major owners) as the map (ROADMAP R143b): owner and controller alike, no fronts, each nation in its own
   * colour (`colors` by id, the nations gone since among them), the units and their marks not drawn. Null: the game's
   * map, colours and fronts again.
   */
  showTimeLapse(map: Uint16Array | null, colors?: Uint32Array): void {
    if (map) {
      if (!this.lapse && colors) for (let id = 1; id < colors.length; id++) if (colors[id]) this.map.setColor(id, colors[id]!);
      this.lapse = map;
      this.map.setGrid(map, map);
      this.map.setWars([]);
    } else if (this.lapse) {
      this.lapse = null;
      this.map.setGrid(this.ownerGrid, this.controlGrid);
      this.applyPalette();
      this.map.setWars(this.lastWars);
    }
    this.dirty = true;
  }

  /** Whether a time-lapse is on show. */
  get timeLapseOn(): boolean {
    return this.lapse !== null;
  }

  /** A copy of the owners the view has (the test's measure of a time-lapse, ROADMAP R143b). */
  ownerCopy(): Uint16Array {
    return Uint16Array.from(this.ownerGrid);
  }

  /** Metres per CSS pixel at the current zoom. */
  get metresPerPx(): number {
    return (this.geo.kmPerCell * 1000) / this.controller.cam.scale;
  }

  /**
   * Only the unit layers (T0 counters, T1 markers) at `now`, without the map: scripted zoom
   * recordings check their continuity without software-rendering the map (PLAN 2.2 AT).
   */
  drawUnitLayers(now: number, pixels = false): void {
    this.resize();
    const cam = this.controller.cam;
    this.tierShares(now);
    if (pixels) {
      // For a comparison of pixels (PLAN 2.7b AT): both canvases cleared, the sprite layers drawn
      // without the map. The next frame of the view's own loop draws everything again.
      const gl = this.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.overlay.getContext('2d')!.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
      this.drawSprites(cam, now);
      this.dirty = true;
    }
    this.drawUnitMarkers(cam, now);
    this.drawCloseOrders(cam, now);
    this.drawFormationTags(cam);
    this.drawCommanders(cam, now);
    this.drawFx(cam, now);
    this.drawPancakeFx(cam, now);
    this.drawHalvingFx(now);
    this.drawCommanderPlates();
  }

  /**
   * The sprite layers (WebGL): at T2 the elements, at T3 their figures, cross-faded by the close
   * handover; formation sprites stand in where no elements arrived (element-less formations,
   * or before the first subscribed snapshot).
   */
  private shipMinAt = NaN;
  private shipMin: readonly number[] = [];
  /** `shipFrameMinPx` for a slot gap of `slotPx` CSS px, made again only when the zoom moved. */
  private shipMinPx(slotPx: number): readonly number[] {
    if (slotPx !== this.shipMinAt) {
      this.shipMinAt = slotPx;
      this.shipMin = shipFrameMinPx(slotPx);
    }
    return this.shipMin;
  }

  /** The heroes' pictures (ROADMAP R288): drawn by their own layer over the sprites'. */
  private readonly heroLayer: HeroLayer;
  /** Each hero formation's picture (`heroKindOf`), and the heroes' places among the stand-in sprites and the element sprites of the last snapshot. */
  private readonly heroKinds = new Map<number, number>();
  private readonly heroStandIns: number[] = [];
  private readonly heroElements: number[] = [];
  /** Each hero element's figure among the figures last built, by the element's id (its size and place at T3). */
  private readonly heroFigures = new Map<number, number>();
  /** Whether the heroes' pictures are drawn (tests: a hero's ball measured alone). */
  heroPictures = true;
  /** The picture of hero formation `id` (`heroKindOf`), -1 for any other, and picture `kind` from the side as it is uploaded (tests). */
  heroKind(id: number): number {
    return this.heroKinds.get(id) ?? -1;
  }
  heroSidePicture(kind: number): HTMLCanvasElement {
    return heroSideCanvas(kind);
  }
  /** Picture `kind` from above as it is uploaded, its hull or its turret (red what the tint colours, green its marks), and its turret's ring (tests). */
  heroTopPicture(kind: number, turret: boolean): HTMLCanvasElement {
    return heroTopCanvas(kind, turret);
  }
  heroTopRing(kind: number): readonly [number, number] | null {
    return topRing(kind);
  }
  /** The box of a hero's side picture on the screen (`heroSideBox`; tests). */
  heroSideBox(s: HeroSprite): ReturnType<typeof heroSideBox> {
    return heroSideBox(s);
  }

  /**
   * The heroes in the view at tick progress `t` (ROADMAP R288): each where the sprite layer draws its instance (the
   * elements', or the stand-ins' while none arrived), with its ball's size by that layer's rule.
   */
  heroSprites(cam: Camera, dpr: number, t: number, offs: readonly number[]): HeroSprite[] {
    const elements = this.elementCount > 0;
    const p = elements ? this.elementProxies : this.proxies;
    const out: HeroSprite[] = [];
    const u = Math.min(1, Math.max(0, t));
    const [vw, vh] = [this.gl.drawingBufferWidth / 2, this.gl.drawingBufferHeight / 2];
    for (const i of elements ? this.heroElements : this.heroStandIns) {
      const kind = this.heroKinds.get(elements ? this.elementFormation[i]! : this.formIds[i]!) ?? -1;
      if (kind < 0) continue;
      const o = i * PROXY_STRIDE;
      const wx = p.data[o]! + (p.data[o + 2]! - p.data[o]!) * u + p.originX;
      const wy = p.data[o + 1]! + (p.data[o + 3]! - p.data[o + 1]!) * u + p.originY;
      const ballPx = (elements ? this.elementBallPx(i) : Math.min(Math.max(MARKER_CELLS * sizeScale * cam.scale, 8), STAND_IN_MAX_PX) * this.unitScale * HERO_SCALE) * dpr;
      for (const off of offs) {
        const x = (wx + off - cam.cx) * cam.scale * dpr;
        const y = (wy - cam.cy) * cam.scale * dpr;
        // Out of the view by more than the picture's reach: not drawn.
        if (Math.abs(x) > vw + 6 * ballPx || Math.abs(y) > vh + 3 * ballPx) continue;
        out.push({ kind, x, y, ballPx, right: Math.cos(p.data[o + 4]!) >= 0, formation: elements ? this.elementFormation[i]! : this.formIds[i]!, copy: offs.indexOf(off) });
      }
    }
    return out;
  }

  /**
   * Where the main gun of hero element `shooter` ends as its picture is drawn at `now` (ROADMAP R337), cells, where it
   * points, and how far a shot of it leaves there rather than its element's slot (the close tier's share: at T2 a shot
   * leaves the slot, as any element's). With the heroes' pictures, for a hero with a main gun in the view: from above
   * in the classic look, from the side in the balls look; null otherwise.
   */
  heroMuzzle(shooter: number, now: number): { x: number; y: number; angle: number; share: number } | null {
    if (!this.heroPictures || this.elementCount === 0) return null;
    let formation = 0;
    for (const i of this.heroElements) if (this.elementId[i] === shooter) formation = this.elementFormation[i]!;
    if (formation === 0) return null;
    const cam = this.controller.cam;
    const dpr = this.glDpr;
    // As the frame draws it: on the copy of a looping map it shows through, back to its own copy's cells (the shot's).
    const offs = wrapOffsets(cam, this.geo, this.canvas.clientWidth, SEAM_MARGIN);
    const at = (m: readonly [number, number], copy: number): [number, number] => [cam.cx + m[0] / (cam.scale * dpr) - offs[copy]!, cam.cy + m[1] / (cam.scale * dpr)];
    const u = this.tickProgress(now);
    if (this.flagTexture) {
      // A ball's shot leaves its slot (no figures in this look): the share is the zoom's.
      const h = this.heroSprites(cam, dpr, u, offs).find((s) => s.formation === formation);
      const m = h ? heroSideMuzzle(h) : null;
      if (!h || !m) return null;
      const [x, y] = at(m, h.copy);
      return { x, y, angle: h.right ? 0 : Math.PI, share: this.shares.individuals };
    }
    const figures = this.individualCount > 0 ? this.shares.individuals : 0;
    const h = this.heroTops(cam, dpr, u, offs, now, figures).find((s) => s.formation === formation);
    const m = h ? heroTopMuzzle(h) : null;
    if (!h || !m) return null;
    const [x, y] = at(m, h.copy);
    return { x, y, angle: topMuzzle(h.kind)!.turret ? h.aim : h.facing, share: figures };
  }

  /**
   * The heroes in the view from above (ROADMAP R288b, the classic look): each where its sprite would be drawn, as large
   * as it (HERO_SCALE in it), in its tint. `figures`: the close tier's share, by which its size and place go from its
   * element's to its figure's, as the two layers cross-fade.
   */
  heroTops(cam: Camera, dpr: number, t: number, offs: readonly number[], now: number, figures: number): HeroTop[] {
    const elements = this.elementCount > 0;
    const p = elements ? this.elementProxies : this.proxies;
    const out: HeroTop[] = [];
    const u = Math.min(1, Math.max(0, t));
    const [vw, vh] = [this.gl.drawingBufferWidth / 2, this.gl.drawingBufferHeight / 2];
    for (const i of elements ? this.heroElements : this.heroStandIns) {
      const formation = elements ? this.elementFormation[i]! : this.formIds[i]!;
      const kind = this.heroKinds.get(formation) ?? -1;
      if (kind < 0) continue;
      const o = i * PROXY_STRIDE;
      let wx = p.data[o]! + (p.data[o + 2]! - p.data[o]!) * u + p.originX;
      let wy = p.data[o + 1]! + (p.data[o + 3]! - p.data[o + 1]!) * u + p.originY;
      const facing = p.data[o + 4]!;
      let side: number;
      let aim = facing;
      if (!elements) side = Math.min(Math.max(MARKER_CELLS * sizeScale * cam.scale, 8), STAND_IN_MAX_PX);
      else {
        const frame = this.elementFrame(i);
        side = Math.max(ELEMENT_CELLS * sizeScale * cam.scale, ELEMENT_MIN_PX, ELEMENT_FRAME_MIN_PX[frame]!);
        const j = this.heroFigures.get(this.elementId[i]!);
        if (figures > 0.01 && j !== undefined && j < this.individualCount) {
          const q = this.individualProxies;
          const figure = Math.max(q.data[j * PROXY_STRIDE + 5]! * cam.scale, FIGURE_MIN_PX, this.shipMinPx(SLOT_GAP_CELLS * sizeScale * cam.scale)[frame]!);
          side += (figure - side) * figures;
          wx += (this.individualX[j]! - this.elementX[i]!) * figures;
          wy += (this.individualY[j]! - this.elementY[i]!) * figures;
        }
        // Its main turret turns to its shot as any tank's (PLAN 3.6b); a casemate's gun and a ship's turrets do not.
        if (turretOf(frame) >= 0 && topRing(kind)) aim = this.turretAims.angleAt(this.elementId[i]!, facing, now);
      }
      const sidePx = side * this.unitScale * HERO_SCALE * dpr;
      // Its nation's tint, no darker than HERO_TOP_LUMA (ROADMAP R332).
      const tint = heroTopTint([p.colors[i * 4]! / 255, p.colors[i * 4 + 1]! / 255, p.colors[i * 4 + 2]! / 255]);
      for (const off of offs) {
        const x = (wx + off - cam.cx) * cam.scale * dpr;
        const y = (wy - cam.cy) * cam.scale * dpr;
        if (Math.abs(x) > vw + 2 * sidePx || Math.abs(y) > vh + 2 * sidePx) continue;
        out.push({ kind, x, y, sidePx, facing, aim, tint, alpha: (p.colors[i * 4 + 3]! / 255) * p.data[o + 7]!, formation, copy: offs.indexOf(off) });
      }
    }
    return out;
  }

  private drawSprites(cam: Camera, now: number): void {
    const unitsIn = this.shares.elements;
    if (unitsIn <= 0.01 || !this.sprites) return;
    const dpr = this.glDpr;
    const t = this.tickProgress(now);
    const offs = wrapOffsets(cam, this.geo, this.canvas.clientWidth, SEAM_MARGIN);
    const figures = this.shares.individuals;
    this.turnTurrets(now);
    const flags = this.flagTexture;
    if (flags) {
      // Countryballs (PLAN 7.174c): one ball an element at T2 and at T3 (the user's choice: not its
      // figures), so the close handover does not fade the balls; a tank's turret is its barrel
      // (PLAN 7.174d), the wakes after the turrets are not drawn.
      // A hero's ball is the crew of its vehicle (ROADMAP R288a): after every other ball, the picture's upper part, the
      // heroes' balls, then the rest of the picture over them. A hero stands over the others, as its marker does at T1:
      // no other ball is in its hull.
      const heroes = this.heroPictures ? this.heroSprites(cam, dpr, t, offs) : [];
      const balls = (pass: HeroPass): void => {
        if (this.elementCount === 0) this.proxies.drawBalls(cam, dpr, t, this.proxies.count, flags, this.flagAtlas.height, 8, offs, this.unitScale, unitsIn, STAND_IN_MAX_PX, undefined, now / 1000, pass);
        else this.elementProxies.drawBalls(cam, dpr, t, this.elementCount + this.elementTurrets, flags, this.flagAtlas.height, ELEMENT_MIN_PX, offs, this.unitScale, unitsIn, undefined, BALL_FRAME_MIN_PX, now / 1000, pass);
      };
      if (heroes.length === 0) balls(HeroPass.all);
      else {
        balls(HeroPass.others);
        this.heroLayer.drawSide(heroes, false, unitsIn);
        balls(HeroPass.heroes);
        this.heroLayer.drawSide(heroes, true, unitsIn);
      }
    } else {
      // A hero is its own picture from above (ROADMAP R288b), over the others' sprites: its sprite is left out.
      const heroes = this.heroPictures ? this.heroTops(cam, dpr, t, offs, now, this.individualCount > 0 ? figures : 0) : [];
      const pass = heroes.length > 0 ? HeroPass.others : HeroPass.all;
      if (this.elementCount === 0) this.proxies.draw(cam, dpr, t, 8, offs, this.unitScale, now / 1000, unitsIn, STAND_IN_MAX_PX, 0, undefined, pass);
      else {
        // Where a sprite is too small for a hull, a tank is its small mark (PLAN 3.6e3b).
        this.elementSmall = smallShare(this.elementPx);
        if (figures < 0.99) this.elementProxies.draw(cam, dpr, t, ELEMENT_MIN_PX, offs, this.unitScale, now / 1000, unitsIn * (1 - figures), undefined, this.elementSmall, ELEMENT_FRAME_MIN_PX, pass);
        // A ship's least length by the room between two ships on the screen (PLAN 7.22b).
        if (figures > 0.01) this.individualProxies.draw(cam, dpr, t, FIGURE_MIN_PX, offs, this.unitScale, now / 1000, unitsIn * figures, undefined, 0, this.shipMinPx(SLOT_GAP_CELLS * sizeScale * cam.scale), pass);
      }
      this.heroLayer.drawTop(heroes, unitsIn);
    }
  }

  /**
   * Only the nation names, the city labels and the capital flags at `now`, on cleared canvases: a
   * comparison of their pixels over the frames of a change (PLAN 2.7d and 2.7e AT). The next
   * frame of the view's own loop draws everything again.
   */
  drawLabelLayers(now: number): void {
    this.resize();
    const cam = this.controller.cam;
    // The counters first, for their boxes at this camera (the flags keep clear of them), then
    // the overlay is wiped and only the labels and the flags are left on it.
    this.tierShares(now);
    this.drawUnitMarkers(cam, now);
    const dpr = this.overlayDpr;
    this.drawLabels(cam, dpr, now); // wipes the overlay first
    this.drawFlags(cam, now);
    this.drawCityLayer(cam, dpr, now, false);
    this.dirty = true;
  }

  /**
   * What a city's name keeps clear of in this frame (PLAN 2.7r): the T0 counters, by the rule
   * the flags have (at least half visible: one fading in is in the way, one fading out is not),
   * and the capital flags where they stand, with their frames. So the names are laid out after
   * both. They have a canvas of their own: when they are drawn does not change what is above what.
   */
  /** Whether a nation's name is drawn faint under a counter, a flag or a God figure (ROADMAP R441); off: as it was (tests compare). */
  nameCovers = true;

  /**
   * What stands over the nations' names (ROADMAP R441): the counters and the T1 markers that are shown, the capitals'
   * flags, and God Mode's pancake, as the last frame drew them (they are laid out after the names of this one).
   */
  private nationCovers(): NameCover[] {
    const out: NameCover[] = [];
    if (this.handover.near !== true) {
      for (const b of this.counters.boxes) if (b.own >= 0.5) out.push(b);
      for (const b of this.quietCounters.boxes) if (b.own >= 0.5 && b.alpha >= 0.5) out.push(b);
    } else if (this.tactical.near !== true) {
      for (const m of this.markerRects) if (m.own >= 0.5) out.push(m);
    }
    for (const f of this.flagRects) out.push(f);
    for (const p of this.commanderPlates) out.push(p);
    const cake = this.pancakeShown;
    if (cake) out.push({ x: cake.x - cake.r, y: cake.y - cake.r - cake.lift, w: 2 * cake.r, h: 2 * cake.r + cake.lift });
    return out;
  }

  private nameObstacles(cam: Camera): NameObstacle[] {
    const out: NameObstacle[] = [];
    // Which unit layer the names keep clear of: the one that is shown or coming in, from the
    // first frame of a handover (PLAN 2.7u). Judged by the layer's opacity, the names changed
    // places in the middle of the handover, and were still fading when it was over.
    const markers = this.handover.near === true && this.tactical.near !== true;
    const counters = this.handover.near !== true;
    // A counter's box moves by a pixel with its number and with the camera: a name takes a place
    // only with room to spare beside one. A flag stands by its capital's dot, a pixel from the
    // place of the capital's name: no clearance, or no capital's name could stand there.
    if (counters) for (const b of this.counters.boxes) if (b.own >= 0.5) out.push({ x: b.x, y: b.y, w: b.w, h: b.h, clear: NAME_CLEAR_PX });
    if (counters) for (const b of this.quietCounters.boxes) if (b.own >= 0.5 && b.alpha >= 0.5) out.push({ x: b.x, y: b.y, w: b.w, h: b.h, clear: NAME_CLEAR_PX });
    if (markers) {
      // The T1 markers, which move with their armies every tick: the box with its backing (a
      // pixel around it, and the half pixel its corner is rounded by), the bar and the number
      // under it, and the tag of a stack. The Major Battles likewise. Not the order arrows: a
      // dashed line across a name leaves it to be read, and names that gave way to every arrow
      // would leave a front without names.
      const edge = 1.5 * this.unitScale;
      for (const m of this.markerRects) {
        if (m.own < 0.5) continue;
        out.push({ x: m.x - edge, y: m.y - edge, w: m.w + 2 * edge, h: m.h + 2 * edge, clear: NAME_CLEAR_PX });
        if (m.tag) out.push({ ...m.tag, clear: NAME_CLEAR_PX });
      }
      const vw = this.canvas.clientWidth;
      const vh = this.canvas.clientHeight;
      for (let i = 0; i + 1 < this.majors.length; i += 2) {
        for (const off of wrapOffsets(cam, this.geo, vw)) {
          const [bx, by] = worldToScreen(cam, this.majors[i]! + off, this.majors[i + 1]!, vw, vh);
          if (bx > -20 && by > -20 && bx < vw + 20 && by < vh + 20) out.push({ x: bx - 12, y: by - 12, w: 24, h: 24, clear: NAME_CLEAR_PX });
        }
      }
    }
    // The marks of the sieges (ROADMAP R528), as they stood in the last frame.
    for (const m of this.siegeMarks) out.push({ x: m.x - m.r, y: m.y - m.r, w: 2 * m.r, h: 2 * m.r, clear: NAME_CLEAR_PX });
    // At T2 and T3 the formations' tags (PLAN 2.14a), as they stood in the last frame: they are
    // laid out after the names of this one.
    if (this.tactical.near === true) for (const g of this.tagRects) out.push({ x: g.x, y: g.y, w: g.w, h: g.h, clear: NAME_CLEAR_PX });
    for (const f of this.flagRects) out.push({ x: f.x - 1, y: f.y - 1, w: f.w + 2, h: f.h + 2 });
    // The commanders' plates (ROADMAP R553b), at every zoom.
    for (const p of this.commanderPlates) out.push({ x: p.x, y: p.y, w: p.w, h: p.h, clear: NAME_CLEAR_PX });
    // The page's boxes that stay where they are for a war or a game (ROADMAP R110): a city's name under a banner was not
    // read. Not the ticker's rows and the notices, which come and go: a name that gave way to each would blink.
    if (typeof document !== 'undefined') {
      const at = this.canvas.getBoundingClientRect();
      for (const el of document.querySelectorAll<HTMLElement>(NAME_COVER_SELECTOR)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) out.push({ x: r.left - at.left, y: r.top - at.top, w: r.width, h: r.height });
      }
    }
    return out;
  }

  /**
   * Trees, rocks and buildings (PLAN 2.8c2): where the ground of T2 and T3 shows, by the same
   * share. They are scattered again only when the camera, the view's size or the world's
   * terrain or cities have changed.
   */
  private drawGroundThings(cam: Camera, dpr: number): void {
    const share = this.map.groundOn && this.instances ? this.groundShare : 0;
    const world = this.scatterWorld;
    if (share <= 0 || !world) {
      this.groundScatter = null;
      return;
    }
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    const key = `${cam.cx},${cam.cy},${cam.scale},${vw},${vh}`;
    if (key !== this.scatterKey || !this.groundScatter) {
      // As many as the view can hold, thinned to what a frame affords (PLAN 7.1l6).
      const cap = groundCap(vw, vh);
      if (this.scatterOut.length < cap * SCATTER_STRIDE) this.scatterOut = new Float32Array(cap * SCATTER_STRIDE);
      this.groundScatter = scatter(world, { cx: cam.cx, cy: cam.cy, halfW: vw / 2 / cam.scale, halfH: vh / 2 / cam.scale, pxPerCell: cam.scale }, cap, this.scatterOut, GROUND_CAP);
      this.groundThings.upload(this.groundScatter.count, this.groundScatter.data);
      this.scatterKey = key;
    }
    this.groundThings.draw(vw, vh, dpr, share);
  }

  /** The shades of T0 and T1 (ROADMAP R91: the sea's depth, the land's light, a fill's darker edge). Off: flat fills (tests that tell water or a nation by its one colour). */
  get farShades(): boolean {
    return this.map.farShades;
  }
  set farShades(on: boolean) {
    this.map.farShades = on;
    this.dirty = true;
  }

  /** The ground's relief at T2 and T3 (PLAN 2.8a). Off: the map of T0 and T1 at every zoom (tests compare the two). */
  get relief(): boolean {
    return this.map.relief;
  }
  set relief(on: boolean) {
    this.map.relief = on;
    this.dirty = true;
  }

  /** The coast by its finer bits close in (ROADMAP R515). Off: by the land mask's pixels, as from afar (tests compare the two). */
  get fineShore(): boolean {
    return this.map.fineShore;
  }
  set fineShore(on: boolean) {
    this.map.fineShore = on;
    this.dirty = true;
  }

  /** The fields of the plains close in (ROADMAP R440b). Off: the ground without them (tests compare the two). */
  get fields(): boolean {
    return this.map.fields;
  }
  set fields(on: boolean) {
    this.map.fields = on;
    this.dirty = true;
  }

  /** God Mode's pancake as the page moves it (ROADMAP R423), and what the last frame drew of it (tests). */
  pancake: { from: [number, number]; to: [number, number]; start: number; ms: number; phase: number; hours: number; len: number; walked: number; km: number; facing: number; dropped: number; reach: { rx: number; ry: number }; /** How many of its hours crushed men or people (ROADMAP R437). */ crushed: number } | null = null;
  pancakeShown: PancakeShown | null = null;
  /** The ring of the ground its flop flattens, as last drawn (ROADMAP R432). */
  pancakeReachShown: ReachShown | null = null;
  /** It at `now`: between where it was drawn and where the sim has it, through its phase and its drop. */
  pancakeAt(now: number): PancakeView | null {
    const p = this.pancake;
    if (!p) return null;
    const f = p.ms > 0 ? Math.min(1, Math.max(0, (now - p.start) / p.ms)) : 1;
    return {
      x: p.from[0] + (p.to[0] - p.from[0]) * f,
      y: p.from[1] + (p.to[1] - p.from[1]) * f,
      phase: p.phase,
      t: p.len > 0 ? Math.min(1, (p.hours + f) / p.len) : 1,
      walked: p.walked + p.km * f,
      drop: Math.min(1, Math.max(0, (now - p.dropped) / DROP_MS)),
      facing: p.facing,
    };
  }
  /** What the last frame had of it, for its sounds: its phase, the strides it had walked, whether it was down from the sky (null: none, or a new one). */
  private pancakeWas: { phase: number; strides: number; down: boolean; crushed: number } | null = null;
  /**
   * Its sounds, at the frame that draws the thing (ROADMAP R436): a footfall as it comes down from the sky and at each
   * stride of its walk, a stomp where its foot came down on men or people (ROADMAP R437: instead of that frame's
   * footfall), its spring as the leap begins, the flop as it lies flat, its sinking as that begins. Only what is in view is heard, and
   * what it did while out of view is not made up for.
   */
  private pancakeSounds(cake: PancakeView | null): void {
    if (!cake) return void (this.pancakeWas = null);
    const is = { phase: cake.phase, strides: Math.floor(cake.walked / STRIDE_KM), down: cake.drop >= 1, crushed: this.pancake?.crushed ?? 0 };
    const was = this.pancakeWas;
    this.pancakeWas = is;
    if (!was || !this.pancakeShown || !this.onAct) return;
    if (is.phase !== was.phase) {
      if (is.phase === JUMP) this.onAct('leap');
      else if (is.phase === FLAT) this.onAct('flop');
      else if (is.phase === SINK) this.onAct('sink');
    } else if (is.phase === WALK && is.down && is.crushed !== was.crushed) this.onAct('stomp');
    else if (is.down && !was.down) this.onAct('step');
    else if (is.phase === WALK && is.down && is.strides !== was.strides) this.onAct('step');
  }
  /** The time of the last frame that drew it. */
  private pancakeDrawn = 0;
  /** Whether it has moved by itself since the last frame that drew it: between two hours, or coming down. The frame at each one's end is drawn. */
  private pancakeMoves(): boolean {
    const p = this.pancake;
    return p !== null && (this.pancakeDrawn < p.start + p.ms || this.pancakeDrawn < p.dropped + DROP_MS);
  }
  /** The bursts the sim remembers (PLAN 7.11b), and how many the last frame drew as scorch and as marks (tests). */
  ruins: Ruin[] = [];
  ruinsShown = { scorched: 0, marked: 0 };
  /** The lines of contact drawn last frame (PLAN 7.11a; tests). */
  contactLinesShown: ContactLine[] = [];

  /** The lines of contact at T2 and T3 (PLAN 7.11a): of the formations in contact facing each other, at the element layer's opacity. */
  private drawContact(ctx: CanvasRenderingContext2D, cam: Camera, vw: number, vh: number): ContactLine[] {
    const alpha = this.elementOpacity;
    if (alpha <= 0.01) return [];
    const forms: ContactForm[] = [];
    for (let i = 0; i < this.formIds.length; i++) {
      const engaged = (this.formFlags[i]! & FormationFlag.engaged) !== 0;
      if (engaged) forms.push({ id: this.formIds[i]!, nation: this.formNation[i]!, x: this.blockX[i]!, y: this.blockY[i]!, facing: this.formFacing[i]!, engaged });
    }
    if (forms.length < 2) return [];
    const els: { formation: number; x: number; y: number }[] = [];
    for (let i = 0; i < this.elementCount; i++) els.push({ formation: this.elementFormation[i]!, x: this.elementX[i]!, y: this.elementY[i]! });
    const lines = contactLines(forms, els);
    const offs = wrapOffsets(cam, this.geo, vw, SEAM_MARGIN);
    const shown: ContactLine[] = [];
    for (const off of offs) {
      shown.push(...drawContactLines(ctx, lines, (x, y) => worldToScreen(cam, x + off, y, vw, vh), cam.scale, vw, vh, alpha, (n) => `#${spriteTint(this.ownColor.get(n) ?? 0x888888).toString(16).padStart(6, '0')}`, this.unitScale));
    }
    return shown;
  }

  /** The pointers toward an enemy off the frame drawn last frame, and each one's box, CSS px (PLAN 7.34d; the click, tests). */
  enemyPointersShown: EnemyPointer[] = [];
  private enemyPointerBoxes: { x: number; y: number; w: number; h: number }[] = [];

  /**
   * At T2 and T3, with the element layer: for each enemy in contact with a formation of the view
   * whose block is off the frame, a pointer at the frame's edge toward it (PLAN 7.34d,
   * `enemyPointers`): its name and how far it is from the frame's middle.
   */
  private drawPointers(ctx: CanvasRenderingContext2D, cam: Camera, vw: number, vh: number): void {
    this.enemyPointersShown = [];
    this.enemyPointerBoxes = [];
    const alpha = this.elementOpacity;
    if (alpha <= 0.01) return;
    const index = new Map<number, number>();
    for (let i = 0; i < this.formIds.length; i++) index.set(this.formIds[i]!, i);
    const sources: PointerSource[] = [];
    for (let i = 0; i < this.formIds.length; i++) {
      const enemy = this.formEnemy[i]!;
      const j = enemy === 0 ? undefined : index.get(enemy);
      if (j === undefined) continue;
      // Each block at its copy nearest the camera, on a map that loops.
      const [x, y] = worldToScreen(cam, this.unwrapped(this.blockX[i]!, cam.cx), this.blockY[i]!, vw, vh);
      if (x < 0 || x > vw || y < 0 || y > vh) continue;
      const [ex, ey] = worldToScreen(cam, this.unwrapped(this.blockX[j]!, cam.cx), this.blockY[j]!, vw, vh);
      sources.push({ id: this.formIds[i]!, x, y, enemy, enemyNation: this.formNation[j]!, ex, ey });
    }
    if (sources.length === 0) return;
    const at = this.canvas.getBoundingClientRect();
    // Clear of the page's boxes and of the formations' tags of this frame.
    const avoid = this.tagObstacles().filter((o) => o.w > 0 && o.h > 0).map((o) => ({ x: o.x - at.left, y: o.y - at.top, w: o.w, h: o.h }));
    for (const r of this.tagRects) avoid.push({ x: r.x, y: r.y, w: r.w, h: r.h });
    const [cx, cy] = [vw / 2, vh / 2];
    const text = new Map<number, string>();
    for (const s of sources) {
      if (text.has(s.enemy)) continue;
      const km = (Math.hypot(s.ex - cx, s.ey - cy) / cam.scale) * this.geo.kmPerCell;
      text.set(s.enemy, t('formation.enemyAway', { name: this.formationName(s.enemy, this.formTemplate[index.get(s.enemy)!]!), km: Math.round(km) }));
    }
    ctx.font = POINTER_FONT(this.unitScale);
    const pointers = enemyPointers(sources, vw, vh, avoid, this.unitScale, (e) => ctx.measureText(text.get(e) ?? '').width);
    const colour = (n: number): string => `#${spriteTint(this.ownColor.get(n) ?? 0x888888).toString(16).padStart(6, '0')}`;
    this.enemyPointerBoxes = drawEnemyPointers(ctx, pointers, alpha, colour, (p) => text.get(p.enemy) ?? '', vw, vh, this.unitScale);
    this.enemyPointersShown = pointers;
  }

  /** The enemy whose pointer is under a CSS-px point (PLAN 7.34d), or 0. */
  enemyPointerAt(sx: number, sy: number): number {
    for (let k = this.enemyPointerBoxes.length - 1; k >= 0; k--) {
      const b = this.enemyPointerBoxes[k]!;
      if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) return this.enemyPointersShown[k]!.enemy;
    }
    return 0;
  }

  /** The enemy formation `id` is in contact with, from the last snapshot (PLAN 7.34d), or 0 (tests). */
  formationEnemy(id: number): number {
    const i = this.formIds.indexOf(id);
    return i < 0 ? 0 : this.formEnemy[i]!;
  }

  /** Side of an element sprite in CSS px (the shader's rule: ELEMENT_CELLS, at least ELEMENT_MIN_PX, × the size setting). */
  get elementPx(): number {
    return Math.max(ELEMENT_CELLS * sizeScale * this.controller.cam.scale, ELEMENT_MIN_PX) * this.unitScale;
  }

  /**
   * The hull of element `i`'s ship on the screen, CSS px from stern to bow, by the shader's rule of
   * the layer that draws most of it (the elements at T2, the figures at T3); 0 for what is no ship
   * (PLAN 7.132; tests).
   */
  shipHullPx(i: number): number {
    const frame = this.elementFrame(i);
    const share = shipHullShare(frame);
    if (share === 0) return 0;
    const scale = this.controller.cam.scale;
    const side =
      this.shares.individuals > 0.5
        ? Math.max(shipSideCells(frame, this.geo.kmPerCell) * scale, FIGURE_MIN_PX, this.shipMinPx(SLOT_GAP_CELLS * sizeScale * scale)[frame]!)
        : Math.max(ELEMENT_CELLS * sizeScale * scale, ELEMENT_MIN_PX, ELEMENT_FRAME_MIN_PX[frame]!);
    return side * this.unitScale * share * this.elementHeroScale(i);
  }

  /**
   * Over the element sprites (PLAN 2.4): the wrecks of the elements that died, the hulls of the
   * tanks lost at T3 (PLAN 3.6d) and the marks of what else was lost (PLAN 3.11d), then tracers, muzzle flashes and impacts.
   */
  private drawFx(cam: Camera, now: number): void {
    const ctx = this.overlay.getContext('2d')!;
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    // A struck city's ruin (PLAN 7.11b), under the wrecks: at every tier.
    this.ruinsShown = drawRuins(ctx, this.ruins, cam, this.geo, vw, vh);
    this.wrecks.draw(ctx, cam, this.geo, vw, vh, now, this.elementOpacity, Math.min(this.elementPx, WRECK_MAX_PX * this.unitScale));
    // A ball destroyed: its crossed eyes over its wreck, fading (PLAN 7.174e).
    if (this.flagTexture) this.deadBalls.draw(ctx, cam, this.geo, vw, vh, now, this.elementOpacity, this.elementPx, (n) => this.flags.canvasOf(n));
    // The line of contact between two formations in contact facing each other (PLAN 7.11a).
    this.contactLinesShown = this.drawContact(ctx, cam, vw, vh);
    // Toward the enemy of a formation in contact whose enemy is off the frame (PLAN 7.34d).
    this.drawPointers(ctx, cam, vw, vh);
    // At T3 a shot leaves the muzzle of a figure, where the turret of this frame has it (PLAN 3.6c).
    const figures = this.individualCount > 0 ? this.shares.individuals : 0;
    // A burning hull and a mark of the fallen are a figure's: they are there at the zoom of the
    // figures. Not only while the view holds figures: they lie where the fight was after it has
    // moved off the screen (PLAN 7.23a0; the share is the zoom's when the view has no element).
    this.hulls.draw(ctx, cam, this.geo, vw, vh, now, this.elementOpacity * this.shares.individuals, FIGURE_MIN_PX, this.unitScale);
    const close = { share: figures, minPx: FIGURE_MIN_PX, turret: (id: number, hull: number, t: number) => this.turretAims.angleAt(id, hull, t), hero: (id: number, t: number) => this.heroMuzzle(id, t) };
    // Powder's cloud is before what stands at the shooter's slot: a ball, or a sprite's man and his musket (R524).
    this.fire.draw(ctx, cam, this.geo, vw, vh, now, this.elementOpacity, this.unitScale, close, this.elementPx * (this.flagTexture ? BALL_R / 2 : 0.4));
  }

  /** God Mode's Halve (ROADMAP R429): when its art began on the render clock (-1: none), and what the last frame drew of it (tests). */
  private halvingStart = -1;
  halvingShown: HalvingShown | null = null;
  /** Begins the Halve's art; returns the ms until its fingers snap. */
  startHalving(): number {
    this.halvingStart = performance.now();
    this.halvingHeard = false;
    this.dirty = true;
    return SNAP_MS;
  }
  /** Whether the art asks for a frame: while it plays, and once more when its time is up, the frame that wipes it (by the clock, so an art no frame drew to its end, a time-lapse's, does not keep the map drawing). */
  private halvingMoves(now: number): boolean {
    if (this.halvingStart < 0) return false;
    if (now - this.halvingStart >= HALVING_MS) {
      this.halvingStart = -1;
      this.halvingShown = null;
    }
    return true;
  }

  /** The hand, the flash and the dust, over everything of the map. */
  private drawHalvingFx(now: number): void {
    if (this.halvingStart < 0) return;
    if (now - this.halvingStart >= HALVING_MS) {
      this.halvingStart = -1;
      this.halvingShown = null;
      return;
    }
    this.halvingShown = drawHalving(this.overlay.getContext('2d')!, this.canvas.clientWidth, this.canvas.clientHeight, Math.max(0, now - this.halvingStart));
    // The snap is heard at the frame that draws it (ROADMAP R436), once.
    if (this.halvingShown?.snapped && !this.halvingHeard) {
      this.halvingHeard = true;
      this.onAct?.('snap');
    }
  }
  private halvingHeard = false;

  /** God Mode's giant pancake (ROADMAP R423), over the units, their fire and the capitals' flags, at every zoom. */
  private drawPancakeFx(cam: Camera, now: number): void {
    const cake = this.pancakeAt(now);
    this.pancakeDrawn = now;
    const ctx = this.overlay.getContext('2d')!;
    this.pancakeReachShown = cake ? drawPancakeReach(ctx, cake, this.pancake!.reach, cam, this.geo, this.canvas.clientWidth, this.canvas.clientHeight) : null;
    this.pancakeShown = cake ? drawPancake(ctx, cake, this.pancake!.reach, cam, this.geo, this.canvas.clientWidth, this.canvas.clientHeight, now) : null;
    this.pancakeSounds(cake);
  }

  /** The quiet counters' opacity held through a pinch (`drawUnitMarkers`, ADR-1248). */
  private pinchQuiet: number | undefined;

  /** Whether `nation`'s counters fade out at the world's zoom (ROADMAP R108): at war with no one, and not the nation played or looked at. */
  private quietNation(nation: number): boolean {
    return !this.atWar.has(nation) && nation !== this.selectionNation && nation !== this.selected;
  }

  /** T1 operational markers (PLAN 2.1) and T0 counters (PLAN 2.2) on the overlay. */
  private drawUnitMarkers(cam: Camera, now: number): void {
    // T0 counters, T1 markers or T2 sprites: timed handovers, so at rest only one layer is drawn
    // (PLAN 1.45a, 2.7b). The markers have what the counters and the sprites leave them.
    const share = this.shares.markers;
    const alpha = share * this.morph.box;
    this.markerOpacity = alpha;
    this.markerRects = [];
    this.orderLineIds = [];
    const ctx = this.overlay.getContext('2d')!;
    // The nation's own colour in every map mode (the palette carries the mode's colours).
    const hex = (id: number): string => `#${(this.ownColor.get(id) ?? 0x888888).toString(16).padStart(6, '0')}`;
    const flagOf = (n: number): CanvasImageSource | null => this.flags.canvasOf(n);
    const src: CounterSource[] = [];
    // Beyond QUIET_FROM_M the nations at peace are a layer of their own that fades out (ROADMAP R108).
    const quiet: CounterSource[] = [];
    // In a pinch the counters of nations at peace keep the opacity of its first frame (ADR-1248): they neither come
    // in nor go out under the fingers.
    const widest = (this.geo.kmPerCell * 1000) / minScale(this.geo, this.canvas.clientWidth, this.canvas.clientHeight);
    const zoomQuiet = this.quietCountersKept ? 1 : quietAlphaAt(this.metresPerPx, widest);
    if (!this.controller.pinching || this.pinchQuiet === undefined) this.pinchQuiet = zoomQuiet;
    const quietAlpha = this.pinchQuiet;
    // A hero is a counter of its own, larger, with its name (PLAN 7.184b3): not in its nation's.
    const heroes: HeroCounter[] = [];
    // A fleet is a counter of its own, drawn as a navy's (PLAN 4.10a).
    for (let i = 0; i < this.formIds.length; i++) {
      const naval = this.templates[this.formTemplate[i]!]?.domain === 1;
      if (this.heroAt(i)) heroes.push({ id: this.formIds[i]!, nation: this.formNation[i]!, naval, x: this.formX[i]!, y: this.formY[i]!, name: this.formationName(this.formIds[i]!, this.formTemplate[i]!), ...(this.heroPictures && this.heroKinds.has(this.formIds[i]!) ? { kind: this.heroKinds.get(this.formIds[i]!)! } : {}) });
      else (quietAlpha < 1 && this.quietNation(this.formNation[i]!) ? quiet : src).push({ x: this.formX[i]!, y: this.formY[i]!, nation: counterNation(this.formNation[i]!, naval), strength: this.formStrength[i]! });
    }
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    // The sorties in flight (PLAN 5.7a), at every tier (PLAN 5.9), where they are at this frame's time: under
    // the counters, which stay readable over them. A snapshot of tick T + 1 is the world after the
    // hour that began at T, which the page plays from its arrival (the formations go from where
    // they were to where they are): the frame's time is T + its share of the tick (PLAN 5.7d: it
    // was T + 1 + the share, the sorties an hour ahead of all else and of their own fights).
    // In its sprites' tint, as its men and tanks (PLAN 7.51a: Germany's grey was drawn as it is
    // on the map, under a white edge: "white glyphs").
    const tint = (n: number): string => `#${this.nationColor(n).toString(16).padStart(6, '0')}`;
    // In the ball look each plane its silhouette with a small countryball on it (PLAN 7.174f, 7.180).
    const balls = this.unitLook === 'balls';
    // The breakthrough corridors in force (ROADMAP R53e), on the ground: under the sorties and the counters.
    this.corridorMarks = drawCorridors(ctx, this.corridors, cam, this.geo, vw, vh, tint, this.unitScale);
    this.sortieMarks = drawSorties(ctx, this.sorties, this.tickProgress(now) - 1, cam, this.geo, vw, vh, 1, tint, this.unitScale, this.shares.individuals, balls ? flagOf : undefined);
    // The air's fights, bombs and flak (PLAN 5.7b), with the sorties; at T3 a strike's bombs on
    // the men it hit, its formation's drawn elements (PLAN 5.9).
    this.airFx.draw(ctx, cam, this.geo, vw, vh, now, airFxSize(cam.scale, this.unitScale), this.shares.individuals, (f) => this.elementPlaces(f));
    // At the world's zoom a hero's counter is the others' size: at twice it, four covered Germany, France and Italy's
    // names in 1940 (ROADMAP R40d; critic run 48, R48-N3); twice from 5,000 m/px, blended between (R42c, R49-N1).
    // Those at peace first, under the others (ROADMAP R108).
    this.quietCounters.draw(ctx, quiet, cam, this.geo, vw, vh, (1 - share) * quietAlpha, now, hex, flagOf, this.unitScale * COUNTER_SCALE, balls);
    this.counters.draw(ctx, src, cam, this.geo, vw, vh, 1 - share, now, hex, flagOf, this.unitScale * COUNTER_SCALE, balls, heroes, heroScaleAt(this.metresPerPx));
    // The voyages over the sea of the formations whose orders are shown (ROADMAP R17c), at every tier.
    const shownTo: OrderViewer = { picked: this.picked, selected: this.selectedFormations, player: this.selectionNation, nation: this.selected };
    const nationOf = new Map<number, number>();
    for (let i = 0; i < this.formIds.length; i++) nationOf.set(this.formIds[i]!, this.formNation[i]!);
    drawVoyages(ctx, this.voyages, VOYAGE_STRIDE, (id) => orderShown(id, nationOf.get(id) ?? 0, shownTo), cam, this.geo, vw, vh, this.unitScale);
    // The sea battles going on (PLAN 4.10b), at T0 to T2: gone with the figures of T3.
    this.seaMarks = drawSeaBattles(ctx, this.seas, cam, this.geo, vw, vh, 1 - this.shares.individuals, this.unitScale);
    if (share * Math.max(this.morph.box, this.morph.bar) <= 0.01) {
      // No markers: the next ones take their places in their stacks at once.
      this.markerStacks.clear();
      this.siegeMarks = drawSieges(ctx, this.sieges, cam, this.geo, vw, vh, 1 - this.shares.individuals, tint, this.unitScale);
      // A held landing's transports joined to the fleet that holds them (ROADMAP R53e), over the counters.
      this.holdMarks = drawHolds(ctx, this.holds, cam, this.geo, vw, vh, tint, this.unitScale);
      // The landing an order under the cursor is for (ADR-827, ROADMAP R27b), over everything.
      this.landingEdges = this.marks.map((k) => drawLandingMark(ctx, k, cam, this.geo, vw, vh, this.unitScale));
      return;
    }
    const w = this.geo.w;
    const markers: MarkerInput[] = [];
    // For the stacks (PLAN 2.7s1): each marker's centre in px, as cells × scale (panning does not reshuffle them).
    const items: StackItem[] = [];
    // Whose order lines are drawn (PLAN 7.4b): what is picked, selected or the player's, and the open nation's.
    const viewer: OrderViewer = { picked: this.picked, selected: this.selectedFormations, player: this.selectionNation, nation: this.selected };
    this.orderLineIds = [];
    for (let i = 0; i < this.formIds.length; i++) {
      // At its copy nearest the camera (PLAN 7.4f43): markers either side of the seam stand side by
      // side on the screen, a map's width apart in its cells.
      const fx = this.geo.wrapX ? this.formX[i]! + w * Math.round((cam.cx - this.formX[i]!) / w) : this.formX[i]!;
      // A hero is never in a stack (PLAN 7.184b3): its marker, larger, stands alone.
      const hero = this.heroAt(i);
      if (!hero) items.push({ id: this.formIds[i]!, nation: this.formNation[i]!, x: fx * cam.scale, y: this.formY[i]! * cam.scale, strength: this.formStrength[i]!, generation: this.formGen[i]! });
      const t = this.templates[this.formTemplate[i]!];
      const moving = (this.formFlags[i]! & FormationFlag.moving) !== 0 && orderShown(this.formIds[i]!, this.formNation[i]!, viewer);
      if (moving) this.orderLineIds.push(this.formIds[i]!);
      const target = this.formTarget[i]!;
      const look = wornBy(t?.look, this.hats.get(this.formNation[i]!));
      markers.push({
        id: this.formIds[i]!,
        nation: this.formNation[i]!,
        x: this.formX[i]!,
        y: this.formY[i]!,
        strength: this.formStrength[i]!,
        full: t?.men ?? 0,
        symbol: t?.symbol ?? 'infantry',
        ...(look ? { look } : {}),
        naval: t?.domain === 1,
        wayShown: t?.domain === 1 || this.formIds[i] === this.picked || this.selectedFormations.has(this.formIds[i]!),
        engaged: (this.formFlags[i]! & FormationFlag.engaged) !== 0,
        retreating: (this.formFlags[i]! & FormationFlag.retreating) !== 0,
        target: moving ? [(target % w) + 0.5, Math.floor(target / w) + 0.5] : null,
        way: moving && this.formWayStart[i + 1]! - this.formWayStart[i]! >= 4 ? this.formWay.subarray(this.formWayStart[i]!, this.formWayStart[i + 1]!) : null,
        hero,
        ...(hero && this.heroPictures && this.heroKinds.has(this.formIds[i]!) ? { heroKind: this.heroKinds.get(this.formIds[i]!)! } : {}),
        ...(hero && this.formHealth[i] !== undefined && this.formHealth[i] !== NO_HEALTH ? { health: this.formHealth[i]! / 100 } : {}),
      });
    }
    // (The boxes do not move while they shrink into the T2 sprites: ADR-72.)
    const stacks = this.markerStacks.frame(items, MARKER_W * this.unitScale, MARKER_H * this.unitScale, now, this.morph.scale < 1, STACK_RULE_TIGHT, this.controller.pinching);
    this.markerRects = drawMarkers(ctx, markers, this.majors, cam, this.geo, vw, vh, share, hex, flagOf, this.unitScale, this.morph, stacks, this.picked, this.unitLook === 'balls');
    this.siegeMarks = drawSieges(ctx, this.sieges, cam, this.geo, vw, vh, 1 - this.shares.individuals, tint, this.unitScale);
    // A held landing's transports joined to the fleet that holds them (ROADMAP R53e), over the markers (at 1500 m/px
    // the transports' marker hid its ring).
    this.holdMarks = drawHolds(ctx, this.holds, cam, this.geo, vw, vh, tint, this.unitScale);
    // The landing an order under the cursor is for (ADR-827, ROADMAP R27b), over the markers.
    this.landingEdges = this.marks.map((k) => drawLandingMark(ctx, k, cam, this.geo, vw, vh, this.unitScale));
  }

  /** The flashes of land that changed hands (ROADMAP R90b); tests read how many cells flash. */
  readonly flashes = new ControlFlashes();

  /**
   * The marches to draw as arrows (ROADMAP R89b, ADR-1073): every advance, bold, of any nation; and the other marches
   * of what is looked at (`orderShown`), faint. Each from `from` its formation's index, or from where it stands; a hero's
   * `lift` of its id further down (ROADMAP R290, ADR-1217: where its marker stands clear of the others at T1).
   * Which march is an advance the worker says (`FormationFlag.advancing`; ROADMAP R96, R235, ADR-1162): of a nation at
   * war, onto land it may take from an enemy within `ADVANCE_REACH_KM`; not a retreat, nor over a front the
   * historical track holds. An advance's way is to the cell it presses on (the worker's too, by its route: `formFront`)
   * and no further, and any other march's as far as its own side of a front goes (ROADMAP R241, ADR-1165): an arrow's
   * stretch of its way is a length on the screen, and of a line to the march's target it lay 2 cells past the front at
   * 1,000 m/px where it stayed in its own cell at 60.
   */
  private marchesShown(viewer: OrderViewer, from?: (i: number) => [number, number]): March[] {
    const w = this.geo.w;
    const marches: March[] = [];
    for (let i = 0; i < this.formIds.length; i++) {
      if ((this.formFlags[i]! & FormationFlag.moving) === 0 || this.templates[this.formTemplate[i]!]?.domain !== 0) continue;
      const id = this.formIds[i]!;
      const bold = (this.formFlags[i]! & FormationFlag.advancing) !== 0;
      if (!bold && !orderShown(id, this.formNation[i]!, viewer)) continue;
      const [fx, fy] = [this.formFront[2 * i]!, this.formFront[2 * i + 1]!];
      if (bold && !Number.isNaN(fx)) {
        // An advance (ROADMAP R241): from where it is drawn to the cell it presses on, and no further.
        const [sx, sy] = from ? from(i) : [this.formX[i]!, this.formY[i]!];
        marches.push({ id, nation: this.formNation[i]!, men: this.formStrength[i]!, line: [sx, sy, fx, fy] });
        continue;
      }
      const target = this.formTarget[i]!;
      const ws = this.formWayStart[i]!;
      const we = this.formWayStart[i + 1]!;
      let line = orderLine({ x: this.formX[i]!, y: this.formY[i]!, target: [(target % w) + 0.5, Math.floor(target / w) + 0.5], way: we - ws >= 4 ? this.formWay.subarray(ws, we) : null, ...(from ? { from: from(i) } : {}) }, this.geo)!;
      // A march behind the lines is drawn on its own side of a front (R241): its line is straight to its target.
      const own = this.ownSideOf(i, line);
      if (own < Infinity) line = wayStart(line, own);
      marches.push({ id, nation: this.formNation[i]!, men: this.formStrength[i]!, line, ...(bold ? {} : { faint: true }) });
    }
    return marches;
  }

  /** How far each march's line runs before land an enemy holds, cells, by the formation's index: of the last snapshot (`ownSideOf`). */
  private readonly ownSide = new Map<number, number>();

  /**
   * How far the line of formation `i`'s march runs before it comes onto land a nation at war with its own holds, in
   * cells (ROADMAP R241; Infinity where it comes onto none): looked at once a snapshot. A way over the map's seam has
   * cells beyond its width: whose they are is read at the cell's own place.
   */
  private ownSideOf(i: number, line: ArrayLike<number>): number {
    const kept = this.ownSide.get(i);
    if (kept !== undefined) return kept;
    const w = this.geo.w;
    const nation = this.formNation[i]!;
    const far = !this.atWar.has(nation)
      ? Infinity
      : ownSideLength(line, (x, y) => {
          const holder = this.controlGrid[Math.floor(y) * w + (((Math.floor(x) % w) + w) % w)] ?? 0;
          return holder !== 0 && holder !== nation && this.warPairs.has(nation < holder ? nation * 65536 + holder : holder * 65536 + nation);
        });
    this.ownSide.set(i, far);
    return far;
  }

  /**
   * The marches' arrows of the frame (ROADMAP R89a, R89b), on the names' canvas under the names (R89c): a nation's
   * name and a city's read over a pale arrow, and were not read under one (until R89c the arrows were on the
   * overlay with the units, over every name). So they are under the counters, the markers and the tags too. With
   * whichever unit layer is drawn: the counters' share beyond T1 and the boxes' at it, from where the formations
   * stand; the sprites' at T2 and T3, from where each is drawn between ticks.
   */
  private drawArrows(ctx: CanvasRenderingContext2D, cam: Camera, now: number): void {
    const viewer: OrderViewer = { picked: this.picked, selected: this.selectedFormations, player: this.selectionNation, nation: this.selected };
    const boxes = this.shares.markers * this.morph.box;
    // In a pinch the counters can be the layer shown inside T1 (ADR-1246): their arrows with them.
    const farZoom = this.controller.pinching ? this.handover.near !== true : this.metresPerPx > T1_MAX_M;
    const far = Math.max(farZoom ? 1 - this.shares.markers : 0, boxes);
    const close = Math.min(this.shares.elements, 1 - boxes);
    const t = this.tickProgress(now);
    // The nation played, else the one looked at (ROADMAP R106): its arrows whole, the others' thinner.
    const own = this.selectionNation || this.selected;
    this.moveArrows = [
      ...(far > 0.01 ? this.drawMarches(ctx, this.marchesShown(viewer), cam, far, own) : []),
      ...(close > 0.01 ? this.drawMarches(ctx, this.marchesShown(viewer, (i) => this.shownAt(i, t)), cam, close, own) : []),
    ];
  }

  /** Draws the arrows of `marches` at `alpha` (ROADMAP R89a) and returns them. */
  private drawMarches(ctx: CanvasRenderingContext2D, marches: readonly March[], cam: Camera, alpha: number, own = 0): DrawnArrow[] {
    if (alpha <= 0.01 || marches.length === 0) return [];
    const [vw, vh] = [this.canvas.clientWidth, this.canvas.clientHeight];
    ctx.save();
    ctx.globalAlpha = alpha;
    const drawn = drawMoveArrows(ctx, groupMarches(marches, cam.scale), (x, y) => worldToScreen(cam, x, y, vw, vh), itemOffsets(cam, this.geo, vw), vw, vh, (n) => arrowFill(this.ownColor.get(n) ?? 0x888888), this.unitScale, own);
    ctx.restore();
    return drawn;
  }

  /** The formations whose order lines the markers of the last frame drew (PLAN 7.4b; tests). */
  orderLineIds: number[] = [];

  /** The movement arrows of the last frame (ROADMAP R89a), the markers' and the close tiers' (tests). */
  moveArrows: DrawnArrow[] = [];

  /** The tags of the formations in the view at T2 and T3, as they were drawn last (PLAN 2.14a; tests, and the names keep clear of them). */
  tagRects: PlacedTag[] = [];
  /** The boxes of the formations' elements the tags were laid out by, CSS px (tests and probes). */
  tagInputs: TagInput[] = [];
  /** Tags that found no free place in the last frame (tests). */
  tagsLeft = 0;
  /** The opacity the tags were drawn with last (tests). */
  tagOpacity = 0;
  /** The formation under the mouse, by its tag or its elements in the last frame, or 0 (R81i: its tag whole at a battle). */
  tagHover = 0;
  /** The mouse on the canvas, CSS px, or null; and the box it took `tagHover` by (its short tag's, or its elements'). */
  private tagMouse: { x: number; y: number } | null = null;
  private tagHoverBox: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** The snapshot and camera `tagHover` was last read at. */
  private tagHoverRead: { snap: number; cx: number; cy: number; scale: number } = { snap: NaN, cx: NaN, cy: NaN, scale: NaN };

  /**
   * Reads `tagHover` from the mouse; true when it changed. The hovered formation is kept while the mouse is in the box it
   * was taken by, its tag or its elements: grown whole, its tag can be laid elsewhere than its short one stood, and that
   * would take the hover from it at the next move (a flicker).
   */
  private readTagHover(): boolean {
    const m = this.tagMouse;
    const was = this.tagHover;
    const c = this.controller.cam;
    this.tagHoverRead = { snap: this.snapArrival, cx: c.cx, cy: c.cy, scale: c.scale };
    if (!m) {
      this.tagHover = 0;
      this.tagHoverBox = null;
      return was !== 0;
    }
    const inBox = (b: { x0: number; y0: number; x1: number; y1: number } | null | undefined): boolean => !!b && m.x >= b.x0 && m.x <= b.x1 && m.y >= b.y0 && m.y <= b.y1;
    const tagBox = (t: PlacedTag): { x0: number; y0: number; x1: number; y1: number } => ({ x0: t.x, y0: t.y, x1: t.x + t.w, y1: t.y + t.h });
    if (was !== 0 && (inBox(this.tagHoverBox) || this.tagRects.some((t) => t.id === was && inBox(tagBox(t))) || this.tagInputs.some((b) => b.id === was && inBox(b)))) return false;
    const t = this.tagRects.find((r) => inBox(tagBox(r)));
    let id = t?.id ?? 0;
    let box = t ? tagBox(t) : null;
    if (!t) {
      let area = Infinity;
      for (const b of this.tagInputs) {
        const a = (b.x1 - b.x0) * (b.y1 - b.y0);
        if (a < area && inBox(b)) [id, area, box] = [b.id, a, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }];
      }
    }
    this.tagHover = id;
    this.tagHoverBox = box;
    return id !== was;
  }
  /** Whether the last frame's tags were at a battle (R81i): BATTLE_TAG_M or nearer, a formation in contact in view (tests). */
  tagBattle = false;
  /** The tags of a pinch's frames (`drawFormationTags`, ADR-1249): those of its first, carried with their formations. */
  private pinchTags: PlacedTag[] | undefined;

  /**
   * What the page has above the map that a tag does not stand under (PLAN 2.14f2): the war
   * banners and the bottom bar, as boxes in CSS px of the page. The game wires it; a view
   * without the page's interface has none.
   */
  tagObstacles: () => TagObstacle[] = () => [];

  /**
   * A formation's name as it is shown: its kind and its number ("Infantry division 658"). The flag beside it says whose.
   * A hero's (PLAN 7.184b1) is its name alone ("Yamato"): there is one of it.
   */
  formationName(id: number, template: number): string {
    const info = this.templates[template];
    const key = info?.nameKey;
    if (info?.hero && key) return t(key as MessageKey);
    return t('formation.name', { kind: key ? t(key as MessageKey) : t('formation.kind.unknown'), n: id });
  }

  /** Whether the formation at index `i` of the last snapshot is a hero (PLAN 7.184b): by its template, as the worker sent it. */
  private heroAt(i: number): boolean {
    return this.templates[this.formTemplate[i]!]?.hero === true;
  }

  /** The ids of the hero formations of the last snapshot (PLAN 7.184b2: their sprites' size). */
  private heroIdSet(): Set<number> {
    const out = new Set<number>();
    for (let i = 0; i < this.formIds.length; i++) if (this.heroAt(i)) out.add(this.formIds[i]!);
    return out;
  }

  /** The hero formations of the last snapshot (PLAN 7.184b; tests). */
  heroFormations(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.formIds.length; i++) if (this.heroAt(i)) out.push(this.formIds[i]!);
    return out;
  }

  /**
   * The tags of T2 and T3 (PLAN 2.14a): flag, strength and name by every formation that has
   * elements in the view. They come in with the sprites, as the markers' boxes go.
   */
  private drawFormationTags(cam: Camera): void {
    const alpha = this.shares.elements;
    this.tagOpacity = alpha;
    this.tagRects = [];
    this.tagInputs = [];
    this.tagsLeft = 0;
    this.selectionBoxes = [];
    if (alpha <= 0.01) return;
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    const offs = wrapOffsets(cam, this.geo, vw, SEAM_MARGIN);
    // The box of each formation's elements on the screen, per copy of a looping map.
    // Keyed by formation and copy: a number, for a section of up to 40,000 elements a frame.
    const copies = Math.max(1, offs.length);
    const boxes = new Map<number, [number, number, number, number]>();
    const grow = (key: number, px: number, py: number, r: number): void => {
      const b = boxes.get(key);
      if (!b) boxes.set(key, [px - r, py - r, px + r, py + r]);
      else {
        if (px - r < b[0]) b[0] = px - r;
        if (py - r < b[1]) b[1] = py - r;
        if (px + r > b[2]) b[2] = px + r;
        if (py + r > b[3]) b[3] = py + r;
      }
    };
    if (this.elementCount > 0) {
      // Half an element's sprite around its middle, as it is drawn.
      const r = Math.max(2.5 * this.unitScale, this.elementPx / 2);
      for (let i = 0; i < this.elementCount; i++) {
        for (let k = 0; k < offs.length; k++) {
          const [px, py] = worldToScreen(cam, this.elementX[i]! + offs[k]!, this.elementY[i]!, vw, vh);
          if (px < -vw || px > 2 * vw || py < -vh || py > 2 * vh) continue;
          grow(this.elementFormation[i]! * copies + k, px, py, r * this.elementHeroScale(i));
        }
      }
      // A hero's box is its picture's (ROADMAP R288): its tag stands clear of the vehicle, and a click on the vehicle is on it.
      if (this.flagTexture && this.heroPictures) {
        for (const h of this.heroSprites(cam, 1, 1, offs)) {
          const b = heroSideBox(h);
          const key = h.formation * copies + h.copy;
          grow(key, vw / 2 + b.x0, vh / 2 + b.y0, 0);
          grow(key, vw / 2 + b.x1, vh / 2 + b.y1, 0);
        }
      } else if (this.heroPictures) {
        // From above it turns with its facing: the box of its length and width as it lies.
        for (const h of this.heroTops(cam, 1, 1, offs, performance.now(), this.individualCount > 0 ? this.shares.individuals : 0)) {
          const [hx, hy] = heroTopHalf(h);
          const [c, sn] = [Math.abs(Math.cos(h.facing)), Math.abs(Math.sin(h.facing))];
          const key = h.formation * copies + h.copy;
          grow(key, vw / 2 + h.x - (c * hx * TOP_REACH + sn * hy), vh / 2 + h.y - (sn * hx * TOP_REACH + c * hy), 0);
          grow(key, vw / 2 + h.x + (c * hx * TOP_REACH + sn * hy), vh / 2 + h.y + (sn * hx * TOP_REACH + c * hy), 0);
        }
      }
    } else {
      // No elements arrived: the stand-in sprites of the formations (`drawSprites`).
      const r = Math.min(STAND_IN_MAX_PX * this.unitScale, Math.max(8, MARKER_CELLS * sizeScale * cam.scale)) / 2;
      for (let i = 0; i < this.formIds.length; i++) {
        for (let k = 0; k < offs.length; k++) {
          const [px, py] = worldToScreen(cam, this.blockX[i]! + offs[k]!, this.blockY[i]!, vw, vh);
          if (px < -r || px > vw + r || py < -r || py > vh + r) continue;
          grow(this.formIds[i]! * copies + k, px, py, r);
        }
      }
    }
    // The selected formations' boxes, for their rings (`drawSelection`), per copy of the map.
    if (this.selectedFormations.size > 0) {
      for (const [key, b] of boxes) if (this.selectedFormations.has(Math.floor(key / copies))) this.selectionBoxes.push(b);
    }
    if (boxes.size === 0) return;
    const index = new Map<number, number>();
    for (let i = 0; i < this.formIds.length; i++) index.set(this.formIds[i]!, i);
    const items: TagInput[] = [];
    for (const [key, b] of boxes) {
      const id = Math.floor(key / copies);
      const i = index.get(id);
      if (i === undefined) continue;
      items.push({
        id,
        nation: this.formNation[i]!,
        strength: this.formStrength[i]!,
        // A hero's tag reads its health (ROADMAP R11): its men stay whole while it is hurt.
        text: this.formHealth[i] !== undefined && this.formHealth[i] !== NO_HEALTH ? `${this.formHealth[i]}%` : strengthText(this.formStrength[i]!),
        name: this.formationName(id, this.formTemplate[i]!),
        engaged: (this.formFlags[i]! & FormationFlag.engaged) !== 0,
        picked: id === this.picked,
        naval: this.templates[this.formTemplate[i]!]?.domain === 1,
        // Its men of its template's (ROADMAP R114); a hero's tag reads its health.
        ...(this.formHealth[i] !== undefined && this.formHealth[i] !== NO_HEALTH ? { share: this.formHealth[i]! / 100 } : (this.templates[this.formTemplate[i]!]?.men ?? 0) > 0 ? { share: this.formStrength[i]! / this.templates[this.formTemplate[i]!]!.men } : {}),
        x0: b[0],
        y0: b[1],
        x1: b[2],
        y1: b[3],
      });
    }
    // At a battle (R81i, ADR-1037, the user's decision): at BATTLE_TAG_M and nearer, with a formation in contact in the
    // view, the tag of one not in contact is one line, its flag and strength; the engaged, the picked, the selected and
    // the hovered keep the whole tag.
    const inView = (it: TagInput): boolean => it.x1 >= 0 && it.x0 <= vw && it.y1 >= 0 && it.y0 <= vh;
    // A pinch's frames keep the tags laid out at its first (ADR-1249), each by its formation where that has gone: none
    // comes in, goes out, shortens or moves to another side under the fingers. The frame after the lift lays them out.
    const held = this.controller.pinching ? this.pinchTags : undefined;
    if (held) {
      this.tagInputs = items;
      this.tagsLeft = 0;
      this.tagRects = followTags(held, items, vw, vh);
      this.pinchTags = this.tagRects;
      const hex = (id: number): string => `#${(this.ownColor.get(id) ?? 0x888888).toString(16).padStart(6, '0')}`;
      drawTags(this.overlay.getContext('2d')!, this.tagRects, alpha, (n) => this.flags.canvasOf(n), hex, this.unitScale);
      return;
    }
    this.tagBattle = this.metresPerPx <= BATTLE_TAG_M * 1.001 && items.some((it) => it.engaged && inView(it));
    // A hero keeps its whole tag: its name is who it is (ROADMAP R81i).
    if (this.tagBattle) for (const it of items) it.short = !it.engaged && !it.picked && !this.selectedFormations.has(it.id) && it.id !== this.tagHover && !this.heroAt(index.get(it.id)!);
    const ctx = this.overlay.getContext('2d')!;
    const measure = (text: string, font: string): number => {
      ctx.font = font;
      return ctx.measureText(text).width;
    };
    // The page's boxes, from the canvas's corner.
    const at = this.canvas.getBoundingClientRect();
    const avoid = this.tagObstacles().filter((o) => o.w > 0 && o.h > 0).map((o) => ({ x: o.x - at.left, y: o.y - at.top, w: o.w, h: o.h }));
    const { placed, left } = layoutTags(items, measure, vw, vh, this.unitScale, avoid);
    this.tagInputs = items;
    this.tagsLeft = left;
    this.tagRects = placed;
    this.pinchTags = this.controller.pinching ? placed : undefined;
    const hex = (id: number): string => `#${(this.ownColor.get(id) ?? 0x888888).toString(16).padStart(6, '0')}`;
    drawTags(ctx, placed, alpha, (n) => this.flags.canvasOf(n), hex, this.unitScale);
  }

  /** Where commander `row` is at this frame, cells, by the map's copy nearest the camera; null: he is not on the map (a prisoner, out of service). */
  commanderPoint(row: number, now = performance.now()): [number, number] | null {
    const c = this.commanders.find((m) => m.row === row);
    if (!c) return null;
    const i = c.riding ? -1 : this.formIds.indexOf(c.formation);
    const t = this.tickProgress(now);
    const [x, y] = i >= 0 ? this.shownAt(i, t) : [c.prevX + (this.unwrapped(c.x, c.prevX) - c.prevX) * t, c.prevY + (c.y - c.prevY) * t];
    return [this.unwrapped(x, this.controller.cam.cx), y];
  }

  /** Has the camera follow commander `row` (ROADMAP R553b), with whatever formation he is and between two: until a pan, or he is off the map. */
  followCommander(row: number): void {
    this.controller.follow(() => this.commanderPoint(row));
  }

  /** Lays out the commanders' plates (ROADMAP R553b, `commanderPlates.ts`) over the counters, the markers and the tags, at every zoom, and draws the men and the pins; the plates themselves: `drawCommanderPlates`. */
  private drawCommanders(cam: Camera, now: number): void {
    this.commanderPlates = [];
    if (this.commanders.length === 0) return;
    const ctx = this.overlay.getContext('2d')!;
    const [vw, vh] = [this.canvas.clientWidth, this.canvas.clientHeight];
    // His formation's own card where one is drawn: its tag at T2 and T3, its marker or its stack's at T1 (over the tag at its corner that says how many they are).
    const cards = new Map<number, Box>();
    // No plate lies over another formation's card, or over a counter's number.
    const taken: Box[] = [];
    if (this.markerOpacity > 0.5) {
      for (const m of this.markerRects) {
        if (m.own < 0.5) continue;
        const y = Math.min(m.y, m.tag?.y ?? m.y);
        const card = { x: m.x, y, w: m.w, h: m.y + m.h - y };
        for (const id of m.members) cards.set(id, card);
        taken.push(card);
      }
    }
    if (this.tagOpacity > 0.5) {
      for (const g of this.tagRects) {
        cards.set(g.id, g);
        taken.push(g);
      }
    }
    // At T0 his nation's counter, where it stands on his place.
    const counters = this.handover.near === true ? [] : [...this.counters.drawn, ...this.quietCounters.drawn].filter((b) => b.alpha >= 0.5);
    taken.push(...counters);
    const counterAt = (nation: number, x: number, y: number): Box | undefined => {
      const [sx, sy] = worldToScreen(cam, x, y, vw, vh);
      return counters.find((b) => b.nation === nation && !b.naval && sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
    };
    const near = this.shares.elements;
    const rider = Math.max(RIDER_MIN_PX * this.unitScale, (RIDER_SIZE * BALL_R * this.elementPx) / 2);
    const lift = near > 0.5 ? Math.max(COMMANDER_LIFT_CLOSE * this.unitScale, 1.7 * rider) : COMMANDER_LIFT * this.unitScale;
    const marks: CommanderMark[] = [];
    for (const c of this.commanders) {
      const at = this.commanderPoint(c.row, now);
      if (!at) continue;
      const on = c.riding ? undefined : (cards.get(c.formation) ?? counterAt(c.nation, ...at));
      const dx = this.unwrapped(c.x, c.prevX) - c.prevX;
      if (dx !== 0) this.commanderLook.set(c.row, dx < 0 ? -1 : 1);
      const look = this.commanderLook.get(c.row) ?? 1;
      marks.push({ row: c.row, nation: c.nation, name: t(c.nameKey as MessageKey), x: at[0], y: at[1], formation: c.formation, riding: c.riding, look, lift, ...(on ? { on } : {}) });
    }
    const widths = new Map<string, number>();
    const widthOf = (text: string): number => {
      let w = widths.get(text);
      if (w === undefined) {
        ctx.font = PLATE_FONT(this.unitScale);
        widths.set(text, (w = Math.ceil(ctx.measureText(text).width)));
      }
      return w;
    };
    this.commanderPlates = layoutPlates(marks, cam, this.geo, vw, vh, this.unitScale, widthOf, taken, this.platesHeld);
    const hex = this.nationHex;
    // Among his men he is a ball as they are; in the classic look, whose men are seen from above, his plate alone says where he is.
    if (this.flagTexture) drawRiders(ctx, marks, cam, this.geo, vw, vh, near, rider, (n) => this.flags.canvasOf(n), hex);
    drawPins(ctx, this.commanderPlates, hex, this.unitScale);
  }

  /** Where the plates that left their own places stood in the last frame (`layoutPlates`). */
  private readonly platesHeld = new Map<number, readonly [number, number]>();

  /** The commanders' plates, before the frame of a chosen formation. */
  private drawCommanderPlates(): void {
    drawPlates(this.overlay.getContext('2d')!, this.commanderPlates, 1, (n) => this.flags.canvasOf(n), this.nationHex, this.unitScale, this.picked);
  }
  private readonly nationHex = (id: number): string => `#${(this.ownColor.get(id) ?? 0x888888).toString(16).padStart(6, '0')}`;

  /**
   * The formation under a CSS-px point, of any nation, or 0 (PLAN 2.14b): by what is drawn of it
   * at this zoom. Its tag (T2, T3), its marker (T1), else the nearest of its elements, or its
   * stand-in sprite where no elements arrived. At T0 the counters are nations', not formations'.
   */
  formationPick(sx: number, sy: number): number {
    const inside = (r: { x: number; y: number; w: number; h: number }): boolean => sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h;
    // A commander's plate (ROADMAP R553b), over all of them: his formation; of several, the next one's at each click, as a hero's fold.
    const men = plateAt(this.commanderPlates, sx, sy);
    if (men.length > 0) {
      const key = men.join(',');
      let k = men.indexOf(this.picked);
      if (k < 0 && this.plateRound?.key === key) k = this.plateRound.at;
      const id = k >= 0 && men.length > 1 ? men[(k + 1) % men.length]! : men[0]!;
      this.plateRound = { key, at: men.indexOf(id) };
      return id;
    }
    // A hero's counter (ROADMAP R8, R29-B1): drawn above the others, so the last drawn under the
    // click wins; one with heroes folded into it, or over another hero's (each on its place, ADR-1261), opens the
    // one after the open one, round to the first, as a marker's stack does (`idsAt`). Before, a click on one at the
    // world's zoom went to the nation under it.
    // The place in its round is kept with the panel closed (ROADMAP R14, R30-B1): on a phone the
    // panel the first tap opens covers the counter, and closing it started the round at its lead again.
    const heroIds = idsAt(this.counters.drawn.flatMap((d) => (d.hero === undefined || d.alpha < 0.5 ? [] : [{ x: d.x, y: d.y, w: d.w, h: d.h, members: d.heroes ?? [d.hero] }])), sx, sy);
    if (heroIds.length > 0) {
      const key = heroIds.join(',');
      let k = heroIds.indexOf(this.picked);
      if (k < 0 && this.foldRound?.key === key) k = this.foldRound.at;
      const id = k >= 0 && heroIds.length > 1 ? heroIds[(k + 1) % heroIds.length]! : heroIds[0]!;
      this.foldRound = { key, at: heroIds.indexOf(id) };
      return id;
    }
    if (this.tagOpacity > 0.5) for (const g of this.tagRects) if (inside(g)) return g.id;
    if (this.markerOpacity > 0.5) {
      // A stack (PLAN 7.4f20), or markers drawn over one another (a hero's on its place over a stack's, ADR-1261): a
      // click where the open formation is drawn opens the next drawn there, round to the top's lead; else the top's
      // lead. Each formation there can be picked.
      const ids = idsAt(this.markerRects, sx, sy);
      if (ids.length > 0) {
        const k = ids.indexOf(this.picked);
        return k >= 0 && ids.length > 1 ? ids[(k + 1) % ids.length]! : ids[0]!;
      }
    }
    if (this.shares.elements <= 0.5) return 0;
    const cam = this.controller.cam;
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    const offs = wrapOffsets(cam, this.geo, vw, SEAM_MARGIN);
    let best = 0;
    if (this.elementCount > 0) {
      let bestD = Math.max(10, this.elementPx / 2 + 4);
      for (let i = 0; i < this.elementCount; i++) {
        for (const off of offs) {
          const [px, py] = worldToScreen(cam, this.elementX[i]! + off, this.elementY[i]!, vw, vh);
          const d = Math.hypot(px - sx, py - sy);
          if (d < bestD) {
            bestD = d;
            best = this.elementFormation[i]!;
          }
        }
      }
      return best;
    }
    let bestD = 14;
    for (let i = 0; i < this.formIds.length; i++) {
      for (const off of offs) {
        const [px, py] = worldToScreen(cam, this.blockX[i]! + off, this.blockY[i]!, vw, vh);
        const d = Math.hypot(px - sx, py - sy);
        if (d < bestD) {
          bestD = d;
          best = this.formIds[i]!;
        }
      }
    }
    return best;
  }

  /** What the panel of formation `id` is headed with, from the last snapshot: its name, its kind and its nation; null when it is not there. */
  formationTitle(id: number): { name: string; kind: string; nation: number } | null {
    const i = this.formIds.indexOf(id);
    if (i < 0) return null;
    const key = this.templates[this.formTemplate[i]!]?.nameKey;
    return { name: this.formationName(id, this.formTemplate[i]!), kind: key ? t(key as MessageKey) : t('formation.kind.unknown'), nation: this.formNation[i]! };
  }

  /** The formations of the last snapshot (tests). */
  formationIds(): number[] {
    return Array.from(this.formIds);
  }

  /** Whether formation `id` of the last snapshot is in a fight (a land battle, or a sea battle: PLAN 4.7c; tests). */
  formationEngaged(id: number): boolean {
    const i = this.formIds.indexOf(id);
    return i >= 0 && (this.formFlags[i]! & FormationFlag.engaged) !== 0;
  }

  /** Whether formation `id` of the last snapshot is a fleet (PLAN 4.2b): by its template's domain, as the worker sent it. */
  /** Formation `id`'s voyage in the last snapshot (ROADMAP R17c; `VoyageState`), null for none (tests). */
  voyageState(id: number): number | null {
    for (let i = 0; i + VOYAGE_STRIDE <= this.voyages.length; i += VOYAGE_STRIDE) if (this.voyages[i] === id) return this.voyages[i + 1]!;
    return null;
  }

  formationAfloat(id: number): boolean {
    const i = this.formIds.indexOf(id);
    return i >= 0 && this.templates[this.formTemplate[i]!]?.domain === 1;
  }

  /** Whether formation `id` of the last snapshot is on the march to an order's target (PLAN 7.4b; tests). */
  formationMoving(id: number): boolean {
    const i = this.formIds.indexOf(id);
    return i >= 0 && (this.formFlags[i]! & FormationFlag.moving) !== 0;
  }

  /** Whether formation `id` of the last snapshot is on an advance (ROADMAP R235, `FormationFlag.advancing`): its march's arrow is bold (tests). */
  formationAdvancing(id: number): boolean {
    const i = this.formIds.indexOf(id);
    return i >= 0 && (this.formFlags[i]! & FormationFlag.advancing) !== 0;
  }

  /**
   * Where formation `id` is, from the last snapshot, or null: where its block stands (PLAN
   * 3.11a), which is where a view that goes there finds its elements.
   */
  formationPos(id: number): [number, number] | null {
    const i = this.formIds.indexOf(id);
    return i < 0 ? null : [this.blockX[i]!, this.blockY[i]!];
  }

  /** The points of formation `id`'s order line along its way, `x, y` in cells (PLAN 4.7d: a fleet under way; 7.4g3: a march on land, to where it will stand), or null (tests). */
  formationWay(id: number): number[] | null {
    const i = this.formIds.indexOf(id);
    if (i < 0 || this.formWayStart[i + 1]! - this.formWayStart[i]! < 4) return null;
    return Array.from(this.formWay.subarray(this.formWayStart[i]!, this.formWayStart[i + 1]!));
  }

  /**
   * Where formation `i` of the last snapshot is drawn at this zoom: its T1 marker's place, or
   * its block's where the elements are shown, and on the way from the one to the other with
   * the handover between the two (a selection ring does not jump).
   */
  private drawnAt(i: number): [number, number] {
    const k = this.shares.elements;
    const fx = this.formX[i]!;
    return [fx + (this.unwrapped(this.blockX[i]!, fx) - fx) * k, this.formY[i]! + (this.blockY[i]! - this.formY[i]!) * k];
  }

  /**
   * The middle of the selected formations where they are drawn at `now` (world cells, x near the
   * camera's on a looping map): each between its place a tick before and its place now, as the
   * sprites go, at its marker far out and its block close in (`drawnAt`). Null with none selected.
   */
  followPoint(now = performance.now()): [number, number] | null {
    const t = this.tickProgress(now);
    const cx = this.controller.cam.cx;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let i = 0; i < this.formIds.length; i++) {
      if (!this.selectedFormations.has(this.formIds[i]!)) continue;
      const [x, y] = this.shownAt(i, t);
      sx += this.unwrapped(x, cx);
      sy += y;
      n++;
    }
    return n === 0 ? null : [sx / n, sy / n];
  }

  /**
   * Where formation `i` is drawn at tick progress `t` (world cells, x near its place in the
   * rules): between its place a tick before and its place now, as the sprites go, at its marker
   * far out and its block close in.
   */
  private shownAt(i: number, t: number): [number, number] {
    const k = this.shares.elements;
    const mx = this.unwrapped(this.formPrevX[i]!, this.formX[i]!);
    const bx = this.unwrapped(this.blockPrevX[i]!, this.blockX[i]!);
    const fx = mx + (this.formX[i]! - mx) * t;
    const fy = this.formPrevY[i]! + (this.formY[i]! - this.formPrevY[i]!) * t;
    const x = fx + (this.unwrapped(bx + (this.blockX[i]! - bx) * t, fx) - fx) * k;
    return [x, fy + (this.blockPrevY[i]! + (this.blockY[i]! - this.blockPrevY[i]!) * t - fy) * k];
  }

  /**
   * Order arrows at T2 and T3 (the user's request of 2026-10-29; the markers draw them at T1):
   * for the formations whose lines are shown (`orderShown`), from where each is drawn, faded in
   * as the markers' go.
   */
  private drawCloseOrders(cam: Camera, now: number): void {
    const alpha = Math.min(this.shares.elements, 1 - this.markerOpacity);
    if (alpha <= 0.01) return;
    const viewer: OrderViewer = { picked: this.picked, selected: this.selectedFormations, player: this.selectionNation, nation: this.selected };
    const w = this.geo.w;
    const t = this.tickProgress(now);
    // The fleets' dashed lines and those of what is picked or selected (the marches' arrows are `drawArrows`').
    const orders: OrderArrow[] = [];
    for (let i = 0; i < this.formIds.length; i++) {
      if ((this.formFlags[i]! & FormationFlag.moving) === 0 || !orderShown(this.formIds[i]!, this.formNation[i]!, viewer)) continue;
      if (!this.orderLineIds.includes(this.formIds[i]!)) this.orderLineIds.push(this.formIds[i]!);
      if (this.templates[this.formTemplate[i]!]?.domain !== 1 && this.formIds[i] !== this.picked && !this.selectedFormations.has(this.formIds[i]!)) continue;
      const target = this.formTarget[i]!;
      const ws = this.formWayStart[i]!;
      const we = this.formWayStart[i + 1]!;
      orders.push({
        x: this.formX[i]!,
        y: this.formY[i]!,
        target: [(target % w) + 0.5, Math.floor(target / w) + 0.5],
        way: we - ws >= 4 ? this.formWay.subarray(ws, we) : null,
        from: this.shownAt(i, t),
      });
    }
    if (orders.length === 0) return;
    const ctx = this.overlay.getContext('2d')!;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawOrderArrows(ctx, orders, cam, this.geo, this.canvas.clientWidth, this.canvas.clientHeight, true);
    ctx.restore();
  }

  /** Has the camera follow the selected formations (`followPoint`), or stops it. */
  followSelection(on: boolean): void {
    this.controller.follow(on ? () => this.followPoint() : null);
  }

  /**
   * Where the formation whose panel is open is drawn at `now` (PLAN 7.183; world cells, x near
   * the camera's), as `followPoint` for one. Null with no panel open or the formation gone.
   */
  pickedPoint(now = performance.now()): [number, number] | null {
    if (this.picked === 0) return null;
    const i = this.formIds.indexOf(this.picked);
    if (i < 0) return null;
    const [x, y] = this.shownAt(i, this.tickProgress(now));
    return [this.unwrapped(x, this.controller.cam.cx), y];
  }

  /**
   * Has the camera follow the formation whose panel is open (`pickedPoint`), any nation's, land
   * or sea (PLAN 7.183): until a pan, or its panel closed (Escape, its button, another click) or
   * the formation gone, when the point is null and the follow ends by itself.
   */
  followPicked(): void {
    this.controller.follow(() => this.pickedPoint());
  }

  /** Whether a selection box can be drawn: the player plays a nation, and the game takes boxes. */
  private boxable(): boolean {
    return this.onBoxSelect !== null && this.selectionNation !== 0;
  }

  /**
   * The player's formations in a box of the screen (CSS px), for a box select: those drawn in it
   * (their place where they are drawn, on every copy of a looping map) and, far out, every one
   * a T1 marker in it stands for (a stack's). Land formations alone where there is one; else
   * fleets; never wings (a click orders a march). Ascending ids.
   */
  formationsInBox(ax: number, ay: number, bx: number, by: number, nation: number): number[] {
    const [x0, x1] = ax < bx ? [ax, bx] : [bx, ax];
    const [y0, y1] = ay < by ? [ay, by] : [by, ay];
    const cam = this.controller.cam;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const found = new Set<number>();
    for (let i = 0; i < this.formIds.length; i++) {
      if (this.formNation[i] !== nation) continue;
      const [fx, fy] = this.drawnAt(i);
      for (const off of wrapOffsets(cam, this.geo, w, SEAM_MARGIN)) {
        const [px, py] = worldToScreen(cam, fx + off, fy, w, h);
        if (px >= x0 && px <= x1 && py >= y0 && py <= y1) found.add(this.formIds[i]!);
      }
    }
    for (const m of this.markerRects) {
      if (m.alpha <= 0.01 || m.x > x1 || m.x + m.w < x0 || m.y > y1 || m.y + m.h < y0) continue;
      for (const id of m.members) found.add(id);
    }
    return this.orderable([...found].filter((id) => this.formNation[this.formIds.indexOf(id)] === nation));
  }

  /** Of `ids`, those a click can order to march: the land formations where there is one, else the fleets; never wings. Ascending. */
  orderable(ids: readonly number[]): number[] {
    const domain = (id: number): number => this.templates[this.formTemplate[this.formIds.indexOf(id)]!]?.domain ?? 0;
    const land = ids.filter((id) => domain(id) === 0);
    return (land.length > 0 ? land : ids.filter((id) => domain(id) === 1)).sort((a, b) => a - b);
  }

  /** Draws the selection box while it is drawn: gold, or red for one that takes out of the selection. */
  private drawBox(): void {
    const b = this.box;
    if (!b?.active) return;
    const ctx = this.overlay.getContext('2d')!;
    const [x0, x1] = b.x0 < b.x1 ? [b.x0, b.x1] : [b.x1, b.x0];
    const [y0, y1] = b.y0 < b.y1 ? [b.y0, b.y1] : [b.y1, b.y0];
    ctx.save();
    ctx.fillStyle = b.remove ? 'rgba(255, 140, 120, 0.12)' : 'rgba(255, 226, 138, 0.12)';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.setLineDash([5, 3]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = b.remove ? '#ff9a8a' : SELECTION_GOLD;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0, y1 - y0);
    ctx.restore();
  }

  /** Formations of `nation` in the last snapshot. */
  formationsOf(nation: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.formIds.length; i++) if (this.formNation[i] === nation) out.push(this.formIds[i]!);
    return out;
  }

  /** The nation of a formation in the last snapshot, or 0. */
  formationNation(id: number): number {
    const i = this.formIds.indexOf(id);
    return i < 0 ? 0 : this.formNation[i]!;
  }

  /** The formation of `nation` nearest a CSS-px point within `radius` px, or 0. */
  formationAt(sx: number, sy: number, nation: number, radius = 14): number {
    const cam = this.controller.cam;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    let best = 0;
    let bestD = radius;
    for (let i = 0; i < this.formIds.length; i++) {
      if (this.formNation[i] !== nation) continue;
      const [fx, fy] = this.drawnAt(i);
      for (const off of wrapOffsets(cam, this.geo, w, SEAM_MARGIN)) {
        const [px, py] = worldToScreen(cam, fx + off, fy, w, h);
        const d = Math.hypot(px - sx, py - sy);
        if (d < bestD) {
          bestD = d;
          best = this.formIds[i]!;
        }
      }
    }
    return best;
  }

  /**
   * The living nations' flags in one texture for the countryball look (PLAN 7.174b), kept with each
   * snapshot and with each change of a painted flag; on the GPU only while that look is chosen.
   */
  readonly flagAtlas = new FlagAtlas();
  private flagAtlasVersion = -1;
  /** The flag atlas's texture this frame, while the look is 'balls'. */
  private flagTexture: WebGLTexture | null = null;

  private syncFlagAtlas(): void {
    this.flagAtlas.sync(this.capitals.keys(), (id) => this.flags.pixelsOf(id));
    this.flagAtlasVersion = this.flags.version;
  }

  /** Nation flags (PLAN 1.37b): custom pixel flags, else the scenario's, else one made from id and colour. */
  readonly flags = new FlagStore(
    (id) => this.ownColor.get(id),
    (id) => this.founded.has(id),
    (id) => this.nationTags[id - 1],
  );
  private readonly capitals = new Map<number, [number, number]>();
  /** Where flags were drawn last frame, CSS px (tests). */
  flagRects: { id: number; x: number; y: number; w: number; h: number; alpha: number }[] = [];
  /** The capital flags as a layer: shown, or fading in (PLAN 2.7d). */
  private readonly flagsIn = new TimedSwitch(FADE_MS);

  /**
   * Where each flag stands relative to its usual place, to keep clear of the T0 counters (PLAN
   * 1.45c): per nation and map copy, a rise in px and an opacity, each easing to its new value
   * over FLAG_MOVE_MS. Opacity 0: no free place within FLAG_MAX_RISE, the flag is left out.
   */
  private readonly flagPlace = new Map<string, { rise: [number, number]; alpha: [number, number]; start: number }>();
  private flagMoveStart = -Infinity;

  /**
   * Flags above living nations' capitals once zoomed in (FLAG_MIN_SCALE). They are
   * drawn above the unit layers so that capitals stay readable (PLAN 2.1), and a flag that would
   * cover a T0 counter stands above that counter instead: a counter's number is never hidden.
   */
  private drawFlags(cam: Camera, now: number): void {
    this.flagRects = [];
    // The flags as a layer are a state (PLAN 2.7d): in at FLAG_MIN_SCALE, out below it by the
    // hysteresis, a fade in time. They used to appear in one frame.
    // A pinch's frames keep the layer as it is (ADR-1249), and each flag where it stands, shown or left out.
    const pinching = this.controller.pinching;
    const zoomWants = this.capitals.size > 0 && zoomOf(cam.scale) >= (this.flagsIn.on ? FLAG_MIN_SCALE / ZOOM_HYSTERESIS : FLAG_MIN_SCALE);
    const want = pinching && this.flagsIn.on !== null ? this.capitals.size > 0 && this.flagsIn.on : zoomWants;
    const layer = this.flagsIn.value(want, now);
    if (layer <= 0.01) {
      this.flagPlace.clear();
      return;
    }
    const ctx = this.overlay.getContext('2d')!;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    // Counters at least half visible are in the way: one fading in is, one fading out is not. And
    // the T1 markers so (PLAN 7.4f39, the critic's N5: at the start 46 of 74 flags over Europe at
    // T1 stood on a garrison's marker, over its number). And a commander's plate (R553b).
    const boxes: Box[] = [...this.counters.boxes.filter((b) => b.alpha >= 0.5), ...this.markerRects.filter((b) => b.alpha >= 0.5), ...this.commanderPlates];
    /** The counter boxes that a flag at (x, y), with its 1 px frame, would touch. */
    const under = (x: number, y: number): typeof boxes => boxes.filter((b) => x - 1 < b.x + b.w && b.x < x + FLAG_PX_W + 1 && y - 1 < b.y + b.h && b.y < y + FLAG_PX_H + 1);
    const seen = new Set<string>();
    let latest = -Infinity;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const [id, [cx, cy]] of this.capitals) {
      if (!this.ownColor.has(id)) continue;
      for (const off of itemOffsets(cam, this.geo, w)) {
        const [px, py] = worldToScreen(cam, cx + off, cy, w, h);
        const x = Math.round(px - FLAG_PX_W / 2);
        const y0 = Math.round(py - FLAG_PX_H - 8);
        if (x < -FLAG_PX_W || y0 < -FLAG_PX_H || x > w || y0 > h) continue;
        // Up, above the highest counter in the way, and again if another stands there; a flag
        // that would have to go further than FLAG_MAX_RISE from its capital is left out.
        let rise: number | null = 0;
        while (rise !== null) {
          const hit = under(x, y0 - rise);
          if (hit.length === 0) break;
          const up: number = y0 - (Math.floor(Math.min(...hit.map((b) => b.y))) - FLAG_PX_H - FLAG_CLEAR_PX);
          rise = up <= FLAG_MAX_RISE ? up : null;
        }
        // By the copy's place relative to the camera, not by its wrap offset (PLAN 7.4f44): the
        // camera folds its x at the seam, and the offset of the copy in view changes with it; the
        // flag's rise then began again from nothing.
        const key = `${id}:${Math.round((cx + off - cam.cx) / this.geo.w)}`;
        seen.add(key);
        let st = this.flagPlace.get(key);
        const ease = (s: { start: number }, v: [number, number]): number => v[0] + (v[1] - v[0]) * smooth(progress(now, s.start, FLAG_MOVE_MS));
        if (!st) st = { rise: [rise ?? 0, rise ?? 0], alpha: [rise === null ? 0 : 1, rise === null ? 0 : 1], start: -Infinity };
        else if (!pinching && (st.alpha[1] !== (rise === null ? 0 : 1) || (rise !== null && st.rise[1] !== rise))) {
          const a = ease(st, st.alpha);
          // A flag left out stays where it was while it fades; one coming back appears in its new place.
          const r = rise === null ? ease(st, st.rise) : a < 0.01 ? rise : ease(st, st.rise);
          st = { rise: [r, rise ?? r], alpha: [a, rise === null ? 0 : 1], start: now };
        }
        this.flagPlace.set(key, st);
        if (st.start <= now && st.start > latest) latest = st.start;
        const alpha = ease(st, st.alpha);
        if (alpha < 0.01) continue;
        const y = Math.round(y0 - ease(st, st.rise));
        ctx.globalAlpha = alpha * layer;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(x - 1, y - 1, FLAG_PX_W + 2, FLAG_PX_H + 2);
        ctx.drawImage(this.flags.canvasOf(id), x, y, FLAG_PX_W, FLAG_PX_H);
        this.flagRects.push({ id, x, y, w: FLAG_PX_W, h: FLAG_PX_H, alpha: alpha * layer });
      }
    }
    ctx.restore();
    for (const key of this.flagPlace.keys()) if (!seen.has(key)) this.flagPlace.delete(key);
    this.flagMoveStart = latest;
  }
  /**
   * The marks of the selected formations (PLAN 1.33a): far out a frame around the T1 marker that
   * stands for one, or a ring where none is drawn (T0); at the close ones,
   * where a formation is drawn as its elements, a frame around them (the box its tag is placed
   * by), so that the mark grows with the zoom. Each has a pointer above it. The two cross-fade
   * with the elements' share.
   */
  /**
   * The mark of the wing selected in the Actions tab (ADR-767): a ring with crosshair ticks, in
   * the selection's gold over a dark edge, turning slowly, and the selection's pointer above it.
   */
  private drawWingMark(cam: Camera, now: number): void {
    const at = this.markedWing?.();
    if (!at) return;
    const ctx = this.overlay.getContext('2d')!;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const r = WING_MARK_PX;
    const turn = (now / 4000) * Math.PI * 2;
    ctx.save();
    // Its planes as drawn this frame (R81g: a patrol's are drawn circling at a radius of the view's, so at 250 m/px the
    // wing's own place, the circle's middle, stood hundreds of px from them); else its place.
    const id = this.markedWingId?.() ?? null;
    const flying = id === null ? [] : this.sortieMarks.filter((m) => m.wing === id).map((m): [number, number] => [m.x, m.y]);
    const places = flying.length > 0 ? flying : wrapOffsets(cam, this.geo, w, SEAM_MARGIN).map((off) => worldToScreen(cam, at[0] + off, at[1], w, h));
    for (const [px, py] of places) {
      if (px < -40 || py < -40 || px > w + 40 || py > h + 40) continue;
      const path = (): void => {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        for (let k = 0; k < 4; k++) {
          const a = turn + (k * Math.PI) / 2;
          ctx.moveTo(px + Math.cos(a) * (r - 4), py + Math.sin(a) * (r - 4));
          ctx.lineTo(px + Math.cos(a) * (r + 6), py + Math.sin(a) * (r + 6));
        }
      };
      ctx.shadowBlur = 0;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      path();
      ctx.stroke();
      ctx.shadowColor = 'rgba(255,226,138,0.9)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = SELECTION_GOLD;
      path();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = SELECTION_GOLD;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      const top = py - r - 6;
      ctx.beginPath();
      ctx.moveTo(px, top - 3);
      ctx.lineTo(px - 7, top - 13);
      ctx.lineTo(px + 7, top - 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.selectionMarks.push({ kind: 'wing', x0: px - r, y0: py - r, x1: px + r, y1: py + r });
    }
    ctx.restore();
    // It turns: another frame while it is shown.
    this.requestDraw();
  }

  private drawSelection(cam: Camera): void {
    this.selectionMarks = [];
    if (this.selectedFormations.size === 0) return;
    const ctx = this.overlay.getContext('2d')!;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const close = this.selectionBoxes.length > 0 ? this.shares.elements : 0;
    const pointer = (x: number, top: number): void => {
      ctx.beginPath();
      ctx.moveTo(x, top - 3);
      ctx.lineTo(x - 7, top - 13);
      ctx.lineTo(x + 7, top - 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    const stroke = (path: () => void): void => {
      // A dark edge under a gold line with a glow: seen on land, on the sea and on the units.
      ctx.shadowBlur = 0;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      path();
      ctx.stroke();
      ctx.shadowColor = 'rgba(255,226,138,0.9)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = SELECTION_GOLD;
      path();
      ctx.stroke();
    };
    ctx.save();
    ctx.fillStyle = SELECTION_GOLD;
    if (close < 1) {
      // A T1 marker that stands for a selected formation (or a stack that holds one): the frame
      // goes around its box. A selected formation with no marker drawn has the ring.
      const framed = new Set<number>();
      for (const m of this.markerRects) {
        if (m.alpha <= 0.01 || !m.members.some((id) => this.selectedFormations.has(id))) continue;
        for (const id of m.members) framed.add(id);
        const pad = 6;
        const [x0, y0, x1, y1] = [m.x - pad, m.y - pad, m.x + m.w + pad, m.y + m.h + pad];
        ctx.globalAlpha = (1 - close) * Math.min(1, m.alpha);
        stroke(() => {
          ctx.beginPath();
          ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 4);
        });
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 0;
        // Over his plate, where a commander's stands on it.
        const plate = this.commanderPlates.find((p) => !p.pin && p.men.some((c) => m.members.includes(c.formation)));
        pointer((x0 + x1) / 2, plate ? Math.min(y0, plate.y) : y0);
        this.selectionMarks.push({ kind: 'marker', x0, y0, x1, y1 });
      }
      ctx.globalAlpha = 1 - close;
      for (let i = 0; i < this.formIds.length; i++) {
        if (!this.selectedFormations.has(this.formIds[i]!) || framed.has(this.formIds[i]!)) continue;
        const [fx, fy] = this.drawnAt(i);
        for (const off of wrapOffsets(cam, this.geo, w, SEAM_MARGIN)) {
          const [px, py] = worldToScreen(cam, fx + off, fy, w, h);
          if (px < -30 || py < -30 || px > w + 30 || py > h + 30) continue;
          stroke(() => {
            ctx.beginPath();
            ctx.arc(px, py, SELECTION_RING_PX, 0, Math.PI * 2);
          });
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur = 0;
          pointer(px, py - SELECTION_RING_PX);
          this.selectionMarks.push({ kind: 'ring', x0: px - SELECTION_RING_PX, y0: py - SELECTION_RING_PX, x1: px + SELECTION_RING_PX, y1: py + SELECTION_RING_PX });
        }
      }
    }
    if (close > 0) {
      ctx.globalAlpha = close;
      for (const b of this.selectionBoxes) {
        const pad = 6;
        const [x0, y0, x1, y1] = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
        if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue;
        const r = Math.min(8, (x1 - x0) / 4, (y1 - y0) / 4);
        stroke(() => {
          ctx.beginPath();
          ctx.roundRect(x0, y0, x1 - x0, y1 - y0, r);
        });
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 0;
        pointer((x0 + x1) / 2, y0);
        this.selectionMarks.push({ kind: 'frame', x0, y0, x1, y1 });
      }
    }
    ctx.restore();
  }

  /** The cell under a CSS-px point (x wrapped on a map that loops), or null off the map. */
  cellAt(sx: number, sy: number): [number, number] | null {
    return cellOfPoint(this.geo, ...screenToWorld(this.controller.cam, sx, sy, this.canvas.clientWidth, this.canvas.clientHeight));
  }

  /**
   * Tells `onHover` what is under the kept mouse point (PLAN 7.4f7, 7.81a): the owner and holder of
   * the cell, a city whose dot is there (PLAN 7.4f13) and the province; null with no mouse or
   * nothing there. Told only when that changes, or when a new snapshot came (the province's unrest
   * is read from it).
   */
  private readHover(): void {
    if (!this.onHover) return;
    const m = this.mouseAt;
    let hover: MapHover | null = null;
    if (m) {
      const r = this.canvas.getBoundingClientRect();
      const [sx, sy] = [m.x - r.left, m.y - r.top];
      const cell = this.cellAt(sx, sy);
      const k = cell ? cell[1] * this.geo.w + cell[0] : -1;
      // On a time-lapse's map, the month's owner (R149, R76-N2): the tooltip named the owner of now.
      const owner = k >= 0 ? ((this.lapse ?? this.ownerGrid)[k] ?? 0) : 0;
      const holder = k >= 0 ? ((this.lapse ?? this.controlGrid)[k] ?? 0) : 0;
      const besieged = this.siegeAt(sx, sy);
      const c = (besieged !== 0 ? this.cityLabels.fort(besieged) : null) ?? this.cityLabels.dotAt(sx, sy);
      const city = c ? { name: c.name, capital: c.capital, size: c.size, ...(c.fort ? { fort: this.fortHover(c.fort) } : {}) } : null;
      const province = cell ? this.provinceAt(cell[0], cell[1]) : 0;
      // Over the sea only with formations selected: what an order there would do (ROADMAP R36b, `seaHint` 3).
      if (owner !== 0 || holder !== 0 || city || (k >= 0 && this.selectedFormations.size > 0)) hover = { owner, holder, city, province, cell: k, x: m.x, y: m.y };
    }
    const key = hover ? `${hover.owner}|${hover.holder}|${hover.city ? `${hover.city.name}|${hover.city.capital}` : ''}|${hover.province}|${hover.x}|${hover.y}|${this.snapArrival}` : '';
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    this.onHover(hover);
  }

  /** The fortress whose siege has its mark at the canvas's point (`sx`, `sy`), a finger's width about it on a touch screen (ROADMAP R528); 0 for none. */
  siegeAt(sx: number, sy: number): number {
    const slack = this.touchScreen ? 6 : 0;
    return this.siegeMarks.find((q) => Math.hypot(q.x - sx, q.y - sy) <= q.r + slack)?.fort ?? 0;
  }

  /** A fortress as the tooltip tells of it (ROADMAP R528). */
  private fortHover({ id, men, holds, sea }: FortMark): FortHover {
    const r = this.siegeRows().find((q) => q[0] === id);
    return { men, holds, ...(sea ? { sea } : {}), ...(r ? { siege: { by: r[4]!, days: r[6]!, left: r[7]!, men: r[8]!, inside: r[9]! } } : {}) };
  }

  /** Admin-1 province of a cell (0 = none or not yet known). */
  provinceAt(x: number, y: number): number {
    return this.provinceGrid?.[y * this.geo.w + x] ?? 0;
  }

  nationAt(sx: number, sy: number): number {
    const cell = this.cellAt(sx, sy);
    return cell ? ((this.lapse ?? this.controlGrid)[cell[1] * this.geo.w + cell[0]] ?? 0) : 0;
  }

  /**
   * Tint of an element sprite or a figure: the nation's sprite colour (`nationColor`), as its
   * stand-in sprite has it. The dark outline of the atlas, not a lift toward white (PLAN 2.14a,
   * PLAN 3.11e), is what sets a sprite off against the ground. A ship's is lighter where its hue
   * is the sea's (`shipTint`, PLAN 7.41b).
   */
  private readonly tints = new SpriteTints();
  private spriteRgba(id: number, frame: number, x: number, y: number): [number, number, number, number] {
    const own = this.ownColor.get(id) ?? 0x888888;
    const col = this.tints.of(own, isShipFrame(frame), () => this.lightGroundAt(x, y));
    return [(col >> 16) & 255, (col >> 8) & 255, col & 255, 255];
  }

  /** Whether the ground drawn at (`x`, `y`) is a light ground for a grey's tint (ADR-676; blended as drawn, ADR-888). */
  private lightGroundAt(x: number, y: number): boolean {
    const t = this.terrainCells;
    if (!t) return false;
    const { w, h } = this.geo;
    return lightGroundBlend(...groundWarp(x, y, this.geo.wrapX ? w : 0), (cx, cy) => t[Math.min(h - 1, Math.max(0, cy)) * w + (((cx % w) + w) % w)]!, this.terrainLumas);
  }

  /** x on the side of prevX: across the seam of a looping map an interpolation must not sweep the whole map. */
  private unwrapped(x: number, prevX: number): number {
    return this.geo.wrapX && Math.abs(x - prevX) > this.geo.w / 2 ? x + (x < prevX ? this.geo.w : -this.geo.w) : x;
  }

  /**
   * The colour of a nation's sprites: its own colour in every map mode, as its T1 markers and T0
   * counters have it (the map's palette carries the mode's colours: PLAN 2.7i), a dark one made
   * lighter (`spriteTint`).
   */
  private nationColor(id: number): number {
    return spriteTint(this.ownColor.get(id) ?? 0x888888);
  }

  /** Matches the backing store to the CSS size; returns true when it changed. */
  private resize(): boolean {
    const dpr = this.glDpr;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width === w && this.canvas.height === h) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    return true;
  }

  private frame(now: number): void {
    // Nothing to draw with until the map's program has compiled, in a browser new to it (R510): the page goes on.
    if (this.map.ready) this.frameAt(now, this.touchScreen);
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /**
   * One turn of the view's loop at `now`: the camera moves, and the view is drawn when something
   * can have changed. Returns whether it drew. (`frame` is this on the browser's clock; a test
   * gives the times.) `phonePace` (a touch screen's loop, ADR-1243): a draw for the game's own motion (a snapshot, the
   * units on their way, an animation) waits until PHONE_FRAME_MS after the last draw, and the next frame owes it; the
   * camera's motion and a resize draw at once.
   */
  frameAt(now: number, phonePace = false): boolean {
    const dt = this.lastFrame < 0 ? 0 : Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.controller.update(dt);
    // A pinch's frames keep their costly work for when the fingers lift (ADR-1244): the names' sizes are held, the
    // counters' fold settles over the frames, and the view's box goes to the worker less often. The counters' splits
    // and merges and the markers' stacks wait for the lift too (ADR-1245), and so do the handovers between the counters,
    // the markers and the sprites (ADR-1246).
    const pinching = this.controller.pinching;
    if (pinching) this.heldNameSizes ??= new Map();
    else if (this.heldNameSizes) {
      this.heldNameSizes = undefined;
      this.dirty = true;
    }
    this.counters.settleSteps = this.quietCounters.settleSteps = !pinching;
    this.counters.holdLevel = this.quietCounters.holdLevel = pinching;
    // And the city dots and names, the capitals' flags and the formations' tags (ADR-1249).
    this.cityLabels.hold = pinching;
    if (!pinching) this.pinchTags = undefined;
    this.onFrame?.(now);
    this.maybeSubscribe(now);
    // Redraw only when something can have changed: a new snapshot, camera motion, a resize,
    // or units still interpolating toward the latest tick. An idle map costs nothing.
    const c = this.controller.cam;
    const camMoved = c.cx !== this.lastCam.cx || c.cy !== this.lastCam.cy || c.scale !== this.lastCam.scale;
    const animating = this.halvingMoves(now) || this.pancakeMoves() || this.flashes.animating(now) || this.unitsAnimating(now) || this.wrecks.animating(now) || this.hulls.animating(now) || (this.unitLook === 'balls' && this.deadBalls.animating(now));
    const interpolating = (this.tickMs > 0 && now - this.snapArrival < this.tickMs * 1.5) || animating || this.unitsAnimated;
    const resized = this.resize();
    if (!(resized || this.dirty || camMoved || interpolating || this.drawOwed)) {
      this.perf?.idle();
      this.perfSweep?.idle();
      this.namesAhead();
      return false;
    }
    if (phonePace && !resized && !camMoved && now >= this.lastDrawAt && now - this.lastDrawAt < PHONE_FRAME_MS) {
      this.drawOwed = true;
      this.namesAhead();
      return false;
    }
    this.drawOwed = false;
    this.lastDrawAt = now;
    this.draw(now);
    if (this.perf?.frame(now, `T${tierOf(this.metresPerPx)} ${Math.round(this.metresPerPx)} m/px${this.controller.touching ? ' touch' : ''}`) && this.perfBox && !this.perfSweep) this.perfBox.textContent = this.perf.shown;
    if (this.perfSweep?.frame(now, camMoved) && this.perfBox) this.perfBox.textContent = this.perfSweep.text;
    if (this.perf) this.notePerf(pinching);
    this.dirty = false;
    this.lastCam = { ...c };
    // A tag hovered under a mouse that has not moved (R81i): a zoom, a pan or a snapshot changes what is under it. Read
    // when those change, not because the hover did (a tag grown whole and laid elsewhere would be read off again).
    const h = this.tagHoverRead;
    if (this.tagMouse && (h.snap !== this.snapArrival || h.cx !== c.cx || h.cy !== c.cy || h.scale !== c.scale)) {
      this.tagHoverBox = null;
      if (this.readTagHover()) this.dirty = true;
    }
    if (this.mouseAt) this.readHover();
    // A frame that leaves a unit animation unfinished is followed by another, however late that
    // one comes, so that the end of an animation is what stays on screen. The question is asked
    // after the draw, at the draw's own time (PLAN 2.7m): asked before it, the answer is "no"
    // for a change that this draw starts, and "no" again once the clock is past the change's
    // end. A camera step and then a gap of more than the 300 ms of a split left the counters on
    // their parents' centroids, with nothing to draw them on.
    this.unitsAnimated = this.unitsAnimating(now) || this.wrecks.animating(now) || this.hulls.animating(now) || (this.unitLook === 'balls' && this.deadBalls.animating(now));
    return true;
  }

  /** Renders one frame (also used by tests for deterministic screenshots). */
  draw(now = performance.now()): void {
    this.resize();
    const dpr = this.overlayDpr;
    const cam = this.controller.cam;
    // T0 has counters (PLAN 2.2), T1 markers (PLAN 2.1), below them the sprites (PLAN 2.3, 2.6).
    this.tierShares(now);
    // A flag painted since the last frame is in the atlas in this one (PLAN 7.174b).
    if (this.flags.version !== this.flagAtlasVersion) this.syncFlagAtlas();
    this.flagTexture = this.unitLook === 'balls' ? this.flagAtlas.upload(this.gl) : null;
    const perf = this.perf;
    if (this.perfSkips('map')) {
      // The sweep's step without the map (ADR-1253): the canvas keeps the frame it last showed.
    } else if (perf) perf.time('gl', () => this.drawWebGl(now));
    else this.drawWebGl(now);
    if (perf) perf.time('names', () => this.drawLabels(cam, dpr, now));
    else this.drawLabels(cam, dpr, now);
    // Unit markers below capital flags, so capitals stay readable (PLAN 2.1); the flags keep
    // clear of the T0 counters (PLAN 1.45c), and the city names of the flags and of the unit
    // layer that is shown, counters or markers (PLAN 2.7r, 2.7u).
    // A nuclear burst's ground (its mark, shockwave and the cloud's foot) under the units, so a struck stack's counter
    // reads through it (R82i).
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    this.nukeFx.draw(this.overlay.getContext('2d')!, cam, this.geo, vw, vh, now, 'ground');
    // A time-lapse (ROADMAP R143b) is the borders alone: none of the units of now, their orders or the capitals' flags.
    if (!this.lapse && !this.perfSkips('units')) {
      const units = (): void => {
        this.drawUnitMarkers(cam, now);
        this.drawCloseOrders(cam, now);
        this.drawFormationTags(cam);
        this.drawCommanders(cam, now);
        this.drawFx(cam, now);
        this.drawFlags(cam, now);
        this.drawPancakeFx(cam, now);
        this.drawHalvingFx(now);
      };
      if (perf) perf.time('units', units);
      else units();
    }
    // The sweep's step without the city canvas (ADR-1253): it keeps what it last showed, not drawn again.
    if (this.perfSkips('cities')) this.nationLabels = [];
    else if (perf) perf.time('cities', () => this.drawCityLayer(cam, dpr, now, !this.lapse));
    else this.drawCityLayer(cam, dpr, now, !this.lapse);
    if (!this.lapse) {
      this.drawSelection(cam);
      if (!this.perfSkips('units')) this.drawCommanderPlates();
      this.drawWingMark(cam, now);
      this.drawBox();
    }
    // A nuclear burst's flash and the cloud's cap (PLAN 6.6b): over all of the overlay, the formations' tags too, at
    // every tier (ADR-389).
    this.nukeFx.draw(this.overlay.getContext('2d')!, cam, this.geo, vw, vh, now, 'air');
    this.frames++;
  }

  /**
   * The frame's WebGL passes, at the tiers' shares of the last `draw`: the map, the ground's
   * things and the sprites. The rest of a frame is the overlay's Canvas2D. Bench G times these
   * alone, back to back (PLAN 7.1l4, ADR-407).
   */
  drawWebGl(now: number): void {
    if (this.contextLost) return;
    const dpr = this.glDpr;
    const cam = this.controller.cam;
    // The ground of T2 and T3 comes and goes with the zoom, a blend through the end of T1 (PLAN
    // 7.34a, ADR-532; until then with the sprites' share of the handover, PLAN 2.8a and 2.11l).
    this.groundShare = groundShareAt(this.metresPerPx);
    // The legend says how occupied land is drawn (PLAN 7.4f3): hatched, or with the ground a tint.
    const close = this.groundShare >= 0.5;
    if (close !== this.groundShown) {
      this.groundShown = close;
      this.onGroundShown?.(close);
    }
    this.map.draw(cam, dpr, this.groundShare);
    // The units not drawn under a time-lapse.
    if (this.lapse) return;
    this.drawGroundThings(cam, dpr);
    this.drawSprites(cam, now);
  }

  /** Wipes the overlay for the frame, and lays out the curved nation names (PLAN 1.29) for `drawCityLayer` to draw. */
  private drawLabels(cam: Camera, dpr: number, now: number): void {
    const o = this.overlay;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (o.width !== Math.round(w * dpr) || o.height !== Math.round(h * dpr)) {
      o.width = Math.round(w * dpr);
      o.height = Math.round(h * dpr);
    }
    const ctx = o.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!this.labelData || this.mapMode === 'terrain' || this.mapMode === 'revolts' || this.perfSkips('names')) {
      // A map mode without names: they go with the mode, at once, and come back the same way.
      this.nationLabels = [];
      this.nameStates.clear();
      return;
    }
    // A width at the reference size, kept, and scaled: in a zoom every frame has its own sizes,
    // and measuring each name and glyph at each was most of a frame of 50 ms (PLAN 7.1l5).
    const measure: Measure = (text, px) => {
      let w = this.labelWidths.get(text);
      if (w === undefined) {
        if (this.labelWidths.size >= LABEL_WIDTHS_MAX) this.labelWidths.clear();
        ctx.font = `${NAME_WEIGHT} ${LABEL_MEASURE_PX}px ${LABEL_FONT}`;
        w = ctx.measureText(text).width;
        this.labelWidths.set(text, w);
      }
      return (w * px) / LABEL_MEASURE_PX;
    };
    // Each name is a state (PLAN 2.7e): the layout is told what is on and what still fades out.
    const { data, names } = this.labelData;
    const lang = document.documentElement.lang || 'en';
    const caps = (text: string): string => text.toLocaleUpperCase(lang);
    // A pinch's frames carry the names laid out at its first frame to the camera (ADR-1248): no name comes in or
    // goes out under the fingers, and none is laid out. The frame after the lift lays them out for its zoom.
    const held = this.controller.pinching ? this.pinchNames : undefined;
    if (held) {
      const from = held.cam;
      let dx = from.cx - cam.cx;
      if (this.geo.wrapX) dx -= this.geo.w * Math.round(dx / this.geo.w);
      const k = cam.scale / from.scale;
      const map = (x: number, y: number): [number, number] => [((x - w / 2) / from.scale + dx) * cam.scale + w / 2, ((y - h / 2) / from.scale + from.cy - cam.cy) * cam.scale + h / 2];
      this.nationLabels = movedNationLabels(held.labels, map, k);
      return;
    }
    const labels = fadeNationLabels(this.nameStates, now, (state) => layoutNationLabels(data, names, cam, this.geo, w, h, measure, state, caps));
    // Laid out here; drawn with the city layer, under its dots and names (`drawCityLayer`).
    this.nationLabels = labels;
    this.pinchNames = this.controller.pinching ? { labels, cam: { ...cam } } : undefined;
  }

  /**
   * The canvas under the overlay: the nation names, and over them the city dots and names (PLAN
   * 2.7t). The nation names were drawn on the overlay, above the city names: a capital's name
   * stood under the letters of its own nation's. A small name over a large one reads; the other
   * way round it does not. The units and the flags, on the overlay, are above both as before.
   */
  private drawCityLayer(cam: Camera, dpr: number, now: number, arrows = true): void {
    // A pinch's names keep their places (ADR-1249): nothing to keep clear of, nor to gather.
    this.cityLabels.draw(cam, dpr, now, this.cityLabels.hold ? [] : this.nameObstacles(cam), (ctx) => {
      // The roads (ROADMAP R440c), with the ground and under everything else of the overlay.
      this.roadsDrawn = this.roads && this.map.groundOn ? drawRoads(ctx, this.roadNet.roads, cam, this.canvas.clientWidth, this.canvas.clientHeight, this.groundShare, itemOffsets(cam, this.geo, this.canvas.clientWidth)) : 0;
      // The flashes of land that changed hands (ROADMAP R90b), then the marches' arrows (R89c): under the nations'
      // names and the cities'.
      // The glow of ground being taken (ROADMAP R105), under the flashes.
      this.takingDrawn = arrows && this.takingShown ? drawTaking(ctx, this.taking, this.geo.w, cam, this.canvas.clientWidth, this.canvas.clientHeight, itemOffsets(cam, this.geo, this.canvas.clientWidth), (c) => this.ownColor.get(takerOf(this.controlGrid, this.geo.w, c, (x, y) => this.warPairs.has(x < y ? x * 65536 + y : y * 65536 + x))) ?? null) : 0;
      if (arrows) this.flashes.draw(ctx, cam, this.geo, this.canvas.clientWidth, this.canvas.clientHeight, now, itemOffsets(cam, this.geo, this.canvas.clientWidth));
      if (arrows) this.drawArrows(ctx, cam, now);
      else this.moveArrows = [];
      // Not on a time-lapse's map (ROADMAP R143b): the names are laid out on the borders of now.
      if (!this.lapse) drawNationLabels(ctx, this.nationLabels, LABEL_FONT, (id) => this.nameInks.get(id) ?? this.ownColor.get(id), this.glyphSprites, this.heldNameSizes, this.nameCovers ? this.nationCovers() : []);
    });
  }

  /** The nation names' widths and their glyphs', at LABEL_MEASURE_PX (`drawLabels`). */
  private readonly labelWidths = new Map<string, number>();

  /** Each nation name in view: on or off, and the fade of a change (PLAN 2.7e). */
  private readonly nameStates = new SwitchBank<number>();
  /** The names laid out at a pinch's first frame and its camera, carried through its frames (ADR-1248). */
  private pinchNames: { labels: PlacedNationLabel[]; cam: Camera } | undefined;

  /** Stops the frame loop and the camera's listeners. The GL objects stay: a view that is stopped can still be drawn (tests stop it and draw one moment). */
  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.controller.dispose();
  }
}

/**
 * A sea battle going on, as the page has it (PLAN 4.10b): its place, the cells to its furthest
 * fleet, its two sides' leaders; the middle of the box of its fleets and the box's cells across
 * (PLAN 4.12a).
 */
/** A carrier's strike out of a sea battle (PLAN 7.154a): its fleet's place, its target's, the carrier's nation and the target's, ashore or at a fleet. */
export interface CarrierRaidView {
  kx: number;
  ky: number;
  tx: number;
  ty: number;
  by: number;
  on: number;
  ashore: boolean;
  fleet: number;
  /** The middle of the fleet and the target and the cells between them: the row's frame. */
  both: { x: number; y: number; w: number; h: number };
}

export interface SeaBattleView {
  x: number;
  y: number;
  r: number;
  a: number;
  b: number;
  cx: number;
  cy: number;
  span: readonly [number, number];
  /**
   * The middle of its nearest two fleets at war with each other within reach of a ship's weapon
   * of either, on the water, and the cells between them east-west and north-south (PLAN 7.10b,
   * 7.19b); null where no two are (a carrier's wings alone reach: `strike`).
   */
  pair: { x: number; y: number; w: number; h: number } | null;
  /**
   * Where no pair is: the fleet its carriers' wings strike, and the striker's nation (PLAN 7.35a,
   * `strikeTarget`); the ticker lists a carrier strike's row for it. Null for none. `both`: the
   * middle of the carrier's fleet and that fleet and the cells between them, the row's frame
   * (PLAN 7.84a).
   */
  strike: { x: number; y: number; by: number; both: { x: number; y: number; w: number; h: number } } | null;
  /**
   * Its nearest two fleets at war with each other whatever their distance (PLAN 7.41a): their
   * middle and the cells between them, as `pair`; null for none. Where neither `pair` nor
   * `strike` is (no weapon reaches yet: the fleets closing), the ticker lists its row by them.
   */
  closing: { x: number; y: number; w: number; h: number } | null;
}

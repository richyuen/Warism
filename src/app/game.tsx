import { effect, signal } from '@preact/signals';
import { render } from 'preact';
import type { Inspection, ScenarioId } from '../shared/protocol';
import type { MapHover } from '../ui/mapHover';
import { geometryOf, mapSizes, SCENARIO_INFO } from '../shared/scenarios';
import { App } from './App';
import { Autosave } from './autosave';
import { Hud } from './hud';
import { MapView } from './MapView';
import { DIRECTOR_AIM_SHARE, DIRECTOR_INSET_PX } from './director';
import { corridorsAt } from '../render/fx/corridors';
import { PlayerControl } from './player';
import type { GameOptions } from '../shared/gameOptions';
import { continueUrl, loadFailedUrl, optionsFromUrl, playedOf, restartUrl, sizeOf, startFailedUrl, withLooping, yearStartOptions } from './gameUrl';
import { startFromYear, yearStart } from './replayStart';
import { importScenarioFile, readStagedScenario } from './scenarioFiles';
import { saveScreenshot, Settings } from './settings';
import { screenshotLabel } from './screenshotLabel';
import { SimClient } from './simClient';
import { markPress, Sound } from './sound';
import { newStrikes, nextAlerts } from '../shared/nukeAlert';
import { speedPitch, type Heard } from '../shared/sound';
import { installTestApi } from './testApi';
import { ofItsTime, setWithout } from '../shared/arms';
import { callShort } from '../ui/i18n';
import { MAP_MODES } from '../shared/mapModes';
import { CENTRE_PANELS, parseViewAfterLoss, VIEW_AFTER_LOSS, type ViewAfterLoss } from './viewAfterLoss';

/**
 * Boots a game of `scenarioId` (the sim worker, the map view on `canvas`, the HUD in `uiRoot`).
 * URL options: ?seed=N (world seed), the new-game options of `gameUrl.ts`, ?paused=1 (start
 * paused), ?continue=1 (resume the autosave), ?load=scenario (start from the staged scenario
 * file), ?view=0 (no map view; tests that only drive the sim worker use it).
 */
/** The keys of the map modes, in the order of the button (PLAN 7.4f1). */
/** Each top-centre panel's flag on the HUD. */
const CENTRE_SIGNALS = { charts: 'showCharts', history: 'showHistory', relations: 'showRelations', settings: 'showSettings', editor: 'showEditor' } as const;
/** What a press sounds on (ROADMAP R292b): the controls of the panels and bars, not the map. */
const PRESSED = 'button, select, summary, [role="tab"], [role="button"], input[type="checkbox"], input[type="radio"]';
/** A player's order of a formation or a wing (R292b): its sound as it is sent. */
const ORDER_KINDS: ReadonlySet<string> = new Set(['moveFormation', 'wingMission', 'paradrop', 'wingRebase']);
const MODE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];

export async function startGame(canvas: HTMLCanvasElement, uiRoot: HTMLElement | null, params: URLSearchParams, scenarioId: ScenarioId): Promise<void> {
  // ?load=scenario: the scenario file chosen on the title screen waits in IndexedDB (PLAN 1.43b).
  // Without it there is no game to start, and the title screen says so.
  const wantsFile = params.get('load') === 'scenario';
  const staged = wantsFile ? await readStagedScenario().catch(() => undefined) : undefined;
  if (wantsFile && staged?.scenario !== scenarioId) {
    location.replace(loadFailedUrl());
    return;
  }
  // The seed the settings panel shows: the URL's, or a loaded world's own.
  const scenario = SCENARIO_INFO[scenarioId];
  // What its time has not got, the page shows nothing of (R522).
  setWithout(scenario.without);
  // What its states are called (R558).
  callShort(scenario.shortNames);
  // A scenario with a seed of its own (the historical track, ROADMAP R62a) takes it, and no option, whatever the URL.
  const seed = signal((scenario.fixedSeed ?? Number(params.get('seed') ?? 1938)) >>> 0);
  const sim = new SimClient();
  // New-game options (PLAN 1.39b1); a non-looping map also renders without wrap copies.
  // Its second seed alone (R62d): the URL's, or one rolled here for a game opened without one, kept by the autosave.
  const fixedAfter = (): GameOptions => ({ after: optionsFromUrl(params).after ?? ((Math.random() * 0xffffffff) >>> 0 || 1) });
  const options = scenario.fixedSeed !== undefined ? fixedAfter() : optionsFromUrl(params);
  // A later year played free (R83b, R84l) takes the URL's options too: not for the world built (it is the replay's,
  // replaced by the year's start), but for the start as it leaves the replay, and for the map's looping.
  const yearOptions = scenario.fixedSeed !== undefined ? yearStartOptions(params, options.after) : {};
  // At the size the options ask, one of its map's (PLAN 7.1b6); the scenario's own otherwise.
  // A scenario file at another size than its scenario's own starts the game at its size (PLAN 7.1b8).
  if (staged?.size !== undefined) options.size = staged.size;
  if (options.size !== undefined && !mapSizes(scenarioId).includes(options.size)) delete options.size;
  const sized = options.size === undefined ? scenario.geometry : geometryOf(scenarioId, options.size);
  const geometry = options.loopingMap === false || yearOptions.loopingMap === false ? { ...sized, wrapX: false } : sized;
  // Asked for before the view is made (R510): the worker loads the map and builds the world while the page sets itself up.
  // What it sends waits for this function's first `await`, by when everything listens.
  // A game kept, a scenario file or a later year of the replay is loaded in its place, and it alone is shown; so is the
  // replay's own first year where it is played free: the new world as it leaves the track (`startFromYear`).
  const continued = !staged && params.get('continue') === '1';
  const fromYear = !staged && !continued && scenarioId === '1938h' && params.get('year') !== null;
  const loads = staged !== undefined || continued || (fromYear && (Number(params.get('year')) !== 1938 || params.get('mode') === 'free'));
  const building = sim.init({ scenario: scenarioId, seed: seed.value, options }, loads);
  const view = params.get('view') === '0' ? null : new MapView(canvas, geometry, sim, scenario.nationTags, Number(params.get('maxTexture') ?? 0));
  const hud = new Hud(sim, scenario.startDay);
  hud.mapDrawn.value = view === null;
  // A forced paused start is shown so while the world is built (R70c; critic run 64: the bar said "Pause" until then).
  if (params.get('paused') === '1') hud.paused.value = true;
  // And a start to be watched runs, whatever the last game was left as (R278).
  else if (params.get('paused') === '0') hud.paused.value = false;
  if (view) {
    hud.nameOf = (id) => view.formationTitle(id)?.name;
    // What its guns fire is its time's (R524).
    view.fire.powder = scenario.powderSmoke;
  }
  let player: PlayerControl | null = null;
  hud.installKeys(window);
  if (view) {
    hud.onMapMode = (m) => view.setMapMode(m);
    view.onSelect = (id) => {
      // On the time-lapse a month's owner that is dead now has no panel to open: picked, nothing is (R157, critic run 77:
      // the dead nation selected with no panel, and the next Escape spent on it).
      if (id !== 0 && hud.timeLapse.value && !(hud.stats.value?.nations ?? []).some((n) => n.id === id)) {
        view.select(0);
        return;
      }
      hud.panelOpened(id);
      hud.selected.value = id;
    };
    view.onTap = (on) => hud.mapTap(on);
    hud.onSelectNation = (id) => view.select(id);
    // A nation chosen, even the one selected, brings back the panel Relations hid (R184).
    view.onChoose = () => (hud.relationsOver.value = 0);
    view.onGroundShown = (shown) => (hud.groundShown.value = shown);
    // Over land across the sea with land formations selected, the tooltip says the order goes by
    // sea (ROADMAP R17c) and the map marks the landings it is for (ADR-827, R27b, R28b): each distinct
    // one of the selected land formations' (a click sends the same cell to all; one aboard has its own).
    // Asked of the worker once a cell, selection and tick: the answer turns on the sim's state (who
    // is aboard or bound), so a still cursor is asked again as the sim moves on.
    let asked = '';
    let last: MapHover | null = null;
    const ask = (h: MapHover | null): void => {
      last = h;
      const ids = [...view.selectedFormations].sort((a, b) => a - b).filter((f) => !view.formationAfloat(f));
      // Not while God Mode's Set down is armed (ROADMAP R289): its click is no order by sea.
      const at = h && h.cell >= 0 && ids.length > 0 && hud.godTool.peek() !== 'move' ? `${h.cell}|${ids.join(',')}|` : '';
      const key = at === '' ? '' : `${at}${hud.stats.peek()?.tick ?? 0}`;
      if (key === asked) return;
      // A new cell or selection clears the old answer; a new tick keeps it until the next comes.
      if (at === '' || !asked.startsWith(at)) {
        hud.hoverBySea.value = -1;
        hud.hoverLanding.value = null;
        view.landingMarks = [];
      }
      asked = key;
      if (!h || key === '') return;
      const cell = h.cell;
      void sim.overSea(ids, (cell % geometry.w) + 0.5, Math.floor(cell / geometry.w) + 0.5).then((hint) => {
        if (asked !== key) return;
        hud.hoverSeaNeutral.value = hint.how === 2;
        hud.hoverSeaOpen.value = hint.how === 3;
        hud.hoverSeaAshore.value = hint.how === 3 && hint.ashore === true;
        hud.hoverSeaPlain.value = hint.how === 3 && hint.plain === true;
        hud.hoverBySea.value = hint.how !== 0 ? cell : -1;
        const by = hint.how === 1 && hint.marks.length > 0;
        hud.hoverLanding.value = by ? hint : null;
        view.landingMarks = by ? hint.marks : [];
      });
    };
    // The breakthrough corridors under the cursor (ROADMAP R286).
    const corridorsHere = (h: MapHover | null): void => {
      const rows = hud.corridors.peek();
      const here = h && h.cell >= 0 && rows.length > 0 ? corridorsAt(rows, (h.cell % geometry.w) + 0.5, Math.floor(h.cell / geometry.w) + 0.5, geometry.w, view.wrapsX) : [];
      const was = hud.hoverCorridors.peek();
      if (here.length !== was.length || here.some((c, k) => c.nation !== was[k]!.nation || Math.ceil(c.days) !== Math.ceil(was[k]!.days))) hud.hoverCorridors.value = here;
    };
    view.onCorridors = (rows) => {
      hud.corridors.value = rows;
      corridorsHere(last);
    };
    view.onHover = (h) => {
      // No hover, or a mouse's: no tap waits for its second (R34k3).
      if (h === null) hud.tapAgain.value = false;
      hud.hover.value = h;
      corridorsHere(h);
      ask(h);
    };
    effect(() => {
      void hud.stats.value;
      ask(last);
    });
    // To a war's or a formation's fight: the player's act, the director's camera handed back (R146).
    hud.onShowBattle = (x, y, span, fight) => {
      hud.director.stop();
      view.showBattle(x, y, span, fight);
    };
    hud.onDive = (x, y, sea) => {
      hud.director.stop();
      return view.dive(x, y, sea);
    };
    hud.onDiveWithin = (home) => view.diveWithin(home);
    // God Mode's Halve (ROADMAP R429): its art, none for one who asked for less motion.
    hud.onHalve = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : view.startHalving());
    hud.onHandover = () => {
      view.stay();
      return view.ballPx;
    };
    hud.onRise = () => view.rise();
    hud.onShowSeaBattle = (x, y, span) => {
      hud.director.stop();
      view.showSeaBattle(x, y, span);
    };
    // A sea battle's view keeps its fleets clear of the panels at the view's sides (PLAN 4.12a).
    view.sidePanels = () => [...document.querySelectorAll('aside')].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    // The page's links to a place are the player's acts: the director hands the camera back first (R146, critic run 76's
    // R76-N1: a ticker row, a war banner or a row of History left it on, and it flew away again).
    hud.onShowPlace = (x, y) => {
      hud.director.stop();
      view.showPlace(x, y);
    };
    hud.onGoToNation = (id) => {
      hud.onSelectNation(id);
      hud.wentTo.value = id;
      const at = view.capitalOf(id);
      if (!at) return;
      hud.director.stop();
      // The clear map measured once the chosen nation's panel is drawn (R179, critic run 81, R81-N2: measured against
      // the old panel, the capital came to rest under the new one in 11 of 27 flights on a phone).
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          // On a short phone the panel leaves a strip of map under it and no room of 60 px: the most room the strip has
          // (R186: at 8 px the capital stood against the panel's foot), then the centre.
          if (![undefined, 32, 20, 8].some((m) => view.showPlaceClear(at[0], at[1], m))) view.showPlace(at[0], at[1]);
        }),
      );
    };
    hud.onShowPlaceClear = (x, y) => {
      hud.director.stop();
      return view.showPlaceClear(x, y);
    };
    // The borders' time-lapse (ROADMAP R143b): its map on the view while it is open.
    hud.onTimeLapseMap = (map, colors) => view.showTimeLapse(map, colors);
    // The director's camera (ROADMAP R142): it flies as the ticker's row does, each frame; the player's hand turns it off.
    // Clear of the panels open, as History's rows fly (R141); seen only where no panel covers it (R150, R76-N3).
    hud.director.go = (x, y, place) => {
      // As tall as a place's view is wide on a wide window (R339).
      const km = view.directorViewKm();
      // Aimed off a row's place toward a fight: the place lands in the view under no panel, or the aim goes halfway
      // back, or to the place itself (R339).
      if (place && (place.x !== x || place.y !== y)) {
        const keep = { ...place, inset: DIRECTOR_INSET_PX + 4 };
        for (const t of [1, 0.5]) if (view.showPlaceClear(place.x + t * (x - place.x), place.y + t * (y - place.y), undefined, km, keep)) return;
        [x, y] = [place.x, place.y];
      }
      if (!view.showPlaceClear(x, y, undefined, km)) view.showPlace(x, y, km);
    };
    hud.director.inView = (x, y, inset) => view.inView(x, y, inset, true);
    hud.director.moving = () => view.controller.animating;
    hud.director.kmAcross = () => (view.metresPerPx * window.innerWidth) / 1000;
    // Toward the fights (ROADMAP R339).
    hud.director.fights = () => view.fights();
    hud.director.aimReach = () => view.placeViewCells(view.directorViewKm()).map((c) => c * DIRECTOR_AIM_SHARE) as [number, number];
    hud.director.wrapWidth = view.geo.wrapX ? view.geo.w : 0;
    view.onFrame = (now) => {
      hud.mapDrawn.value = true;
      hud.director.update(now);
    };
    view.controller.onTaken = () => hud.director.stop();
    // The sea battles going on, for the ticker (PLAN 4.10b).
    view.onSeaBattles = (b) => (hud.seaBattles.value = b);
    view.onCarrierRaids = (r) => (hud.carrierRaids.value = r);
    // Sea control's legend (PLAN 4.10c): its holders, and the zone under the cursor.
    view.onSeaHolders = (h) => (hud.seaHolders.value = h);
    view.onSeaHover = (z) => (hud.seaHover.value = z);
    // Air superiority's legend (PLAN 5.10): its holders, and the zone under the cursor.
    view.onAirHolders = (h) => (hud.airHolders.value = h);
    view.onAirHover = (z) => (hud.airHover.value = z);
    // The formation whose panel is open is marked on the map (PLAN 2.14f3), however the panel
    // was closed: a click on ground, its button, the nation's chip, or the formation's end.
    effect(() => {
      view.pickedFormation = hud.formation.value;
    });
    // A formation's tag does not stand under the war banners or the bottom bar (PLAN 2.14f2):
    // each banner's own box, for they are a row in the middle and not a band across the view.
    // Nor under the page's panels (PLAN 7.4f21): the top bar, the legend, a nation's or a
    // formation's panel, the ranking, a top-centre panel and the ticker's rows. Nor under the top clock (ROADMAP R100).
    view.tagObstacles = () => [...document.querySelectorAll('.war-banner, .war-more, .bottombar, .topbar, .topclock, .map-legend, .nation-panel, .stats-ranking, .history-panel, .ticker, .player-alert, .director-caption')].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    const p = new PlayerControl(hud, view);
    // The selection changed (Escape, a click, a box): the hover is asked again, and an empty selection clears the
    // landing's mark and the tooltip at once (ROADMAP R34k; critic run 39, R39-N3: both stayed until the mouse moved).
    effect(() => {
      void p.selectedCount.value;
      void hud.godTool.value;
      ask(last);
    });
    player = p;
    // A refusal of a selected formation's order (ROADMAP R21c): the click that gave it closed the
    // formation panel, so the panel opens again with the reason in it, where none is open.
    let told = -1;
    effect(() => {
      const news = hud.orderNews.value;
      const last = news.at(-1);
      if (!last || last.seq <= told) return;
      told = last.seq;
      if (last.kind === 'refused' && hud.formation.peek() === 0 && view.selectedFormations.has(last.id)) hud.selectFormation(last.id);
    });
    // A tap's order over the sea on a touch screen (ROADMAP R34k3, ADR-849): the first tap shows where it goes, the
    // mark and the tooltip as a mouse's hover; a second on the same cell orders. Its cell and the selection.
    let tapAsked = '';
    effect(() => {
      void p.selectedCount.value;
      tapAsked = '';
      hud.tapAgain.value = false;
    });
    view.onPick = (x, y, sx, sy, shift, touch) => {
      // God Mode's placing armed: the click is the place, on a formation too (no panel opens).
      if (p.placing.value !== null) return p.click(x, y, sx, sy, shift);
      if (hud.editorClick(x, y, view.cityNear(x, y), view.provinceAt(x, y)) || hud.pick(x, y, view.provinceAt(x, y), view.cityNear(x, y), [...view.selectedFormations])) return true;
      // A formation under the click opens its panel (PLAN 2.14b), the player's own too (which
      // the click also selects for orders); a click anywhere else closes the panel, and goes on
      // to the player's order or to the nation of the ground. One pick for the panel and the
      // selection (PLAN 7.160, ADR-769): what is drawn under the click wins (PLAN 7.163, ADR-773).
      // The player's own formation drawn there is selected and opened; another nation's opens its
      // panel and selects nothing (a selection is ordered there); with nothing drawn there, the
      // player's own formation within 14 px of the click.
      const n = p.nation.value;
      const armed = p.wingOrder.value !== null || p.dropArmed.value;
      const drawn = view.formationPick(sx, sy);
      const own = n === 0 || armed ? 0 : drawn !== 0 ? (view.formationNation(drawn) === n ? drawn : 0) : view.formationAt(sx, sy, n);
      const formation = own !== 0 ? own : drawn;
      hud.selectFormation(formation);
      if (touch && n !== 0 && !armed && formation === 0 && !shift && p.selectedCount.value > 0) {
        const ids = [...view.selectedFormations].sort((a, b) => a - b);
        const ashore = ids.filter((f) => !view.formationAfloat(f));
        const key = `${y * geometry.w + x}|${ids.join(',')}`;
        if (ashore.length > 0 && tapAsked !== key) {
          // The first tap: shown, and asked; an order that does not go by sea is sent at once.
          tapAsked = key;
          hud.tapAgain.value = true;
          view.hoverAt(sx, sy);
          void sim.overSea(ashore, x + 0.5, y + 0.5).then((hint) => {
            if (tapAsked !== key || hint.how !== 0) return;
            tapAsked = '';
            hud.tapAgain.value = false;
            p.click(x, y, sx, sy, shift, 0);
          });
          return true;
        }
        tapAsked = '';
        hud.tapAgain.value = false;
      }
      // A tap on the mark of a siege tells of it, whatever else it does (ROADMAP R528): the mark is drawn over the counters, and the player's own stand about it. With a nation played it
      // opens no menu of the ground's nation: that one would lie over what is told.
      const besieged = touch === true && view.siegeAt(sx, sy) !== 0;
      if (besieged) view.hoverAt(sx, sy);
      if (p.click(x, y, sx, sy, shift, own)) return true;
      if (besieged && n !== 0 && formation === 0) return true;
      // A tap that gives no order, on a breakthrough corridor (ROADMAP R331; critic run 96, R96-N3: a phone has no hover,
      // and the legend's line is under its folded legend): the tooltip there, as a mouse's hover (`hoverAt`, R34k3), whose
      // and how long, over the panel the tap opens. A tap on a counter opens the counter's panel and says nothing of it.
      if (touch && formation === 0 && corridorsAt(hud.corridors.peek(), x + 0.5, y + 0.5, geometry.w, view.wrapsX).length > 0) view.hoverAt(sx, sy);
      // Another nation's formation, or any with no nation played (PLAN 7.183): the camera follows
      // it where it is drawn, as it follows the player's selection.
      if (formation === 0) return false;
      p.followPicked();
      return true;
    };
    // A right-click on another nation's ground opens its menu for the player (declare war, peace,
    // alliance); a press of any button on the map or a wheel turn closes it.
    view.onContextClick = (nation, _sx, _sy, cx, cy) => p.openMenu(nation, cx, cy);
    // The phone's Diplomacy toggle (PLAN 7.175d): its tap is the menu's, as a right-click.
    view.menuTap = () => p.takeDiplomacy();
    // And with a nation played, a touch screen's tap on another nation's ground opens its menu, not its panel (ADR-1264);
    // a touch screen as the drawing has it (ADR-1262: an iPad with a trackpad too).
    view.tapMenu = (nation, cx, cy) => p.tapMenu(nation, cx, cy, view.touchScreen, hud.godMode.peek(), hud.timeLapse.peek() !== null);
    // A selection box (Shift-drag; Ctrl+Shift-drag takes out; a long press's drag on a touch screen).
    view.onBoxSelect = (ids, remove) => p.boxSelect(ids, remove);
    // God Mode's placing is God Mode's: it goes with it, and with a God tool armed.
    effect(() => {
      if (!hud.godMode.value || hud.godTool.value !== null) p.stopPlacing();
    });
    canvas.addEventListener('pointerdown', () => p.closeMenu());
    canvas.addEventListener('wheel', () => p.closeMenu(), { passive: true });
    // A press anywhere outside the menu closes it, not the map's alone (R173: opened from a nation panel's chip on a
    // phone, it stayed over the relations graph after the panel closed, and the next pinch began on it).
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (p.menu.value !== null && !(e.target instanceof Element && e.target.closest('.nation-menu'))) p.closeMenu();
      },
      true,
    );
    // The editor's brush and line paint on a left-drag (PLAN 1.44); the cursor says so.
    view.paint = { active: () => hud.dragTool() !== null, start: (x, y) => hud.dragStart(x, y), move: (x, y) => hud.dragMove(x, y), end: (x, y) => hud.dragEnd(x, y), cancel: () => hud.dragCancel() };
    effect(() => {
      canvas.style.cursor = hud.dragTool() ? 'crosshair' : '';
    });
    window.addEventListener('keydown', (e) => {
      const typing = (e.target as HTMLElement | null)?.closest('textarea, input:not([type=checkbox]):not([type=radio]):not([type=file])');
      // Escape (PLAN 7.4f1): the player's selection or armed order first, else the nearest panel.
      if (e.key === 'Escape') {
        if (p.menu.value !== null) p.closeMenu();
        else if (p.diplomacy.value) p.diplomacy.value = false;
        else if (p.placing.value !== null) p.stopPlacing();
        // Set down armed (ROADMAP R289) goes before the selection it is for.
        else if (hud.godTool.value === 'move') hud.setGodTool(null);
        else if (p.selectedCount.value > 0 || p.wingOrder.value !== null || p.dropArmed.value || p.followedWing.value !== null) p.clearSelection();
        else hud.escape();
      }
      // Ctrl+A: every formation of the nation played that a click orders, while playing one.
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyA' && !typing && p.nation.value !== 0) {
        e.preventDefault();
        p.selectAll();
        return;
      }
      // The map modes on the number keys, 1 to 9 and 0 in the order of the button (PLAN 7.4f1).
      const mode = MAP_MODES.filter(ofItsTime)[MODE_KEYS.indexOf(e.code)];
      if (mode && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        hud.setMapMode(mode);
        e.preventDefault();
        return;
      }
      // Editor undo/redo: Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z, except while typing in a text field
      // (a focused dropdown or checkbox has no text to undo; review in PLAN 1.37a).
      if (!hud.showEditor.value || !(e.ctrlKey || e.metaKey) || typing) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) hud.command({ kind: 'editUndo' });
      else if (k === 'y' || (k === 'z' && e.shiftKey)) hud.command({ kind: 'editRedo' });
      else return;
      e.preventDefault();
    });
    view.setMapMode(hud.mapMode.value);
  }
  // What the settings panel's new-game form starts from and the autosave records: the URL's
  // options, with the number of nations a loaded world has (PLAN 2.16d).
  const setup = signal(options);
  const autosave = new Autosave(sim, scenarioId, () => ({ seed: seed.value, options: setup.value }));
  // Sound (PLAN 3.12d): the cue of what the ticker tells; a browser allows it after the first press.
  const sound = new Sound();
  // A lost WebGL context (iOS Safari takes it under memory pressure): the map froze while its names went on moving.
  // The view does not rebuild its GPU state in place; the game is saved and boots again from the save, at the same
  // view. Before the game has started (`started`) a save could overwrite the player's with a world not yet loaded:
  // the page only boots again. The view kept is the camera and what was open (ADR-1153): the selected nation, the
  // formation's panel, the played nation's selected formations, the top-centre panel and the God tab; and whether the
  // game ran, to go on as it was (R259).
  let started = false;
  if (view) {
    view.onContextLost = () => {
      try {
        const kept: ViewAfterLoss = {
          cam: view.controller.cam,
          nation: hud.selected.peek(),
          formation: hud.formation.peek(),
          player: player?.nation.peek() ?? 0,
          selection: player && player.nation.peek() !== 0 ? [...view.selectedFormations] : [],
          panel: CENTRE_PANELS.find((p) => hud[CENTRE_SIGNALS[p]].peek()) ?? null,
          god: hud.godMode.peek(),
          running: !hud.paused.peek(),
        };
        // Lost again before that boot has started: what the first loss kept stands (R259).
        if (started || sessionStorage.getItem(VIEW_AFTER_LOSS) === null) sessionStorage.setItem(VIEW_AFTER_LOSS, JSON.stringify(kept));
      } catch {
        // No storage: the game boots at its usual view.
      }
      const boot = (url: string | null): void => {
        const go = (): void => (url === null ? location.reload() : location.replace(url));
        if (!document.hidden) return go();
        const onShown = (): void => {
          if (document.hidden) return;
          document.removeEventListener('visibilitychange', onShown);
          go();
        };
        document.addEventListener('visibilitychange', onShown);
      };
      if (!started) return boot(null);
      void autosave.saveNow().then(
        () => boot(continueUrl({ scenario: scenarioId, seed: seed.value, options: setup.value, map: sized.map })),
        () => boot(null),
      );
    };
  }
  for (const type of ['pointerdown', 'keydown'] as const)
    window.addEventListener(
      type,
      () => {
        markPress();
        sound.unlock();
      },
      { capture: true },
    );
  // Tried at once too (R298, the user's): a browser that counts the press that opened this page (the title screen's, on this
  // site) lets it sound now, the music with it; one that does not waits for the first press here, as before.
  sound.tryEarly();
  sim.onStats((m) => {
    sound.onTicker(m.ticker, m.world, m.news, m.alerts ?? []);
    sound.onStats(m);
  });
  // The interface's sounds (ROADMAP R292b): a press of a control, an order of a formation or a wing sent, a refusal
  // told, a formation or nation selected, or more of the played nation's formations. A control with a sound of its own
  // (`data-own-sound`: pause and the speed, R321a) has that alone: this listener is before the control's own, so a
  // click here would be heard before it.
  window.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest(PRESSED) : null;
    if (el && !(el as HTMLButtonElement).disabled && !el.hasAttribute('data-own-sound')) sound.ui('click');
  }, { capture: true });
  // Pause and the speed heard (R321a), by key as by button: the game paused or going on, whoever paused it (a strike's
  // pause, the time-lapse opening), and the speed's tick at the pitch of the level it was set to.
  hud.onStamp = () => sound.act('stamp');
  hud.onPaused = (paused) => sound.ui(paused ? 'pause' : 'go');
  hud.onSpeedLevel = (level) => sound.ui('speed', speedPitch(level));
  sim.onCommands((cmds) => {
    if (cmds.some((c) => ORDER_KINDS.has(c.kind))) sound.ui('order');
  });
  sim.onRefused(() => sound.ui('refused'));
  // The battles in view (ROADMAP R292c): each snapshot's shots and air marks on the screen, and its formations in contact.
  if (view) view.onBattle = (b) => sound.battle(b);
  if (view) view.onAct = (s) => sound.act(s);
  sim.onOrderNews((n) => {
    if (n.kind === 'refused') sound.ui('refused');
  });
  const selectSound = (s: { value: number }): void => {
    let before = s.value;
    effect(() => {
      const now = s.value;
      if (now !== before && now !== 0) sound.ui('select');
      before = now;
    });
  };
  selectSound(hud.formation);
  selectSound(hud.selected);
  if (player) {
    let had = player.selectedCount.peek();
    effect(() => {
      const n = player.selectedCount.value;
      if (n > had) sound.ui('select');
      had = n;
    });
  }
  const settings = new Settings(view, sound);
  if (player) player.escort = () => settings.escort.peek();
  // The nuclear alert (PLAN 6.6a): each new strike's banner (PLAN 7.109a), and a pause when the
  // setting asks. The worker pauses itself on the strike's tick (PLAN 7.109a); the host follows.
  let seenStrikes: Heard | null = null;
  effect(() => sim.setNukePause(settings.nukePause.value));
  // A fleet of the player's newly in a sea battle (ADR-1295): the worker pauses itself on that tick; the host follows, and tells it.
  effect(() => sim.setSeaPause(settings.seaPause.value));
  let seenMeet = '';
  sim.onStats((m) => {
    const s = newStrikes(m.strikes, m.world, seenStrikes, m.news);
    const shown = seenStrikes && seenStrikes.world !== m.world ? [] : hud.nukeAlerts.value;
    seenStrikes = s.seen;
    // An alert goes after its days of the game and a few seconds (PLAN 7.25d).
    const next = nextAlerts(shown, s.rows, m.tick, performance.now());
    if (next !== hud.nukeAlerts.value) hud.nukeAlerts.value = next;
    if (s.struck && settings.nukePause.value && !hud.paused.value) hud.togglePause();
    const meet = m.meet ?? null;
    const key = meet ? `${m.world}:${meet.tick}:${meet.fleet}` : '';
    if (meet && key !== seenMeet && !hud.paused.value) hud.togglePause();
    seenMeet = key;
    // Told while the world is at the meeting's tick and the notice was not closed.
    hud.seaMeet.value = meet && hud.seaMeetClosed !== key ? meet : null;
    hud.seaMeetKey = key;
  });
  // F2 saves a screenshot of the map (PLAN 1.39a; AoC uses F11, which browsers keep for fullscreen).
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'F2' || !view) return;
    e.preventDefault();
    void saveScreenshot(view, screenshotLabel(hud));
  });
  installTestApi({ sim, view, hud, autosave, player, settings, sound });

  // Back to the title screen (PLAN 1.43): the game is autosaved first, so it can be continued.
  const toMenu = (): void => {
    void autosave
      .saveNow()
      .catch(() => {})
      .then(() => location.assign(location.pathname));
  };
  // The played nation's end screen's Restart (ADR-1263): this game from its start, the nation that ended taken, paused.
  // The autosave is not written first: the game just ended is the one left.
  const toRestart = (nation: number): void => {
    const play = nation === 0 ? null : (scenario.nationTags[nation - 1] ?? String(nation));
    location.assign(restartUrl(params, scenarioId, seed.value, { ...yearOptions, ...setup.value }, play));
  };
  // A loaded world has its own seed and its own number of nations. A continued game keeps the
  // number of its URL (`keep`): that is the number it was started with, and the world's may have
  // changed since.
  const showWorld = async (keep: boolean): Promise<Inspection> => {
    const world = await sim.inspect();
    seed.value = world.seed;
    const range = scenario.nationsRange;
    if (range && !(keep && setup.value.nations !== undefined)) {
      const living = world.nations.filter((n) => n.living).length;
      setup.value = { ...setup.value, nations: Math.min(range.max, Math.max(range.min, living)) };
    }
    return world;
  };
  if (uiRoot) {
    render(
      <App hud={hud} player={player} view={view} base={scenarioId} settings={settings} seed={seed} nameOf={(id) => view?.nationName(id) ?? null} onMenu={toMenu} onRestart={toRestart} onLoaded={() => void showWorld(false)} />,
      uiRoot,
    );
  }

  // What is loaded is read, or fetched, and unpacked while the worker makes what it goes into. (What fails there is told below, in its turn.)
  const saved = continued ? autosave.stored() : null;
  const start = fromYear ? yearStart(Number(params.get('year'))) : null;
  for (const early of [saved, start]) early?.catch(() => undefined);
  await building;
  // The saved world, where one was asked for: the staged scenario file, or with ?continue=1 the
  // autosave of this scenario (PLAN 1.27).
  let loaded = false;
  if (staged) {
    try {
      await importScenarioFile(sim, staged.bytes, scenarioId, geometry.w, geometry.h);
      loaded = true;
    } catch {
      location.replace(loadFailedUrl());
      return;
    }
  } else if (saved) {
    // A save that does not fit (from an older version) is refused whole by the sim and the
    // title screen says so; nothing starts, and the autosave is not overwritten (PLAN 7.149).
    let tick: number | null;
    try {
      const kept = await saved;
      // A tab left open, or an address kept, from before its scenario's map was another (R532): the kept game's own address.
      const size = kept ? sizeOf(kept.of) : options.size;
      if (kept && size !== options.size && (size === undefined || mapSizes(scenarioId).includes(size))) {
        location.replace(continueUrl(kept.of));
        return;
      }
      tick = await autosave.restore(saved);
    } catch (err) {
      console.warn(`Warism: the autosave could not be loaded: ${err instanceof Error ? err.message : String(err)}`);
      location.replace(loadFailedUrl('save'));
      return;
    }
    if (tick !== null) console.info(`Warism: resumed autosave at tick ${tick}`);
    loaded = tick !== null;
  } else if (start) {
    // A start from a year of the historical replay (ROADMAP R68b): its world of 1 January, the replay going on or left.
    try {
      loaded = await startFromYear(sim, await start, options.after, params.get('mode') === 'free', yearOptions);
    } catch (err) {
      console.warn(`Warism: the start of ${params.get('year')} could not be loaded: ${err instanceof Error ? err.message : String(err)}`);
      // Its own notice (R73): the player's saved game is not what failed.
      location.replace(startFailedUrl(params.get('year'), params.get('mode')));
      return;
    }
  }
  if (loaded) {
    // The loaded world has its own looping setting, and the map view was built from the URL
    // before it was there: when they differ, the URL is corrected and the game boots again.
    const world = await showWorld(!staged);
    const looping = world.settings.loopingMap && sized.wrapX;
    if (looping !== geometry.wrapX) {
      location.replace(withLooping(params, looping));
      return;
    }
  } else if (loads) sim.begin(); // no game kept, or the replay's own first year played free: the new world it is
  autosave.start(() => !hud.paused.value);
  started = true;
  // The title's starts (ROADMAP R278), in a new game alone: the director on, or a nation taken and gone to, once the
  // page knows the world (its first stats).
  if (view && player && params.get('continue') !== '1') {
    const p = player;
    // A tag, or an id where the scenario has no tags (a restart of the random or the toy world, ADR-1263).
    const id = playedOf(params.get('play'), scenario.nationTags);
    const open = (): void => {
      const s = hud.stats.peek();
      if (!s) return void setTimeout(open, 50);
      if (params.get('watch') === '1' && !hud.director.on.peek()) hud.director.toggle(s.ticker);
      if (id !== 0 && s.nations.some((n) => n.id === id)) {
        p.take(id);
        hud.onGoToNation(id);
      }
    };
    open();
  }
  // Booted again after a lost WebGL context: the view the player had, and what was open on it (ADR-1153).
  let kept: ViewAfterLoss | null = null;
  try {
    kept = parseViewAfterLoss(sessionStorage.getItem(VIEW_AFTER_LOSS));
    sessionStorage.removeItem(VIEW_AFTER_LOSS);
  } catch {
    // No storage: the usual view.
  }
  if (kept && view && params.get('continue') === '1') {
    view.controller.set(kept.cam);
    // A nation dead in the save is not found by the stats' first count and is let go there (PLAN 2.17e3).
    if (kept.nation !== 0) hud.onSelectNation(kept.nation);
    // A formation that is gone closes its own panel at the sim's answer (`Hud.refreshFormation`).
    if (kept.formation !== 0) hud.selectFormation(kept.formation);
    if (kept.panel === 'charts') hud.toggleCharts();
    else if (kept.panel === 'history') hud.toggleHistory();
    else if (kept.panel === 'relations') hud.toggleRelations();
    else if (kept.panel === 'settings') hud.toggleSettings();
    else if (kept.panel === 'editor') hud.toggleEditor();
    if (kept.god && !hud.godMode.peek()) hud.toggleGod();
    if (player && kept.player !== 0 && kept.selection.length > 0) player.restoreSelection(kept.player, kept.selection);
    // A game that ran goes on as it was: the boot from a save starts paused, and nothing would say why (ROADMAP R259).
    if (kept.running) hud.paused.value = false;
  }
  // Persisted speed and pause (PLAN 1.8). ?paused=1 paused the start at boot (above, R70c); not forced again here, or a
  // Resume pressed while the world was building would be undone (ROADMAP R74a, critic run 65 R65-N7).
  // A game that runs starts once its map can be drawn: it went on unseen behind "Building the world…" in a browser that
  // takes longer over the map's program than the worker over the world (R510).
  const waits = (): boolean => view !== null && !view.ready;
  const held = waits();
  hud.apply(held);
  const go = (): void => {
    if (waits()) setTimeout(go, 30);
    else if (!hud.paused.peek()) sim.setPaused(false);
  };
  if (held) go();
}

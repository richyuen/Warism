/**
 * Player control of a nation (PLAN 1.33a). Taking control (`setPlayer`, sim state saved with
 * the world) keeps its AI layers on, its nuclear decisions excepted (ADR-759; the Actions tab's
 * assist boxes set the mask, `setPlayerAi`; a formation the player orders is left to the player
 * until it arrives). A left click selects its formations and, with some selected, orders them
 * there (the right click is the nation menu). Moving into enemy land is the attack order:
 * movement stops at enemy cells and combat starts. Releasing control gives it all back to its AI.
 * The controlled nation follows the sim (stats), so a load or resumed autosave keeps it.
 *
 * A wing's order (PLAN 5.8v1): its mission or rebase, chosen in the Actions tab, is armed
 * (`wingOrder`); the next map click gives it at the clicked cell, and Escape disarms it. So does
 * a paradrop of the selected formations (PLAN 5.8v2, `dropArmed`): each is dropped there.
 *
 * A click that selects a formation has the camera follow the selection (`MapView.followSelection`)
 * until the user pans, or the selection is empty. A box (a Shift-drag, a long press's drag:
 * `boxSelect`) adds its formations, Ctrl+Shift takes them out, and Ctrl+A selects all
 * (`selectAll`); both leave the camera where it is. A click on a formation the player cannot
 * order has the camera follow it while its panel is open (`followPicked`, PLAN 7.183).
 *
 * A right-click on another nation's ground opens its menu (`menu`): declare war on it, or offer
 * peace in the war with it, and propose an alliance; the same commands as the Actions tab's. The
 * menu closes with its action, a press on the map, Escape, or a change of the nation played. What
 * the sim refuses of its action in the next seconds is told where the menu was (`menuNotice`). On a
 * touch screen a tap on another nation's ground that gives no order opens it too, in the panel's place
 * (`tapMenu`, ADR-1264), with "Country details" first for the panel.
 *
 * With God Mode on, a template of any domain can be armed for placing (`placing`) from God's tab
 * of a nation's panel, played or not (`placeFor`, PLAN 7.176b): each map click then puts one of
 * that nation's there at once, with no gold, training or research (`spawnFormation`,
 * `spawnFleet`, `spawnWing`), until Escape, another order armed, or God Mode off.
 */
import { effect, signal } from '@preact/signals';
import type { Command } from '../shared/commands';
import type { Hud } from './hud';
import type { MapView } from './MapView';
import type { NationStat } from '../shared/protocol';

/**
 * Whether a tap that gives no order and picks no formation opens the menu of `nation`, the nation of its ground, in its
 * panel's place (ADR-1264): on a touch screen (`drawsAsPhone`, an iPad with a trackpad too), with `played` played, on
 * another nation's ground; not with God Mode on, nor on the time-lapse.
 */
export function tapOpensMenu(nation: number, played: number, touch: boolean, god: boolean, timeLapse: boolean): boolean {
  return touch && !god && !timeLapse && played !== 0 && nation !== 0 && nation !== played;
}

/** What a wing can be ordered to do at a place (PLAN 5.8v1): a mission, or a rebase there. */
export type WingOrder = 'patrol' | 'strike' | 'supply' | 'rebase';

/** The menu of a nation opened by a right-click: the nation and where on the page. */
export interface NationMenu {
  nation: number;
  x: number;
  y: number;
  /** Opened by a nation chip of the Overview (PLAN 7.175f): it has "Go to country" first. */
  chip?: boolean;
  /** Opened by a touch screen's tap in the panel's place (ADR-1264): it has "Country details" first, the panel. */
  details?: boolean;
}

/** How long after a menu's action a refusal is taken for its (ms): the sim answers a `now` command at once. */
const MENU_ANSWER_MS = 3000;
/** How long the words of a refusal stay (ms). */
const MENU_NOTICE_MS = 5000;
/** How long a selection kept at a lost WebGL context waits for its nation to be played again (ms, ADR-1153). */
const RESTORE_WAIT_MS = 30_000;

export class PlayerControl {
  /** The controlled nation (0 = none) and how many of its formations are selected. */
  readonly nation = signal(0);
  readonly selectedCount = signal(0);
  /** A wing's order waiting for its place on the map (PLAN 5.8v1), or null. */
  readonly wingOrder = signal<{ wing: number; kind: WingOrder } | null>(null);
  /** The wing selected by its name in the Actions tab, which the camera follows (ADR-766); null: none. */
  readonly followedWing = signal<number | null>(null);
  /** A paradrop of the selection waiting for its place on the map (PLAN 5.8v2). */
  readonly dropArmed = signal(false);
  /** The template armed for God Mode's placing, or null. */
  readonly placing = signal<number | null>(null);
  /** The nation God Mode's placing places for (PLAN 7.176b): the panel's when armed. */
  readonly placeFor = signal(0);
  /** The menu of a nation opened by a right-click, or null; the refusal of its action, in words' key, where it was. */
  readonly menu = signal<NationMenu | null>(null);
  /**
   * The phone's Diplomacy toggle (PLAN 7.175d, the user's request: no right-click on a touch
   * screen, and a long press does not reach the page on an iPhone): on, the next tap on the map
   * opens the menu of the nation there, and turns it off.
   */
  readonly diplomacy = signal(false);
  readonly menuNotice = signal<(NationMenu & { reason: number }) | null>(null);
  private menuSent: { at: number; menu: NationMenu } | null = null;
  /** Whether an order over the sea asks for an escort (ROADMAP R17d): the setting's, set by the page. */
  escort: () => boolean = () => true;
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;
  /** The commands sent when the page last said who is played (`take`, `release`). */
  private saidAt = 0;

  constructor(
    private readonly hud: Hud,
    private readonly view: MapView,
  ) {
    // The sim is the truth (a load may change the player): follow it from the stats.
    hud.sim.onStats((m) => {
      // Built before the worker heard of it, they would undo a taking for a moment, and what was selected since with it (R486).
      if (m.heard < this.saidAt) return;
      if (m.player !== this.nation.value) {
        this.nation.value = m.player;
        this.closeMenu();
        this.clearSelection();
      }
      this.keepUp(m.nations);
    });
    // A selected formation that is gone leaves the selection in the view; the count follows.
    view.onSelectionDropped = () => {
      this.selectedCount.value = view.selectedFormations.size;
      if (view.selectedFormations.size === 0) view.followSelection(false);
    };
    // A pan of the user's ends a wing's follow, as it ends a formation's (ADR-766).
    view.controller.onFollowEnd = () => {
      this.followedWing.value = null;
      view.requestDraw();
    };
    // The selected wing's mark on the map (ADR-767) stands where the camera follows it.
    view.markedWingId = () => this.followedWing.peek();
    view.markedWing = () => {
      const id = this.followedWing.peek();
      if (id === null) return null;
      const w = this.hud.stats.peek()?.wings.find((x) => x.id === id);
      return w ? [w.x, w.y] : null;
    };
    // A loaded world's formations are others, with the same ids (PLAN 2.16Rk).
    hud.sim.onLoad(() => {
      this.clearSelection();
      this.closeMenu();
    });
    hud.sim.onRefused((reason) => {
      const sent = this.menuSent;
      if (!sent || performance.now() - sent.at > MENU_ANSWER_MS) return;
      this.menuSent = null;
      this.menuNotice.value = { ...sent.menu, reason };
      if (this.noticeTimer) clearTimeout(this.noticeTimer);
      this.noticeTimer = setTimeout(() => (this.menuNotice.value = null), MENU_NOTICE_MS);
    });
  }

  toggleDiplomacy(): void {
    this.diplomacy.value = !this.diplomacy.value;
  }

  /** Whether the Diplomacy toggle was on, for the tap now: it is used, and goes off. */
  takeDiplomacy(): boolean {
    if (!this.diplomacy.value) return false;
    this.diplomacy.value = false;
    return true;
  }

  /**
   * Opens the menu of `nation` at page point (x, y), of any nation (PLAN 7.177b: it has Take or
   * Release control last; PLAN 7.175e: with God Mode on it acts for the played nation, or with
   * none for the selected one).
   */
  openMenu(nation: number, x: number, y: number): void {
    this.menuNotice.value = null;
    this.menu.value = nation !== 0 ? { nation, x, y } : null;
  }

  /**
   * A touch screen's tap on the map (ADR-1264, the user's request): with a nation played, a tap on another nation's ground
   * that gives no order opens its menu, not its panel; "Country details" in it opens the panel. Not with God Mode on, whose
   * tools act on the panel's nation, nor on the time-lapse, nor on the sea or the played nation's own ground. True when
   * the menu opened.
   */
  tapMenu(nation: number, x: number, y: number, touch: boolean, god: boolean, timeLapse: boolean): boolean {
    if (!tapOpensMenu(nation, this.nation.value, touch, god, timeLapse)) return false;
    this.menuNotice.value = null;
    this.menu.value = { nation, x, y, details: true };
    return true;
  }

  /** Opens the menu of `nation` from a chip of the Overview (PLAN 7.175f) at page point (x, y): always, "Go to country" first. */
  openChipMenu(nation: number, x: number, y: number): void {
    this.menuNotice.value = null;
    this.menu.value = nation !== 0 ? { nation, x, y, chip: true } : null;
  }

  closeMenu(): void {
    this.menu.value = null;
  }

  /** The menu's action: the command is sent, and the menu closes; a refusal is told (`menuNotice`). */
  menuCommand(cmd: Command): void {
    const m = this.menu.value;
    if (!m) return;
    this.hud.command(cmd);
    this.menuSent = { at: performance.now(), menu: m };
    this.menu.value = null;
  }

  take(id: number): void {
    if (this.nation.value === id) return;
    this.closeMenu();
    this.hud.command({ kind: 'setPlayer', nation: id });
    this.saidAt = this.hud.sim.sent;
    this.nation.value = id;
    this.clearSelection();
  }

  release(): void {
    if (this.nation.value === 0) return;
    this.closeMenu();
    this.hud.command({ kind: 'setPlayer', nation: 0 });
    this.saidAt = this.hud.sim.sent;
    this.nation.value = 0;
    this.clearSelection();
  }

  clearSelection(): void {
    this.wingOrder.value = null;
    this.followedWing.value = null;
    this.dropArmed.value = false;
    this.placing.value = null;
    this.view.selectionNation = this.nation.value;
    this.view.selectedFormations.clear();
    this.view.followSelection(false);
    this.selectedCount.value = 0;
    this.view.requestDraw();
  }

  /**
   * Gives back the selection a lost WebGL context took (ADR-1153): formations `ids` of `nation`, once the sim says
   * `nation` is played again. The stats' first count sets the played nation and then clears the selection, so the ids
   * go in after it. A formation gone by then leaves the selection at the next snapshot, as any does. The camera stays.
   */
  restoreSelection(nation: number, ids: readonly number[]): void {
    let done = false;
    let stop: (() => void) | null = null;
    const end = (): void => {
      done = true;
      stop?.();
    };
    const give = (): void => {
      if (done || this.nation.peek() !== nation) return;
      end();
      const sel = this.view.selectedFormations;
      for (const id of ids) sel.add(id);
      this.view.followSelection(false);
      this.selectedCount.value = sel.size;
      this.view.requestDraw();
    };
    stop = effect(() => {
      // After the stats' handler that set it has cleared the selection (`clearSelection` follows the set).
      if (this.nation.value === nation) queueMicrotask(give);
    });
    if (done) stop();
    // A played nation that never comes back (another taken meanwhile): nothing is given back.
    setTimeout(end, RESTORE_WAIT_MS);
  }

  /** Selects all formations of the controlled nation that a click orders (Ctrl+A): its land formations, else its fleets. The camera stays. */
  selectAll(): void {
    const n = this.nation.value;
    if (n === 0) return;
    this.view.selectedFormations.clear();
    for (const id of this.view.orderable(this.view.formationsOf(n))) this.view.selectedFormations.add(id);
    this.view.followSelection(false);
    this.selectedCount.value = this.view.selectedFormations.size;
    this.view.requestDraw();
  }

  /** A selection box's formations (`MapView.formationsInBox`): added, or taken out (`remove`). The camera stays. */
  boxSelect(ids: readonly number[], remove: boolean): void {
    if (this.nation.value === 0) return;
    const sel = this.view.selectedFormations;
    for (const id of ids) {
      if (remove) sel.delete(id);
      else sel.add(id);
    }
    this.view.followSelection(false);
    this.selectedCount.value = sel.size;
    this.view.requestDraw();
  }

  /**
   * Selects wing `wing` (its name clicked in the Actions tab, ADR-766): the formations' selection
   * goes, and the camera follows the wing where it is (`PlayerWing.x`, `y`: its base, its carrier
   * or its flight) at the zoom it has, until a pan, Escape or the name again.
   */
  followWing(wing: number): void {
    if (this.followedWing.value === wing) {
      this.followedWing.value = null;
      this.view.controller.follow(null);
      this.view.requestDraw();
      return;
    }
    this.view.selectedFormations.clear();
    this.selectedCount.value = 0;
    this.dropArmed.value = false;
    this.followedWing.value = wing;
    this.view.controller.follow(() => {
      const w = this.hud.stats.peek()?.wings.find((x) => x.id === wing);
      return w ? [w.x, w.y] : null;
    });
    this.view.requestDraw();
  }

  /**
   * A hero's row in a nation's Overview (PLAN 7.184c), the nation played or not: its panel opens and
   * the camera goes to it and follows it, as after a click on it on the map (PLAN 7.183). The played nation's own hero
   * (`of`) is the selection, ordered by the next click, as a click on it on the map makes it (ROADMAP R84k): before, it
   * was only looked at, and a click on the map then moved nothing.
   */
  openHero(formation: number, of = 0): void {
    if (of !== 0 && of === this.nation.value) {
      const sel = this.view.selectedFormations;
      sel.clear();
      sel.add(formation);
      this.followedWing.value = null;
      this.selectedCount.value = sel.size;
      this.hud.selectFormation(formation);
      this.view.followSelection(true);
      this.view.requestDraw();
      return;
    }
    this.hud.selectFormation(formation);
    this.followPicked();
  }

  /** The commander the camera follows, with the formation of his that was opened (ROADMAP R553b). */
  private man: { row: number; formation: number; nation: number } | null = null;

  /**
   * A commander's row in a nation's Overview: his formation's panel opens and the camera goes to him and follows him. As he rides to another formation, that one's panel opens in its place; but of
   * the nation played it is chosen, for the player's next order, and stays so (`keepUp`).
   */
  openCommander(row: number, formation: number, nation: number): void {
    this.openHero(formation, nation);
    this.man = { row, formation, nation };
    this.view.followCommander(row);
    this.view.requestDraw();
  }

  /** The followed commander has another formation: its panel, or, of the nation played, the camera back to the one that is chosen. With another formation open, or he a prisoner, he is let be. */
  private keepUp(nations: readonly NationStat[]): void {
    const man = this.man;
    if (!man) return;
    const c = nations.find((n) => n.id === man.nation)?.commanders?.find((m) => m.row === man.row);
    if (this.hud.formation.value !== man.formation || !c || c.formation === 0) this.man = null;
    else if (c.formation === man.formation) return;
    else if (man.nation === this.nation.value) {
      this.man = null;
      this.view.followSelection(true);
    } else this.openCommander(man.row, c.formation, man.nation);
  }

  /**
   * A click on a formation that is not the player's to order (another nation's, or any with no
   * nation played; PLAN 7.183): the camera follows it (`MapView.followPicked`) in place of a wing.
   */
  followPicked(): void {
    this.followedWing.value = null;
    this.view.followPicked();
    this.view.requestDraw();
  }

  /** Arms wing `wing`'s order `kind` for the next map click (PLAN 5.8v1); the same again disarms it. */
  armWing(wing: number, kind: WingOrder): void {
    const now = this.wingOrder.value;
    this.dropArmed.value = false;
    this.placing.value = null;
    this.wingOrder.value = now && now.wing === wing && now.kind === kind ? null : { wing, kind };
  }

  /** Arms a paradrop of the selected formations for the next map click (PLAN 5.8v2); again disarms it. */
  armDrop(): void {
    this.wingOrder.value = null;
    this.placing.value = null;
    this.dropArmed.value = !this.dropArmed.value && this.view.selectedFormations.size > 0;
  }

  /** Arms template `t` for God Mode's placing for `nation` (the same again disarms it); an armed God tool goes. */
  armPlace(t: number, nation: number): void {
    this.wingOrder.value = null;
    this.dropArmed.value = false;
    this.placing.value = this.placing.value === t && this.placeFor.value === nation ? null : t;
    this.placeFor.value = nation;
    if (this.placing.value !== null) this.hud.setGodTool(null);
  }

  /** Disarms God Mode's placing (God Mode off). */
  stopPlacing(): void {
    this.placing.value = null;
  }

  /**
   * A map click (cell x, y; CSS px sx, sy). With a wing's order armed: give it there. On one of the player's formations: select it (Shift
   * toggles it in the selection). Elsewhere with a selection: order the selected formations to
   * march there. Returns true when the click was used.
   */
  click(x: number, y: number, sx: number, sy: number, shift: boolean, own?: number): boolean {
    // God Mode's placing armed: one of the template's for its nation at the click, and it stays armed.
    const t = this.placing.value;
    if (t !== null && this.placeFor.value !== 0) {
      const domain = this.hud.templates.peek()[t]?.domain ?? 0;
      const at = { nation: this.placeFor.value, x: x + 0.5, y: y + 0.5, template: t };
      this.hud.command(domain === 1 ? { kind: 'spawnFleet', ...at, free: true } : domain === 2 ? { kind: 'spawnWing', ...at } : { kind: 'spawnFormation', ...at, strength: 0 }, 'act');
      return true;
    }
    const n = this.nation.value;
    if (n === 0) return false;
    // A wing's order armed (PLAN 5.8v1): this click is its place.
    const armed = this.wingOrder.value;
    if (armed) {
      this.wingOrder.value = null;
      const at = { id: armed.wing, x: x + 0.5, y: y + 0.5, nation: n };
      this.hud.command(armed.kind === 'rebase' ? { kind: 'wingRebase', ...at } : { kind: 'wingMission', mission: armed.kind, ...at });
      return true;
    }
    // A paradrop armed (PLAN 5.8v2): the selection is dropped here.
    if (this.dropArmed.value) {
      this.dropArmed.value = false;
      this.hud.commands([...this.view.selectedFormations].sort((a, b) => a - b).map((id) => ({ kind: 'paradrop', id, x: x + 0.5, y: y + 0.5, nation: n })));
      return true;
    }
    const sel = this.view.selectedFormations;
    // The player's formation the click is on: the map's pick when given (PLAN 7.163), else the nearest within 14 px.
    const f = own ?? this.view.formationAt(sx, sy, n);
    if (f !== 0) {
      if (!shift) sel.clear();
      if (shift && sel.has(f)) sel.delete(f);
      else sel.add(f);
      this.followedWing.value = null;
      this.view.requestDraw();
      this.view.followSelection(sel.size > 0);
      this.selectedCount.value = sel.size;
      this.view.requestDraw();
      return true;
    }
    if (sel.size === 0) return false;
    const escort = this.escort();
    // The same landing clicked again is told (ROADMAP R34j): asked before the orders go.
    this.hud.tellSameLanding([...sel].sort((a, b) => a - b), x + 0.5, y + 0.5, n);
    // The click's orders go together (ROADMAP R29a, R40-B2): the sim judges them as one hour's.
    this.hud.commands([...sel].sort((a, b) => a - b).map((id) => ({ kind: 'moveFormation', id, x: x + 0.5, y: y + 0.5, nation: n, escort })));
    return true;
  }
}

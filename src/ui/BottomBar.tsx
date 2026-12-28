import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { SimDate } from '../shared/calendar';
import { ofItsTime } from '../shared/arms';
import { MAP_MODES, type MapMode } from '../shared/mapModes';
import { SPEED_LEVELS } from '../shared/speed';
import { t, type MessageKey } from './i18n';
import { usePhone, useUpright } from './usePhone';

export interface BottomBarProps {
  date: SimDate;
  /** While the historical track runs (ROADMAP R62j1): its next event that has a name, and its date, under the date. */
  trackNext?: { note: string; date: SimDate } | undefined;
  mapMode: MapMode;
  /** A map mode picked from the map button's menu. */
  onMapMode: (mode: MapMode) => void;
  speedLevel: number;
  paused: boolean;
  onTogglePause: () => void;
  onSpeed: (level: number) => void;
  /** Statistics ranking toggle (PLAN 1.31b); omitted where no stats exist. */
  showStats?: boolean;
  onToggleStats?: (() => void) | undefined;
  /** God Mode toggle (PLAN 1.32b); omitted where no stats exist. */
  godMode?: boolean;
  onToggleGod?: (() => void) | undefined;
  /** Settings toggle (PLAN 1.39a). */
  showSettings?: boolean;
  onToggleSettings?: (() => void) | undefined;
  /** Map editor toggle (PLAN 1.35). */
  showEditor?: boolean;
  onToggleEditor?: (() => void) | undefined;
  /** History log toggle (PLAN 1.34a). */
  showHistory?: boolean;
  onToggleHistory?: (() => void) | undefined;
  /** The relations graph toggle (ROADMAP R1, ADR-806). */
  showRelations?: boolean;
  onToggleRelations?: (() => void) | undefined;
  /** God Mode's map tools, a row of the bar's own while God Mode is on (PLAN 7.16b). */
  godTools?: ComponentChildren;
  /**
   * What Escape would cancel (a selection, an armed order or placing, a God tool), as a button
   * first in the bar: a touch screen has no Escape (the user's request of 2026-10-29). Null: none.
   */
  onCancel?: (() => void) | null;
  /** The phone's Diplomacy toggle (PLAN 7.175d), while a nation is played at a phone's size: lit when on. */
  diplomacy?: { on: boolean; onToggle: () => void } | null;
  /** The director's switch (ROADMAP R142): the camera goes by itself to what happens. */
  director?: { on: boolean; onToggle: () => void } | null;
}

/**
 * Every month's longest date of a year with "Paused", a line each: the room the date keeps, so
 * that the bar is as wide in any month, paused or not (PLAN 3.12Rh1).
 */
function widestDates(year: number): string {
  const lines: string[] = [];
  for (let month = 1; month <= 12; month++) lines.push(`${t('date.format', { day: 28, month: t(`month.${month}` as MessageKey), year })} · ${t('bar.paused')}`);
  return lines.join('\n');
}

/** Every speed's label, a line each: the room the speed's label keeps (ADR-763). */
function speedLabels(short = false): string {
  return SPEED_LEVELS.map((l, i) => (l === 'max' ? t(short ? 'bar.speedMaxShort' : 'bar.speedMax') : t(short ? 'bar.speedShort' : 'bar.speed', { n: i + 1 }))).join('\n');
}

/**
 * Bottom bar (PLAN 1.8), in the user's order (ADR-763): Cancel when there is something to cancel,
 * Pause/Resume, speed, God Mode, map, Statistics, History, Editor, the date, Settings. On a desk
 * (ROADMAP R94c, ADR-1086, the user's choice of ADR-1073) Pause, the speed and the date are a plate
 * of their own at the top's middle, the clock; the bar keeps the rest in that order.
 */
export function BottomBar({ date, trackNext, speedLevel, paused, onTogglePause, onSpeed, mapMode, onMapMode, showStats, onToggleStats, godMode, onToggleGod, showHistory, onToggleHistory, showRelations, onToggleRelations, showEditor, onToggleEditor, showSettings, onToggleSettings, godTools, onCancel, diplomacy, director }: BottomBarProps) {
  const isMax = SPEED_LEVELS[speedLevel] === 'max';
  const phone = usePhone();
  // A phone upright (ROADMAP R447, ADR-1373): one row, the clock, God Mode, the map and More; the rest in More's drawer.
  const upright = useUpright();
  // How far the bar's top is from the view's bottom, for what stands above it (PLAN 7.4f25): the
  // bar wraps onto rows where it is narrow.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const put = (): void => root.style.setProperty('--bar-top', `${Math.ceil(window.innerHeight - el.getBoundingClientRect().top)}px`);
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    window.addEventListener('resize', put);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', put);
      root.style.removeProperty('--bar-top');
    };
  }, []);
  // How wide the clock is, for what stands beside it at the top (ROADMAP R494): it is wider while the replay names its next
  // event under the date.
  const clock = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = clock.current;
    if (!el) return;
    const root = document.documentElement;
    const put = (): void => root.style.setProperty('--clock-w', `${Math.ceil(el.getBoundingClientRect().width)}px`);
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--clock-w');
    };
  }, [phone]);
  // The clock (ROADMAP R94c, ADR-1086): pause, the speed and the date. On a desk a plate of their own at the top's
  // middle; on a phone in the bar, in the user's order (ADR-763), where every button is in reach (PLAN 7.169).
  const speed = (
    <>
    <button type="button" class="bar-btn bar-reserve" data-testid="pause-btn" data-own-sound data-reserve={paused ? t('bar.pause') : t('bar.resume')} aria-pressed={paused} onClick={onTogglePause}>
      {paused ? t('bar.resume') : t('bar.pause')}
    </button>
    <button type="button" class="bar-btn" data-testid="speed-down" data-own-sound aria-label={t('bar.speedDown')} disabled={speedLevel === 0} onClick={() => onSpeed(speedLevel - 1)}>
      −
    </button>
    <span class="bar-speed bar-reserve" data-testid="speed-label" data-level={speedLevel} data-reserve={speedLabels(upright)} title={isMax ? t('bar.speedMax') : t('bar.speed', { n: speedLevel + 1 })}>
      {isMax ? t(upright ? 'bar.speedMaxShort' : 'bar.speedMax') : t(upright ? 'bar.speedShort' : 'bar.speed', { n: speedLevel + 1 })}
    </span>
    <button
      type="button"
      class="bar-btn"
      data-testid="speed-up"
      data-own-sound
      aria-label={t('bar.speedUp')}
      disabled={speedLevel === SPEED_LEVELS.length - 1}
      onClick={() => onSpeed(speedLevel + 1)}
    >
      +
    </button>
    </>
  );
  const trackEl = trackNext ? (
    <span class="bar-track" data-testid="track-next" title={trackLine(trackNext)}>
      {phone ? trackLineShort(trackNext) : trackLine(trackNext)}
    </span>
  ) : null;
  // Upright the date is in More's drawer (the top bar has it too) and the track's next event is a line of the bar's
  // own under its row (ROADMAP R447): the date over it there was a second row of buttons' height.
  const dateEl = (
    <span class={trackNext && !upright ? 'bar-date bar-reserve has-track' : 'bar-date bar-reserve'} data-testid="date-label" data-reserve={widestDates(date.year)}>
      <span>
        {t('date.format', { day: date.day, month: t(`month.${date.month}` as MessageKey), year: date.year })}
        {paused ? <span class="bar-paused"> · {t('bar.paused')}</span> : null}
      </span>
      {upright ? null : trackEl}
    </span>
  );
  const diplomacyBtn = diplomacy ? (
    <button type="button" class={diplomacy.on ? 'bar-btn bar-diplomacy active' : 'bar-btn bar-diplomacy'} data-testid="diplomacy-btn" aria-pressed={diplomacy.on} title={t('bar.diplomacyHint')} onClick={diplomacy.onToggle}>
      {t('bar.diplomacy')}
    </button>
  ) : null;
  const settingsBtn = onToggleSettings ? (
    <button type="button" class="bar-btn" data-testid="settings-btn" aria-pressed={showSettings} onClick={onToggleSettings}>
      {t('bar.settings')}
    </button>
  ) : null;
  // What a phone upright keeps in More's drawer: the director, Statistics, History, Relations, the Editor, Settings.
  const rest = (
    <>
      {director ? (
        // An icon, named for a reader and in its title: the bars' cover at 1600 x 900 is held (chromeCover1938, ADR-1086).
        <button type="button" class={director.on ? 'bar-btn bar-director active' : 'bar-btn bar-director'} data-testid="director-btn" aria-pressed={director.on} aria-label={t('bar.director')} title={`${t('bar.director')}: ${t('bar.directorHint')}`} onClick={director.onToggle}>
          <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true" fill="currentColor">
            <rect x="0.5" y="2.5" width="12" height="9" rx="1.5" />
            <path d="M13.5 6 L19.5 3 L19.5 11 L13.5 8 Z" />
          </svg>
        </button>
      ) : null}
      {onToggleStats ? (
        <button type="button" class="bar-btn" data-testid="stats-btn" aria-pressed={showStats} onClick={onToggleStats}>
          {t('bar.statistics')}
        </button>
      ) : null}
      {onToggleHistory ? (
        <button type="button" class="bar-btn" data-testid="history-btn" aria-pressed={showHistory} onClick={onToggleHistory}>
          {t('bar.history')}
        </button>
      ) : null}
      {onToggleRelations ? (
        <button type="button" class="bar-btn" data-testid="relations-btn" aria-pressed={showRelations} onClick={onToggleRelations}>
          {t('bar.relations')}
        </button>
      ) : null}
      {onToggleEditor ? (
        <button type="button" class="bar-btn" data-testid="editor-btn" aria-pressed={showEditor} onClick={onToggleEditor}>
          {t('bar.editor')}
        </button>
      ) : null}
      {upright ? settingsBtn : null}
    </>
  );
  return (
    <>
      {phone ? null : (
        <div class="topclock" data-testid="topclock" ref={clock}>
          {speed}
          {dateEl}
        </div>
      )}
    <footer class={godTools ? 'bottombar with-god' : 'bottombar'} data-testid="bottombar" ref={bar}>
      {godTools}
      {onCancel ? (
        <button type="button" class="bar-btn bar-cancel" data-testid="cancel-btn" title={t('bar.cancelHint')} aria-label={t('bar.cancel')} onClick={onCancel}>
          {upright ? '✕' : t('bar.cancel')}
        </button>
      ) : null}
      {upright ? null : diplomacyBtn}
      {phone ? speed : null}
      {onToggleGod ? (
        <button type="button" class={godMode ? 'bar-btn bar-god active' : 'bar-btn bar-god'} data-testid="god-btn" aria-pressed={godMode} aria-label={t('bar.god')} onClick={onToggleGod}>
          {upright ? t('bar.godShort') : t('bar.god')}
        </button>
      ) : null}
      <MapModeMenu mode={mapMode} onMode={onMapMode} short={upright} />
      {upright ? (
        <MoreDrawer lit={(diplomacy?.on ?? false) || (director?.on ?? false) || !!showHistory || !!showRelations || !!showEditor || !!showSettings}>
          {diplomacyBtn}
          {rest}
          {dateEl}
        </MoreDrawer>
      ) : (
        rest
      )}
      {upright ? (
        trackEl
      ) : phone ? (
        // On its side the date and Settings go to the bar's second row together (R483): alone on it, Settings stood there or
        // not by how long the map mode's name was.
        <span class="bar-tail">
          {dateEl}
          {settingsBtn}
        </span>
      ) : (
        settingsBtn
      )}
    </footer>
    </>
  );
}

/** The track's next event under the date (ROADMAP R62j1): "Next, 12 March 1938: The Anschluss". */
function trackLine({ note, date }: { note: string; date: SimDate }): string {
  return t('bar.trackNext', { date: t('date.format', { day: date.day, month: t(`month.${date.month}` as MessageKey), year: date.year }), note });
}

/**
 * On a phone (R70b; critic run 64, R64-N1: at 11 px in 150 px "Next, 12 March 1938: The An…"): "12 Mar 1938: The
 * Anschluss", on two rows of the bar's (style.css); whole in the tooltip as before.
 */
function trackLineShort({ note, date }: { note: string; date: SimDate }): string {
  return t('bar.trackNextShort', { date: t('date.format', { day: date.day, month: t(`monthShort.${date.month}` as MessageKey), year: date.year }), note });
}

/** The key of each map mode, by its place in MAP_MODES (`game.tsx`'s MODE_KEYS: 1 to 9, then 0). */
const modeKey = (i: number): string | null => (i < 10 ? String((i + 1) % 10) : null);

/**
 * The map button and its menu (the user's request of 2026-10-29, in place of a button that went
 * to the next mode): the button opens a list of every map mode above it, the current one ticked,
 * each with its number key; a pick switches to it and closes the list, as do Escape, the button
 * again and a press anywhere else.
 *
 * The list is drawn in the UI layer, not in the bar (PLAN 7.159, critic run 19's R19-B1): on a
 * phone the bar scrolls sideways, and a list inside it was cut off by it, no option in reach. It
 * stands above the button, kept inside the view; a scroll of the bar or a resize closes it.
 */
function MapModeMenu({ mode, onMode, short = false }: { mode: MapMode; onMode: (mode: MapMode) => void; short?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => {
      const at = e.target as Node;
      if (!root.current?.contains(at) && !menu.current?.contains(at)) setOpen(false);
    };
    // Escape closes the list first, before the game's Escape (the selection, the panels).
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    // The list stands where the button was: a scroll that moves the button (the bar's, on a
    // phone), or a resize, closes it. A panel's own scroll leaves it open.
    const moved = (e: Event): void => {
      const at = e.target;
      if (at instanceof Node && btn.current && at.contains(btn.current)) setOpen(false);
    };
    const resized = (): void => setOpen(false);
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('scroll', moved, true);
    window.addEventListener('resize', resized);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('scroll', moved, true);
      window.removeEventListener('resize', resized);
    };
  }, [open]);
  // Above the button, its left edge at the button's, moved left as far as the view's edge needs.
  useLayoutEffect(() => {
    const b = btn.current;
    const m = menu.current;
    if (!open || !b || !m) return;
    const r = b.getBoundingClientRect();
    const edge = 4;
    m.style.bottom = `${window.innerHeight - r.top + 8}px`;
    m.style.maxHeight = `${Math.max(0, r.top - 8 - edge)}px`;
    m.style.left = `${Math.max(edge, Math.min(r.left, window.innerWidth - m.offsetWidth - edge))}px`;
  }, [open]);
  const host = typeof document === 'undefined' ? null : (document.getElementById('ui') ?? document.body);
  return (
    <span class="mapmode-wrap" ref={root}>
      <button ref={btn} type="button" class="bar-btn" data-testid="mapmode-btn" data-mode={mode} aria-haspopup="menu" aria-expanded={open} aria-label={t('bar.mapMode', { mode: t(`mapMode.${mode}` as MessageKey) })} onClick={() => setOpen(!open)}>
        {short ? t('bar.mapShort') : t('bar.mapMode', { mode: t(`mapMode.${mode}` as MessageKey) })}
      </button>
      {open && host
        ? createPortal(
            <div class="mapmode-menu" role="menu" data-testid="mapmode-menu" ref={menu}>
              {MAP_MODES.filter(ofItsTime).map((m, i) => (
                <button
                  type="button"
                  key={m}
                  role="menuitemradio"
                  aria-checked={m === mode}
                  class={m === mode ? 'mapmode-opt current' : 'mapmode-opt'}
                  data-testid={`mapmode-opt-${m}`}
                  onClick={() => {
                    onMode(m);
                    setOpen(false);
                  }}
                >
                  <span class="mapmode-tick">{m === mode ? '✓' : ''}</span>
                  <span class="mapmode-name">{t(`mapMode.${m}` as MessageKey)}</span>
                  {modeKey(i) !== null ? <kbd class="mapmode-key">{modeKey(i)}</kbd> : <span />}
                </button>
              ))}
            </div>,
            host,
          )
        : null}
    </span>
  );
}

/**
 * More (ROADMAP R447, ADR-1373): on a phone upright the bar's other buttons, in a drawer above it. Drawn in the UI
 * layer as the map's menu is (PLAN 7.159), so the bar is no taller for it and what stands on the bar does not move.
 * It stays open while its buttons are tapped (a panel opened from it is closed by the same button); More again,
 * Escape or a press anywhere else closes it. More is lit while anything in the drawer is on.
 */
function MoreDrawer({ lit, children }: { lit: boolean; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => {
      const at = e.target as Node;
      if (!btn.current?.contains(at) && !drawer.current?.contains(at)) setOpen(false);
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [open]);
  // On the bar's top, across the view: the bar's top moves with God Mode's tools and a second row.
  useLayoutEffect(() => {
    const b = btn.current;
    const d = drawer.current;
    if (!open || !b || !d) return;
    const put = (): void => {
      const bar = b.closest('.bottombar') ?? b;
      d.style.bottom = `${window.innerHeight - bar.getBoundingClientRect().top + 4}px`;
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(b.closest('.bottombar') ?? b);
    window.addEventListener('resize', put);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', put);
    };
  }, [open]);
  const host = typeof document === 'undefined' ? null : (document.getElementById('ui') ?? document.body);
  return (
    <>
      <button ref={btn} type="button" class={lit || open ? 'bar-btn bar-more active' : 'bar-btn bar-more'} data-testid="more-btn" data-lit={lit ? '1' : '0'} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t('bar.more')}
      </button>
      {open && host
        ? createPortal(
            <div class="bar-drawer" role="group" aria-label={t('bar.more')} data-testid="bar-drawer" ref={drawer}>
              {children}
            </div>,
            host,
          )
        : null}
    </>
  );
}

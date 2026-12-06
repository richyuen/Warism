/**
 * Player settings (PLAN 1.39a), persisted in localStorage: UI size (the root font size; the UI
 * is laid out in rem), unit size (formation markers), and the sound's volume and mute
 * (PLAN 3.12d), and the units' look (countryballs or classic, PLAN 7.174). Speed and pause persist in the HUD (PLAN 1.8). Screenshots: F2 or the settings panel saves the map, with names and flags, as PNG.
 */
import { signal } from '@preact/signals';
import { parseUnitLook, type UnitLook } from '../shared/unitLooks';
import type { MapView } from './MapView';
import type { Sound } from './sound';

export const UI_SCALES = [0.85, 1, 1.15, 1.3] as const;
/**
 * The narrowest view the game is laid out for, in rem: the bottom bar's one line at its widest
 * map mode (62.98 rem in English) and 0.5 rem each side (PLAN 3.12Rh4, ADR-220).
 */
export const LEAST_VIEW_REM = 64;
export const UNIT_SCALES = [0.5, 0.75, 1, 1.5, 2] as const;
const KEY_UI = 'warsim.uiScale';
export const VOLUMES = [0.25, 0.5, 0.75, 1] as const;
const KEY_UNIT = 'warsim.unitScale';
const KEY_VOLUME = 'warsim.volume';
const KEY_MUTED = 'warsim.muted';
const KEY_UI_SOUNDS = 'warsim.uiSounds';
const KEY_BATTLE_SOUNDS = 'warsim.battleSounds';
/** '1' when the music plays (ROADMAP R297, ADR-1220: off by default), and its own volume. */
const KEY_MUSIC = 'warsim.music';
const KEY_MUSIC_VOLUME = 'warsim.musicVolume';
/** '0' when a nuclear strike does not pause the game (PLAN 6.6a); it does by default. */
const KEY_NUKE_PAUSE = 'warsim.nukePause';
/** '0' when a player's order over the sea goes without an escort (ROADMAP R17d); it has one by default. */
const KEY_ESCORT = 'warsim.escort';
/** 'balls' or 'classic' (PLAN 7.174, ADR-777); anything else is the default (`DEFAULT_UNIT_LOOK`). */
export const KEY_UNIT_LOOK = 'warsim.unitLook';

function load(key: string, allowed: readonly number[], fallback: number): number {
  try {
    const v = Number(localStorage.getItem(key));
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function loadText(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function loadFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function store(key: string, v: number | string): void {
  try {
    localStorage.setItem(key, String(v));
  } catch {
    /* storage unavailable: the setting just does not persist */
  }
}

/** The UI sizes a view of this width is laid out for; the smallest where it is narrower than every one's. */
export function offeredUiScales(viewWidth: number): readonly number[] {
  const fit = UI_SCALES.filter((s) => LEAST_VIEW_REM * 16 * s <= viewWidth);
  return fit.length > 0 ? fit : [UI_SCALES[0]];
}

/** The size in use: the largest offered that is no larger than the one chosen. */
export function appliedUiScale(chosen: number, viewWidth: number): number {
  const offered = offeredUiScales(viewWidth);
  return offered.filter((s) => s <= chosen).at(-1) ?? offered[0]!;
}

/** The persisted UI size where no game runs (the title screen, PLAN 1.43). */
export function applyUiScale(): void {
  document.documentElement.style.fontSize = `${16 * load(KEY_UI, UI_SCALES, 1)}px`;
}

export class Settings {
  /** The size chosen: kept when the view is too narrow for it, and in use again in a wider one. */
  readonly uiScale = signal(load(KEY_UI, UI_SCALES, 1));
  /** The sizes the view is wide enough for, and the one in use (PLAN 3.12Rh4). */
  readonly uiOffered = signal(offeredUiScales(window.innerWidth));
  readonly uiApplied = signal(appliedUiScale(this.uiScale.value, window.innerWidth));
  readonly unitScale = signal(load(KEY_UNIT, UNIT_SCALES, 1));
  readonly volume = signal(load(KEY_VOLUME, VOLUMES, 0.5));
  readonly muted = signal(loadFlag(KEY_MUTED));
  /** The interface's sounds: a press, a selection, an order, a refusal (ROADMAP R292b). */
  readonly uiSounds = signal(loadText(KEY_UI_SOUNDS) !== '0');
  /** The battles in view heard (ROADMAP R292c). */
  readonly battleSounds = signal(loadText(KEY_BATTLE_SOUNDS) !== '0');
  /** The music (ROADMAP R297): on unless turned off (R298, the user's: it was off at first in R297), and its volume, full at
   * first: under the sound's own (50 % at first). It sounds only after the first press, as every sound. */
  readonly music = signal(loadText(KEY_MUSIC) !== '0');
  readonly musicVolume = signal(load(KEY_MUSIC_VOLUME, VOLUMES, 1));
  /** A nuclear strike pauses the game (PLAN 6.6a). */
  readonly nukePause = signal(loadText(KEY_NUKE_PAUSE) !== '0');
  /** A player's order over the sea takes a warfleet to escort its transports (ROADMAP R17d). */
  readonly escort = signal(loadText(KEY_ESCORT) !== '0');
  /** How units are drawn (PLAN 7.174): countryballs or classic. */
  readonly unitLook = signal<UnitLook>(parseUnitLook(loadText(KEY_UNIT_LOOK)));

  constructor(
    private readonly view: MapView | null,
    private readonly sound: Sound | null = null,
  ) {
    this.apply();
    window.addEventListener('resize', () => this.apply());
  }

  setUiScale(v: number): void {
    this.uiScale.value = v;
    store(KEY_UI, v);
    this.apply();
  }

  setUnitScale(v: number): void {
    this.unitScale.value = v;
    store(KEY_UNIT, v);
    this.apply();
  }

  /** The volume, and a cue at it: the player hears what was chosen. */
  setVolume(v: number): void {
    this.volume.value = v;
    store(KEY_VOLUME, v);
    this.apply();
    this.sound?.play('peace');
  }

  setMuted(v: boolean): void {
    this.muted.value = v;
    store(KEY_MUTED, v ? '1' : '0');
    this.apply();
  }

  setUiSounds(v: boolean): void {
    this.uiSounds.value = v;
    store(KEY_UI_SOUNDS, v ? '1' : '0');
    this.apply();
  }

  setBattleSounds(v: boolean): void {
    this.battleSounds.value = v;
    store(KEY_BATTLE_SOUNDS, v ? '1' : '0');
    this.apply();
  }

  setMusic(v: boolean): void {
    this.music.value = v;
    store(KEY_MUSIC, v ? '1' : '0');
    this.apply();
  }

  /** The music's volume: the music itself is what the player hears of it. */
  setMusicVolume(v: number): void {
    this.musicVolume.value = v;
    store(KEY_MUSIC_VOLUME, v);
    this.apply();
  }

  setNukePause(v: boolean): void {
    this.nukePause.value = v;
    store(KEY_NUKE_PAUSE, v ? '1' : '0');
  }

  setEscort(v: boolean): void {
    this.escort.value = v;
    store(KEY_ESCORT, v ? '1' : '0');
  }

  setUnitLook(v: UnitLook): void {
    this.unitLook.value = v;
    store(KEY_UNIT_LOOK, v);
    this.apply();
  }

  private apply(): void {
    this.uiOffered.value = offeredUiScales(window.innerWidth);
    this.uiApplied.value = appliedUiScale(this.uiScale.value, window.innerWidth);
    document.documentElement.style.fontSize = `${16 * this.uiApplied.value}px`;
    if (this.sound) {
      this.sound.volume = this.volume.value;
      this.sound.muted = this.muted.value;
      this.sound.uiOn = this.uiSounds.value;
      this.sound.battleOn = this.battleSounds.value;
      this.sound.musicVolume = this.musicVolume.value;
      if (this.sound.musicOn !== this.music.value) this.sound.musicOn = this.music.value;
    }
    if (this.view) {
      this.view.unitScale = this.unitScale.value;
      this.view.unitLook = this.unitLook.value;
      this.view.requestDraw();
    }
  }
}

/**
 * The map as a PNG: the WebGL map and its overlays (city and nation names, flags) composed at
 * device resolution (the names'). Draws first, in the same task, so the WebGL buffer is still valid.
 */
export function captureMap(view: MapView): Promise<Blob> {
  view.draw();
  const map = document.getElementById('map') as HTMLCanvasElement;
  // At the names' resolution: a touch screen's map is drawn at fewer px than its names (ADR-1152), and is stretched to them.
  const overlays = [...document.querySelectorAll<HTMLCanvasElement>('canvas.map-labels')];
  const out = document.createElement('canvas');
  out.width = Math.max(map.width, ...overlays.map((o) => o.width));
  out.height = Math.max(map.height, ...overlays.map((o) => o.height));
  const ctx = out.getContext('2d')!;
  ctx.drawImage(map, 0, 0, out.width, out.height);
  for (const o of overlays) ctx.drawImage(o, 0, 0, out.width, out.height);
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('screenshot failed'))), 'image/png'));
}

export async function saveScreenshot(view: MapView, dateLabel: string): Promise<void> {
  const blob = await captureMap(view);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `warism-${dateLabel}.png`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

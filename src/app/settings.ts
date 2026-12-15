/**
 * Player settings (PLAN 1.39a), persisted in localStorage: UI size (the root font size; the UI
 * is laid out in rem), unit size (formation markers), the main, sounds' and music's volumes
 * (PLAN 3.12d, R307), and the units' look (countryballs or classic, PLAN 7.174). Speed and pause persist in the HUD (PLAN 1.8). Screenshots: F2 or the settings panel saves the map, with names and flags, as PNG.
 */
import { signal } from '@preact/signals';
import { VOLUME_DEFAULT } from '../shared/sound';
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
/** The volumes offered: 0 is off (R307, the user's: no mute, no "Music" switch, a 0 % instead). */
export const VOLUMES = [0, 0.25, 0.5, 0.75, 1] as const;
const KEY_UNIT = 'warsim.unitScale';
/** The main volume (R307: what was the sound's volume, over everything), and the sounds' own under it. */
const KEY_VOLUME = 'warsim.volume';
const KEY_SOUND_VOLUME = 'warsim.soundVolume';
/** Kept by a game before R307: muted ('1') is read as the main volume at 0, once. */
const KEY_MUTED = 'warsim.muted';
/** '0' when the news's cues are not heard (R307). */
const KEY_CUES = 'warsim.cues';
const KEY_UI_SOUNDS = 'warsim.uiSounds';
const KEY_BATTLE_SOUNDS = 'warsim.battleSounds';
/** Kept before R307: '0' when the music was turned off, read as its volume at 0, once. And its own volume. */
const KEY_MUSIC = 'warsim.music';
const KEY_MUSIC_VOLUME = 'warsim.musicVolume';
/** '0' when a nuclear strike does not pause the game (PLAN 6.6a); it does by default. */
const KEY_NUKE_PAUSE = 'warsim.nukePause';
/** '0' when a player's order over the sea goes without an escort (ROADMAP R17d); it has one by default. */
const KEY_ESCORT = 'warsim.escort';
/** '0' when a fleet of the player's meeting the enemy does not pause the game (ADR-1295); it does by default. */
const KEY_SEA_PAUSE = 'warsim.seaPause';
/** 'balls' or 'classic' (PLAN 7.174, ADR-777); anything else is the default (`DEFAULT_UNIT_LOOK`). */
export const KEY_UNIT_LOOK = 'warsim.unitLook';

function load(key: string, allowed: readonly number[], fallback: number): number {
  try {
    // Nothing kept is the default: `Number(null)` is 0, a volume offered since R307.
    const kept = localStorage.getItem(key);
    const v = Number(kept);
    return kept !== null && kept !== '' && allowed.includes(v) ? v : fallback;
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

/**
 * R307: a setting kept before, read once into what replaced it: a mute ('1') is the main volume at 0, the music turned off
 * ('0') its volume at 0. The old key is then gone.
 */
function migrate(old: string, was: string, key: string): void {
  try {
    if (localStorage.getItem(old) === was) localStorage.setItem(key, '0');
    localStorage.removeItem(old);
  } catch {
    /* storage unavailable */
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
/** The main volume as stored: the default, or what the old mute switch said. The settings' and the title's music's (R321b). */
export function loadVolume(): number {
  migrate(KEY_MUTED, '1', KEY_VOLUME);
  return load(KEY_VOLUME, VOLUMES, VOLUME_DEFAULT);
}

/** The music's volume as stored: full, or 0 where the old music switch was off. */
export function loadMusicVolume(): number {
  migrate(KEY_MUSIC, '0', KEY_MUSIC_VOLUME);
  return load(KEY_MUSIC_VOLUME, VOLUMES, 1);
}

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
  /** The main volume, over the sounds and the music (R307); 0 is silence. */
  readonly volume = signal(loadVolume());
  /** The sounds' volume under it (R307): the news's cues, the interface and the battles; 0, none. */
  readonly soundVolume = signal(load(KEY_SOUND_VOLUME, VOLUMES, 1));
  /** The news's cues heard (R307, the user's: to hear the music alone). */
  readonly cues = signal(loadText(KEY_CUES) !== '0');
  /** The interface's sounds: a press, a selection, an order, a refusal (ROADMAP R292b). */
  readonly uiSounds = signal(loadText(KEY_UI_SOUNDS) !== '0');
  /** The battles in view heard (ROADMAP R292c). */
  readonly battleSounds = signal(loadText(KEY_BATTLE_SOUNDS) !== '0');
  /** The music's volume (ROADMAP R297), full at first, under the main volume (50 % at first); 0 is off (R307: the switch of
   * R297 is gone). It sounds only after the first press, as every sound. */
  readonly musicVolume = signal(loadMusicVolume());
  /** A nuclear strike pauses the game (PLAN 6.6a). */
  readonly nukePause = signal(loadText(KEY_NUKE_PAUSE) !== '0');
  /** A player's order over the sea takes a warfleet to escort its transports (ROADMAP R17d). */
  readonly escort = signal(loadText(KEY_ESCORT) !== '0');
  /** A fleet of the player's newly in a sea battle pauses the game (ADR-1295). */
  readonly seaPause = signal(loadText(KEY_SEA_PAUSE) !== '0');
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

  /** The main volume, and a cue at it: the player hears what was chosen (the music, if that is all that is heard). */
  setVolume(v: number): void {
    this.volume.value = v;
    store(KEY_VOLUME, v);
    this.apply();
    this.sound?.play('peace');
  }

  /** The sounds' volume, and a cue at it (R307). */
  setSoundVolume(v: number): void {
    this.soundVolume.value = v;
    store(KEY_SOUND_VOLUME, v);
    this.apply();
    this.sound?.play('peace');
  }

  setCues(v: boolean): void {
    this.cues.value = v;
    store(KEY_CUES, v ? '1' : '0');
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

  setSeaPause(v: boolean): void {
    this.seaPause.value = v;
    store(KEY_SEA_PAUSE, v ? '1' : '0');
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
      this.sound.muted = this.volume.value === 0;
      this.sound.soundVolume = this.soundVolume.value;
      this.sound.cuesOn = this.cues.value;
      this.sound.uiOn = this.uiSounds.value;
      this.sound.battleOn = this.battleSounds.value;
      this.sound.musicVolume = this.musicVolume.value;
      if (this.sound.musicOn !== this.musicVolume.value > 0) this.sound.musicOn = this.musicVolume.value > 0;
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
  // At the names' resolution: the largest canvas; on a touch screen the map and the names are both at most 2 px per CSS px
  // (ADR-1152, ADR-1243), and a smaller one is stretched to the larger.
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

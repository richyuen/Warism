/**
 * The battle's sound (ADR-1289): every sound is made here with the Web Audio API, of oscillators and of noise; the
 * page loads no audio. A shot, a shell, a burst, a ball knocked out, the wings overhead, a bugle for the reserve, a
 * bell for the town and a few notes at the end, each where it is on the screen (to the left or right, fainter far
 * off), over a bed of wind and of rain by the weather.
 *
 * A browser lets a page sound only after a press, so the context is made at the first press or key (a battle of the
 * game's has had the press that opened it, and tries at once); what is asked for before is not heard and not kept.
 * How loud: the game's own main and sounds' volumes, as its settings keep them, and this page's switch.
 */
import { volumeGain, VOLUME_DEFAULT } from '../../shared/sound';
import type { Weather } from './rules';

export type SoundKind = 'rifle' | 'volley' | 'cannon' | 'sabres' | 'heavy' | 'gun' | 'burst' | 'ping' | 'out' | 'air' | 'bugle' | 'broke' | 'town' | 'won' | 'lost' | 'order' | 'stamp';
export const SOUND_KINDS: readonly SoundKind[] = ['volley', 'cannon', 'sabres', 'rifle', 'heavy', 'gun', 'burst', 'ping', 'out', 'air', 'bugle', 'broke', 'town', 'won', 'lost', 'order', 'stamp'];

/** The least seconds between two of a kind: a volley of forty rifles is a rattle, not forty clicks at once. */
export const GAP: Readonly<Record<SoundKind, number>> = {
  volley: 0.09, cannon: 0.14, sabres: 0.25, rifle: 0.045, heavy: 0.07, gun: 0.12, burst: 0.1, ping: 0.15, out: 0.2, air: 1.5, bugle: 1, broke: 1, town: 1, won: 1, lost: 1, order: 0.06, stamp: 0.5,
};
/** The most voices begun in any second, whatever their kinds: the clock at its fourth speed asks for four times as many. */
export const VOICES_A_SECOND = 18;
/** The kinds that are heard whatever else sounds: there is one of each, and it tells something. */
const TELLS: ReadonlySet<SoundKind> = new Set(['out', 'air', 'bugle', 'broke', 'town', 'won', 'lost', 'stamp']);

/** Which of the sounds asked for are made: each kind no closer than its gap, and no more than the second's share. */
export class Pace {
  private readonly last = new Map<SoundKind, number>();
  private readonly begun: number[] = [];

  allow(kind: SoundKind, now: number): boolean {
    const was = this.last.get(kind);
    if (was !== undefined && now - was < GAP[kind] && now >= was) return false;
    while (this.begun.length > 0 && (now - this.begun[0]! >= 1 || now < this.begun[0]!)) this.begun.shift();
    if (this.begun.length >= VOICES_A_SECOND && !TELLS.has(kind)) return false;
    this.last.set(kind, now);
    this.begun.push(now);
    return true;
  }
}

/** Where a sound is heard from: −1 (left) to 1, and how loud for its distance (1 near, never under `FAR_GAIN`). */
export interface Heard {
  pan: number;
  gain: number;
}
export const PAN_MOST = 0.8;
export const FAR_GAIN = 0.3;
/** A thing this far from the camera (the page's units) is heard at its full. */
export const NEAR = 9;
/** From where it is on the screen (`x` −1 at the left edge to 1 at the right) and how far it is from the camera. */
export function hearAt(x: number, distance: number): Heard {
  const pan = Number.isFinite(x) ? Math.max(-PAN_MOST, Math.min(PAN_MOST, x * PAN_MOST)) : 0;
  const gain = distance > NEAR ? Math.max(FAR_GAIN, NEAR / distance) : 1;
  return { pan, gain: Number.isFinite(gain) ? gain : FAR_GAIN };
}
export const HERE: Heard = { pan: 0, gain: 1 };

/** The bed under the battle: the wind's and the rain's gain. */
export function bedOf(weather: Weather, night: boolean): { wind: number; rain: number } {
  const wind = weather === 'snow' ? 0.07 : weather === 'rain' ? 0.045 : weather === 'fog' ? 0.012 : weather === 'heat' ? 0.015 : 0.03;
  return { wind: night ? wind * 0.7 : wind, rain: weather === 'rain' ? 0.06 : 0 };
}

/** The game's main and sounds' volumes and its battles' switch, where its settings keep them (`src/app/settings.ts`). */
const KEY_VOLUME = 'warsim.volume';
const KEY_SOUND_VOLUME = 'warsim.soundVolume';
const KEY_BATTLE_SOUNDS = 'warsim.battleSounds';
/** This page's own switch: '0' when the battle is not to be heard. */
export const KEY_ON = 'warsim.diorama.sound';

type Kept = Pick<Storage, 'getItem'>;
const kept = (store: Kept | null, key: string): string | null => {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
};
const volumeKept = (store: Kept | null, key: string, fallback: number): number => {
  const text = kept(store, key);
  const v = Number(text);
  return text !== null && text !== '' && v >= 0 && v <= 1 ? v : fallback;
};
/** How loud the game's settings say a battle is: 0 where its battles are not heard. */
export function gameVolume(store: Kept | null): number {
  if (kept(store, KEY_BATTLE_SOUNDS) === '0') return 0;
  return volumeGain(volumeKept(store, KEY_VOLUME, VOLUME_DEFAULT)) * volumeKept(store, KEY_SOUND_VOLUME, 1);
}
export const soundOn = (store: Kept | null): boolean => kept(store, KEY_ON) !== '0';

/** What of an audio context the sound needs: a page's `AudioContext`, or a test's own. */
export type SoundContext = Pick<BaseAudioContext, 'currentTime' | 'destination' | 'sampleRate' | 'createGain' | 'createOscillator' | 'createBiquadFilter' | 'createBufferSource' | 'createBuffer' | 'createDynamicsCompressor' | 'createStereoPanner'> & {
  readonly state: AudioContextState;
  resume?: () => Promise<void>;
  suspend?: () => Promise<void>;
};

/** The whole of the sound into the compressor at the default volume: several voices sound at once. */
export const MASTER = 0.5;
const NOISE_SECONDS = 2;
const A4 = 440;
const note = (semitones: number): number => A4 * Math.pow(2, semitones / 12);

export class DioramaSound {
  private ctx: SoundContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  /** Put to sleep as it was made (`prepare`), until `unlock`. */
  private asleep: Promise<void> | null = null;
  private wind: GainNode | null = null;
  private rain: GainNode | null = null;
  private readonly pace = new Pace();
  private bed = { wind: 0, rain: 0 };
  private volume: number;
  private on: boolean;
  private hidden = false;
  /** The sounds made, by kind (tests, and the page's debug state). */
  readonly made: Record<SoundKind, number> = { volley: 0, cannon: 0, sabres: 0, rifle: 0, heavy: 0, gun: 0, burst: 0, ping: 0, out: 0, air: 0, bugle: 0, broke: 0, town: 0, won: 0, lost: 0, order: 0, stamp: 0 };

  constructor(
    private readonly make: () => SoundContext | null,
    store: Kept | null = null,
  ) {
    this.volume = gameVolume(store);
    this.on = soundOn(store);
  }

  get isOn(): boolean {
    return this.on;
  }
  get state(): AudioContextState | 'none' {
    return this.ctx?.state ?? 'none';
  }

  /** The context made before it is heard, and asleep: the browser's first takes most of a second, and holds the page (ROADMAP R396). */
  prepare(): void {
    if (this.ctx !== null) return;
    this.open();
    this.asleep = this.ctx === null ? null : ((this.ctx as SoundContext).suspend?.().catch(() => undefined) ?? null);
  }

  /** At a press or a key: the context is made, or woken. */
  unlock(): void {
    this.open();
    const wake = (): void => {
      if (this.ctx !== null && this.ctx.state === 'suspended') void this.ctx.resume?.().catch(() => undefined);
    };
    wake();
    // Still on its way to sleep: woken when it is there.
    if (this.asleep !== null) void this.asleep.then(wake);
    this.asleep = null;
  }

  private open(): void {
    if (this.ctx === null) {
      try {
        this.ctx = this.make();
      } catch {
        this.ctx = null;
      }
      if (this.ctx !== null) this.build(this.ctx);
    }
  }

  setOn(on: boolean): void {
    this.on = on;
    this.level();
  }

  /** The page put away (a tab behind another): nothing sounds from it, the bed neither, until it is back. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.level();
  }

  /** The bed of a battle's weather; it comes and goes over a second. */
  setBed(weather: Weather, night: boolean): void {
    this.bed = bedOf(weather, night);
    this.level();
  }

  private level(): void {
    const ctx = this.ctx;
    if (ctx === null) return;
    const t = ctx.currentTime;
    this.master?.gain.setTargetAtTime(this.on && !this.hidden ? MASTER * this.volume : 0, t, 0.05);
    this.wind?.gain.setTargetAtTime(this.bed.wind, t, 0.4);
    this.rain?.gain.setTargetAtTime(this.bed.rain, t, 0.4);
  }

  private build(ctx: SoundContext): void {
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -14;
    out.ratio.value = 6;
    out.attack.value = 0.003;
    out.release.value = 0.2;
    out.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(out);
    // White noise, made once: the same every time (a chance of the page's own is not needed).
    const n = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    let s = 0x2545f491;
    for (let i = 0; i < n; i++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      data[i] = ((s >>> 0) / 0xffffffff) * 2 - 1;
    }
    const loop = (type: BiquadFilterType, hz: number): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f);
      f.connect(g);
      g.connect(this.master!);
      src.start();
      return g;
    };
    this.wind = loop('lowpass', 420);
    this.rain = loop('highpass', 2600);
    this.level();
  }

  /**
   * A sound of a kind, heard from where it is. `now`: the page's seconds, for the pace. `vary`: a whole number of the
   * thing's own (which ball), so that two rifles are not one sound twice.
   */
  play(kind: SoundKind, heard: Heard = HERE, now = 0, vary = 0): boolean {
    const ctx = this.ctx;
    if (ctx === null || this.master === null || !this.on || this.hidden || this.volume <= 0 || ctx.state !== 'running') return false;
    if (!this.pace.allow(kind, now)) return false;
    this.made[kind]++;
    const pan = ctx.createStereoPanner();
    pan.pan.value = heard.pan;
    const level = ctx.createGain();
    level.gain.value = heard.gain;
    level.connect(pan);
    pan.connect(this.master);
    const t = ctx.currentTime + 0.005;
    const v = ((vary * 2654435761) >>> 0) / 0xffffffff;
    const tone = (type: OscillatorType, f0: number, f1: number, at: number, seconds: number, gain: number, attack = 0.004): void => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, at);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + seconds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(gain, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      o.connect(g);
      g.connect(level);
      o.start(at);
      o.stop(at + seconds + 0.02);
    };
    const hiss = (type: BiquadFilterType, f0: number, f1: number, at: number, seconds: number, gain: number, q = 0.8): void => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, at);
      if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, at + seconds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(gain, at + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      src.connect(f);
      f.connect(g);
      g.connect(level);
      // One longer than the noise goes round it.
      src.loop = seconds > NOISE_SECONDS - 0.2;
      src.start(at, v * Math.max(0, NOISE_SECONDS - seconds - 0.1));
      src.stop(at + seconds + 0.02);
    };
    const tune = (type: OscillatorType, notes: readonly number[], each: number, gain: number, last = each): void => {
      notes.forEach((n, i) => tone(type, note(n), note(n), t + i * each, i === notes.length - 1 ? last : each * 1.1, gain, 0.012));
    };
    switch (kind) {
      case 'rifle':
        hiss('bandpass', 1500 + v * 900, 900, t, 0.07, 0.7, 1.4);
        break;
      case 'volley':
        // A line's muskets, not together: a ripple of them along it, deeper than a rifle and longer.
        for (let i = 0; i < 5; i++) hiss('bandpass', 950 + ((v * 7 + i * 0.37) % 1) * 500, 420, t + i * 0.028 + ((v * 3 + i * 0.61) % 1) * 0.02, 0.13, 0.34, 0.9);
        hiss('lowpass', 700, 200, t, 0.3, 0.3);
        break;
      case 'cannon':
        // A bronze piece: a blow, and its roll over the country.
        tone('sine', 88 + v * 16, 38, t, 0.42, 0.85, 0.003);
        hiss('lowpass', 1300, 260, t, 0.16, 0.6);
        hiss('lowpass', 320, 110, t + 0.08, 0.8, 0.26);
        break;
      case 'sabres':
        // Horse at close quarters: hooves, and steel on steel.
        for (let i = 0; i < 4; i++) tone('sine', 120 + 20 * (i % 2), 62, t + i * 0.085, 0.07, 0.3, 0.003);
        tone('triangle', 2700 + v * 500, 2500, t + 0.1, 0.2, 0.13, 0.002);
        tone('triangle', 3500 + v * 400, 3300, t + 0.23, 0.17, 0.1, 0.002);
        break;
      case 'heavy':
        hiss('lowpass', 1400, 500, t, 0.13, 0.4);
        tone('sine', 150 + v * 30, 60, t, 0.11, 0.4);
        break;
      case 'gun':
        tone('sine', 95 + v * 20, 34, t, 0.5, 0.9);
        hiss('lowpass', 900, 180, t, 0.45, 0.5);
        break;
      case 'burst':
        hiss('lowpass', 1100, 140, t, 0.6, 0.6);
        tone('sine', 70 + v * 15, 30, t, 0.5, 0.7);
        break;
      case 'ping':
        tone('triangle', 2100 + v * 600, 3300, t, 0.16, 0.3, 0.002);
        break;
      case 'out':
        // A countryball knocked out: down a slide, and a pop.
        tone('sine', 640, 150, t, 0.34, 0.35, 0.01);
        hiss('bandpass', 900, 900, t + 0.34, 0.06, 0.3, 3);
        break;
      case 'air':
        tone('sawtooth', 118, 84, t, 2.6, 0.32, 0.9);
        tone('sawtooth', 121, 86, t, 2.6, 0.24, 0.9);
        hiss('lowpass', 500, 300, t, 2.6, 0.12);
        break;
      case 'bugle':
        tune('triangle', [-2, 3, 7, 10], 0.13, 0.42, 0.4);
        break;
      case 'broke':
        tune('triangle', [-5, -9, -12], 0.22, 0.4, 0.5);
        break;
      case 'town':
        tone('sine', 660, 660, t, 1.4, 0.3, 0.003);
        tone('sine', 1320, 1320, t, 0.9, 0.12, 0.003);
        tone('sine', 1985, 1985, t, 0.5, 0.06, 0.003);
        break;
      case 'won':
        tune('triangle', [3, 7, 10, 15], 0.16, 0.3, 0.9);
        tune('sine', [-9, -5, -2, 3], 0.16, 0.2, 0.9);
        break;
      case 'lost':
        tune('triangle', [-9, -13, -16], 0.34, 0.4, 1);
        break;
      case 'order':
        tone('sine', 880, 990, t, 0.05, 0.2, 0.002);
        break;
      case 'stamp':
        // A rubber stamp brought down on the table: the wood, the slap of the rubber.
        tone('sine', 112, 46, t, 0.22, 0.8, 0.002);
        tone('triangle', 240, 130, t, 0.07, 0.35, 0.002);
        hiss('lowpass', 1000, 180, t, 0.12, 0.6);
        break;
    }
    return true;
  }
}

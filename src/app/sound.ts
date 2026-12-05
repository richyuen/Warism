/**
 * Sound (PLAN 3.12d, ROADMAP R292): the cue of a major event as the ticker tells it, made in code with the Web Audio
 * API. Which cue and which notes: `src/shared/sound.ts`. A browser lets a page sound only after the player has pressed
 * something, so the `AudioContext` is made at the first press or key; a cue asked for before that is not heard and not
 * kept for later.
 *
 * The graph (R292a): every note goes to its channel and, by its cue's share, to a room (a convolver whose echo is
 * made here of decaying noise); the channels and the room go to the master gain (the volume, 0 when muted), and it
 * through a compressor to the speakers, so that cues over one another do not clip.
 */
import { hash2 } from '../render/hash';
import { ATTACK, CUE_NOTES, CUE_WET, cueOfTicker, cueSounds, UI_NOTES, uiSounds, variationOf, type Cue, type Heard, type Note, type UiSound } from '../shared/sound';
import type { TickerRow } from '../shared/history';

/** What of an audio context the sound needs: a page's `AudioContext`, an `OfflineAudioContext` (tests), or a test's own. */
export type SoundContext = Pick<
  BaseAudioContext,
  'currentTime' | 'destination' | 'sampleRate' | 'createGain' | 'createOscillator' | 'createBiquadFilter' | 'createBufferSource' | 'createBuffer' | 'createConvolver' | 'createDynamicsCompressor' | 'createStereoPanner'
> & { readonly state: AudioContextState; resume?: () => Promise<void> };

const ASKED_KEPT = 32;
/** The whole of the sound at full volume: several notes sound at once. */
export const MASTER = 0.35;
/** The room's echo: this long, falling by 60 dB over it. */
export const ROOM_SECONDS = 1.6;
/** The interface's sounds in the room: hardly (R292b). */
const UI_WET = 0.08;
/** The noise every noise note plays a stretch of, in seconds. */
const NOISE_SECONDS = 2;

/** What variation the `n`th cue played has (R292a). Tests give a fixed one. */
export type Variation = (n: number) => { pitch: number; gain: number };
const VARY: Variation = (n) => variationOf(hash2(n, 0x50d));

/** The graph that the notes play into: built once a context is had. */
export interface Bus {
  ctx: SoundContext;
  master: GainNode;
  room: ConvolverNode;
  cues: GainNode;
  /** The interface's channel (R292b): 0 when the settings turn its sounds off. */
  ui: GainNode;
  noise: AudioBuffer;
}

/** Noise from a hash: the same buffer every time (`seed`), with no `Math.random`. */
function noiseBuffer(ctx: SoundContext, seconds: number, seed: number, fall = 0): AudioBuffer {
  const len = Math.max(1, Math.round(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const v = (hash2(i, seed + c) / 4294967296) * 2 - 1;
      // An echo falls away (60 dB over its length), the plain noise does not.
      d[i] = fall > 0 ? v * Math.pow(10, (-3 * i) / len) : v;
    }
  }
  return buf;
}

/** Builds the graph on `ctx` at `volume` (0 when muted). */
export function makeBus(ctx: SoundContext, volume: number): Bus {
  const master = ctx.createGain();
  master.gain.value = volume * MASTER;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.25;
  master.connect(comp);
  comp.connect(ctx.destination);
  const room = ctx.createConvolver();
  room.buffer = noiseBuffer(ctx, ROOM_SECONDS, 0x2007, 1);
  room.connect(master);
  const cues = ctx.createGain();
  cues.connect(master);
  const ui = ctx.createGain();
  ui.connect(master);
  return { ctx, master, room, cues, ui, noise: noiseBuffer(ctx, NOISE_SECONDS, 0x401) };
}

/**
 * Plays `notes` from `t0` into `out` (and `wet` of them into the room), at `pitch` times their pitch and `gain`
 * times their gain. Returns the number of notes played.
 */
export function playNotes(bus: Bus, notes: readonly Note[], t0: number, out: AudioNode, wet: number, pitch = 1, gain = 1): number {
  const { ctx } = bus;
  let send: GainNode | null = null;
  if (wet > 0) {
    send = ctx.createGain();
    send.gain.value = wet;
    send.connect(bus.room);
  }
  for (const n of notes) {
    const start = t0 + n.at;
    const end = start + n.dur;
    const env = ctx.createGain();
    // A short rise and a decay to silence: no click at either end.
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(n.gain * gain, start + Math.min(n.attack ?? ATTACK, n.dur / 2));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    let src: AudioScheduledSourceNode;
    let head: AudioNode;
    if (n.wave === 'noise') {
      const s = ctx.createBufferSource();
      s.buffer = bus.noise;
      s.loop = true;
      // Each noise note from its own place in the buffer: two alike in one cue are not one sound.
      s.loopStart = 0;
      s.loopEnd = NOISE_SECONDS;
      const f = ctx.createBiquadFilter();
      f.type = n.filter ?? 'lowpass';
      f.Q.value = n.q ?? 1;
      f.frequency.setValueAtTime(n.hz * pitch, start);
      if (n.to !== undefined) f.frequency.exponentialRampToValueAtTime(n.to * pitch, end);
      s.connect(f);
      head = f;
      src = s;
    } else {
      const o = ctx.createOscillator();
      o.type = n.wave;
      o.frequency.setValueAtTime(n.hz * pitch, start);
      if (n.to !== undefined) o.frequency.exponentialRampToValueAtTime(n.to * pitch, end);
      head = o;
      if (n.lp !== undefined) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.Q.value = 0.7;
        f.frequency.value = n.lp;
        o.connect(f);
        head = f;
      }
      src = o;
    }
    head.connect(env);
    env.connect(out);
    if (send) env.connect(send);
    if (n.wave === 'noise') (src as AudioBufferSourceNode).start(start, (n.at * 7.919 + n.hz * 0.0013) % NOISE_SECONDS);
    else src.start(start);
    src.stop(end + 0.02);
  }
  return notes.length;
}

/** What an offline render of a sound gives (tests, R292): its left channel, at `sampleRate`, the room's echo with it. */
export interface Rendered {
  sampleRate: number;
  left: number[];
  right: number[];
}

/**
 * Renders `notes` (with `wet` of them in the room) through the whole graph at full volume into an
 * `OfflineAudioContext`: what a player hears at the loudest setting, read as samples.
 */
export async function renderOffline(notes: readonly Note[], wet: number, sampleRate = 44100): Promise<Rendered> {
  const end = notes.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
  const ctx = new OfflineAudioContext(2, Math.ceil((end + ROOM_SECONDS + 0.1) * sampleRate), sampleRate);
  const bus = makeBus(ctx, 1);
  playNotes(bus, notes, 0.01, bus.cues, wet);
  const buf = await ctx.startRendering();
  return { sampleRate, left: Array.from(buf.getChannelData(0)), right: Array.from(buf.getChannelData(1)) };
}

export class Sound {
  /** The cues the news asked for, the newest last (the last `ASKED_KEPT`): a muted cue is not asked for. */
  readonly asked: Cue[] = [];
  /** How many cues were given to the audio context. */
  sounded = 0;
  /** How many cues of the news the cooldown held (R292a): a cue as loud or louder was still sounding. */
  held = 0;
  private vol = 0.5;
  private mute = false;
  private bus: Bus | null = null;
  private heard: Heard | null = null;
  private plays = 0;
  /** The last cue of the news let through, and when (seconds of `clock`). */
  private lastCue: Cue | null = null;
  private lastAt = -Infinity;
  /** The interface's sounds asked for, the newest last, and how many reached the context (R292b). */
  readonly uiAsked: UiSound[] = [];
  uiSounded = 0;
  /** The interface's sounds are heard (R292b; the settings' "Interface sounds"). */
  uiOn = true;
  private lastUi: UiSound | null = null;
  private lastUiAt = -Infinity;

  constructor(
    private readonly make: () => SoundContext = () => new AudioContext(),
    private readonly vary: Variation = VARY,
    private readonly clock: () => number = () => performance.now() / 1000,
  ) {}

  get volume(): number {
    return this.vol;
  }
  set volume(v: number) {
    this.vol = v;
    this.applyGain();
  }
  get muted(): boolean {
    return this.mute;
  }
  set muted(v: boolean) {
    this.mute = v;
    this.applyGain();
  }
  /** The master gain's value: the volume, 0 when muted (null before the first press). */
  get masterGain(): number | null {
    return this.bus ? this.bus.master.gain.value : null;
  }

  private applyGain(): void {
    if (this.bus) this.bus.master.gain.value = this.mute ? 0 : this.vol * MASTER;
  }

  /** The player pressed something: sound is allowed from now on. */
  unlock(): void {
    try {
      if (!this.bus) this.bus = makeBus(this.make(), this.mute ? 0 : this.vol);
      const ctx = this.bus.ctx;
      if (ctx.state === 'suspended') void ctx.resume?.().catch(() => {});
    } catch {
      this.bus = null; // no audio here: the game is silent
    }
  }

  /** The ticker's rows and the news of a statistics message: the cue of what is new in them. */
  onTicker(rows: readonly TickerRow[], world: number, news: readonly number[] = []): void {
    const next = cueOfTicker(rows, world, this.heard, news);
    this.heard = next.heard;
    if (!next.cue || this.mute) return;
    const now = this.clock();
    if (!cueSounds(next.cue, now, this.lastCue, this.lastAt)) {
      this.held++;
      return;
    }
    this.lastCue = next.cue;
    this.lastAt = now;
    this.play(next.cue);
  }

  /** A cue rendered offline at full volume (tests and the evidence's recordings, R292a). */
  renderCue(cue: Cue): Promise<Rendered> {
    return renderOffline(CUE_NOTES[cue], CUE_WET[cue]);
  }

  /** An interface sound rendered so (R292b). */
  renderUi(s: UiSound): Promise<Rendered> {
    return renderOffline(UI_NOTES[s], UI_WET);
  }

  /**
   * An interface sound (R292b): a press, a selection, an order, a refusal. Not the news's: neither `asked` nor
   * `sounded` counts it. Of two within `UI_GAP` the second only when louder.
   */
  ui(s: UiSound): void {
    if (this.mute || !this.uiOn) return;
    const now = this.clock();
    if (!uiSounds(s, now, this.lastUi, this.lastUiAt)) return;
    this.lastUi = s;
    this.lastUiAt = now;
    this.uiAsked.push(s);
    if (this.uiAsked.length > ASKED_KEPT) this.uiAsked.shift();
    const bus = this.bus;
    if (!bus || bus.ctx.state !== 'running') return;
    playNotes(bus, UI_NOTES[s], bus.ctx.currentTime + 0.005, bus.ui, UI_WET);
    this.uiSounded++;
  }

  play(cue: Cue): void {
    if (this.mute) return;
    this.asked.push(cue);
    if (this.asked.length > ASKED_KEPT) this.asked.shift();
    const bus = this.bus;
    if (!bus || bus.ctx.state !== 'running') return;
    const v = this.vary(this.plays++);
    playNotes(bus, CUE_NOTES[cue], bus.ctx.currentTime + 0.02, bus.cues, CUE_WET[cue], v.pitch, v.gain);
    this.sounded++;
  }
}

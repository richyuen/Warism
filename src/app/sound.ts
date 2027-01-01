/**
 * Sound (PLAN 3.12d, ROADMAP R292): the cue of a major event as the ticker tells it, made in code with the Web Audio
 * API. Which cue and which notes: `src/shared/sound.ts`. A browser lets a page sound only after the player has pressed
 * something, so the `AudioContext` is made at the first press or key; a cue asked for before that is not heard and not
 * kept for later.
 *
 * The graph (R292a): every note goes to its channel and, by its cue's share, to a room (a convolver whose echo is
 * made here of decaying noise); the channels and the room go to the master gain and through a compressor, a limiter
 * and a soft clip with a bound at its top (R294, R327) to the speakers, so that cues over one another do not clip. The
 * main volume (0 when muted)
 * is a gain between the compressor and the limiter (R316): the compressor is driven alike at every volume.
 */
import { hash2 } from '../render/hash';
import {
  ACT_NOTES,
  ACT_WET,
  ATTACK,
  BATTLE_NOTES,
  BATTLE_SOUNDS,
  BATTLE_VOICES_A_SECOND,
  BATTLE_WET,
  battleGain,
  battlePlay,
  CALL_NOTES,
  CALL_SECONDS,
  CALL_WET,
  callOfAlerts,
  callPace,
  CUE_NOTES,
  CUE_WET,
  cueOfNews,
  cueOfTicker,
  cuePitch,
  cueSeconds,
  FAR_NOTES,
  FAR_OLD_NOTES,
  FAR_VOICES_A_SECOND,
  farGain,
  farShare,
  farVoiceOf,
  newsPace,
  paceCall,
  paceCue,
  pickVoices,
  rumbleOf,
  SOFT_CUES,
  STEP_GAP,
  UI_NOTES,
  uiSounds,
  variationOf,
  VOLUME_DEFAULT,
  volumeGain,
  type ActSound,
  type BattleHeard,
  type BattleSound,
  type CallPace,
  type Cue,
  type Heard,
  type NewsPace,
  type Note,
  type UiSound,
} from '../shared/sound';
import type { TickerRow } from '../shared/history';
import { easePlayed, easeTension, playerTension, tensionOf, type MusicLayer } from '../shared/music';
import { Music } from './music';

/** What of an audio context the sound needs: a page's `AudioContext`, an `OfflineAudioContext` (tests), or a test's own. */
export type SoundContext = Pick<
  BaseAudioContext,
  'currentTime' | 'destination' | 'sampleRate' | 'createGain' | 'createOscillator' | 'createBiquadFilter' | 'createBufferSource' | 'createBuffer' | 'createConvolver' | 'createDynamicsCompressor' | 'createStereoPanner' | 'createWaveShaper'
> & { readonly state: AudioContextState; resume?: () => Promise<void>; close?: () => Promise<void> };

const ASKED_KEPT = 32;
/**
 * The whole of the sound into the compressor, were the main volume 100 % before it, as it was until R316: several notes
 * sound at once. The drive is `VOLUME_DEFAULT` of it at every volume, as it was at the default.
 */
export const MASTER = 0.35;
/** The room's echo: this long, falling by 60 dB over it. */
export const ROOM_SECONDS = 1.6;
/** The rumble at its fullest, and how long it holds without a snapshot before it falls (R292c). */
const RUMBLE_GAIN = 0.9;
const RUMBLE_HOLD = 1.5;
/**
 * The far front (R312): its guns' gain, their share into the room (far off the echo carries as much as the gun), the
 * low-pass of the air between (the highs do not carry), how many seconds ahead of a snapshot they are given to the context
 * (a snapshot comes once a second at the slowest speed; less than `RUMBLE_HOLD`, which its gate holds too), and how fast
 * the gate opens and shuts.
 */
const FAR_GAIN = 0.6;
const FAR_WET = 0.9;
const FAR_AIR_HZ = 1500;
const FAR_AHEAD = 1.25;
const FAR_GATE = 0.03;
/** The interface's sounds in the room: hardly (R292b). */
const UI_WET = 0.03;
/** The noise every noise note plays a stretch of, in seconds. */
export const NOISE_SECONDS = 2;

/** What variation the `n`th cue played has (R292a). Tests give a fixed one. */
export type Variation = (n: number) => { pitch: number; gain: number };
const VARY: Variation = (n) => variationOf(hash2(n, 0x50d));

/** What of a statistics message the music reads (R297, R298): `nationStats` is one. */
export interface MusicStats {
  nations: readonly { id: number; landShare: number; men: number }[];
  wars: readonly { attackers: readonly number[]; defenders: readonly number[]; fought: boolean }[];
  tick: number;
  world: number;
  /** The nation played, 0 watching. */
  player: number;
  /** The land fronts of the nation played. */
  fronts?: readonly { mine: number }[];
}

/** The graph that the notes play into: built once a context is had. */
export interface Bus {
  ctx: SoundContext;
  /** The drive into the compressor: the default volume's at every volume (R316). */
  master: GainNode;
  /** The main volume (R316), between the compressor and the limiter: `volumeGain` of it, 0 when muted. */
  out: GainNode;
  /** The sounds' channel (R307): the cues, the interface, the battles and their room, at the settings' sound volume; the
   * music goes to the master by its own. */
  effects: GainNode;
  room: ConvolverNode;
  cues: GainNode;
  /** The interface's channel (R292b): 0 when the settings turn its sounds off. */
  ui: GainNode;
  /** The battles' channel (R292c): 0 when the settings turn them off. */
  battle: GainNode;
  /** After it, lowered while a cue of the news plays (R294, `duckBattle`). */
  duck: GainNode;
  noise: AudioBuffer;
}

/** Noise from a hash: the same buffer every time (`seed`), with no `Math.random`. */
function noiseBuffer(ctx: SoundContext, seconds: number, seed: number, fall = 0): AudioBuffer {
  const len = Math.max(1, Math.round(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let energy = 0;
    for (let i = 0; i < len; i++) {
      const v = (hash2(i, seed + c) / 4294967296) * 2 - 1;
      // An echo falls away (60 dB over its length), the plain noise does not.
      d[i] = fall > 0 ? v * Math.pow(10, (-3 * i) / len) : v;
      energy += d[i]! * d[i]!;
    }
    // An echo of unit energy (R292d): what goes into the room comes out about as loud, spread over its length.
    if (fall > 0 && energy > 0) for (let i = 0; i < len; i++) d[i]! /= Math.sqrt(energy);
  }
  return buf;
}

/** Up to this the soft clip passes a sample unchanged; above it bends it toward 0.99 (R294). */
export const CLIP_KNEE = 0.6;
const CLIP_ROOM = 0.39;
/**
 * The soft clip's top: its curve's last point, 0.9894. The shaper is oversampled twice, and its resampling overshoots
 * the curve on a bent peak (R327: a close fight with 6 dB more into the clip peaked 1.07 to 1.10, with 12 dB 1.21 to
 * 1.26; not oversampled, 0.9892 and 0.9894). A bound after it holds every sample to this.
 */
export const CLIP_TOP = CLIP_KNEE + CLIP_ROOM * Math.tanh((2 - CLIP_KNEE) / CLIP_ROOM);

/** The soft clip's curve: its points over −1 to 1 of the shaper's input, which is the signal at half (−2 to 2 of it). */
/** The tab's mark of a press on this site's pages (R333): set at every press, taken by the next page as it opens. */
const PRESS_MARK = 'warism.press';

/** A press on this page: the next page this tab opens from here may sound at once (`pressCarried`). */
export function markPress(): void {
  try {
    sessionStorage.setItem(PRESS_MARK, '1');
  } catch {
    // no storage: no page sounds before its own press
  }
}

/**
 * Whether this page was opened by a press on a page of this site (ROADMAP R333; critic run 96, R96-N5): marked there
 * (`markPress`), a plain navigation (not a reload, not the history's), and from this site (its referrer). Only then
 * does Chromium let a page sound before a press in it (R298: the title's start, a game's Main menu); a direct link, a
 * reload or a link typed in the same tab after a press does not, and a context made there warns in the console ("The
 * AudioContext was not allowed to start"). The mark is taken: one press opens one page early.
 */
export function pressCarried(): boolean {
  try {
    const marked = sessionStorage.getItem(PRESS_MARK) === '1';
    sessionStorage.removeItem(PRESS_MARK);
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return marked && nav?.type === 'navigate' && document.referrer.startsWith(`${location.origin}/`);
  } catch {
    return false;
  }
}

export function softClip(points = 4097): Float32Array<ArrayBuffer> {
  const c = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 4 - 2;
    const a = Math.abs(x);
    c[i] = a <= CLIP_KNEE ? x : Math.sign(x) * (CLIP_KNEE + CLIP_ROOM * Math.tanh((a - CLIP_KNEE) / CLIP_ROOM));
  }
  return c;
}

/** The battles' share while a cue of the news plays (R294): the news is heard over a close fight. */
export const BATTLE_DUCK = 0.25;

/** Lowers the battles (fire and rumble) to `BATTLE_DUCK` from `t0` for `seconds`, then lets them back up (R294). */
export function duckBattle(bus: Bus, t0: number, seconds: number): void {
  const p = bus.duck.gain;
  p.cancelScheduledValues(t0);
  p.setTargetAtTime(BATTLE_DUCK, t0, 0.015);
  p.setTargetAtTime(1, t0 + seconds, 0.25);
}

/**
 * What the news lowers from `t0`: the battles (R294) for `lead` seconds of the call before the cue (R318) and the cue's
 * length, in one dip; the music (R297) under the cue from its own start, and not under a soft one (R311) nor under the
 * call, which is heard over it as it is.
 */
function duckUnder(cue: Cue | null, bus: Bus, music: Music | null, t0: number, lead = 0): void {
  duckBattle(bus, t0, lead + (cue ? cueSeconds(cue) : 0));
  if (cue && !SOFT_CUES.has(cue)) music?.duckFor(t0 + lead, cueSeconds(cue));
}

/** Builds the graph on `ctx` at the main volume `volume` (0 when muted). */
/** `drive`: the tests' (R327): that many times more into the soft clip than the game plays. */
export function makeBus(ctx: SoundContext, volume: number, drive = 1): Bus {
  // The drive into the compressor is the default volume's whatever the volume (R316): what the compressor holds back, a
  // close fight against the music and the news, does not change with the volume.
  const master = ctx.createGain();
  master.gain.value = VOLUME_DEFAULT * MASTER;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 6;
  // A gun's crack (2 ms) passes before the compressor takes it (R294); it lets go quickly between shots.
  comp.attack.value = 0.01;
  comp.release.value = 0.15;
  // The main volume (R316), after the compressor and before what guards full scale: above the default the limiter and the
  // clip hold a close fight's peaks as they did (0.89 to 0.91 at 100 %; after the limiter they reached 0.98).
  const out = ctx.createGain();
  out.gain.value = volumeGain(volume);
  // A limiter after it (R294): fast, near full scale, so that a close fight's cracks, let through above, never clip.
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -2;
  limit.knee.value = 0;
  limit.ratio.value = 20;
  limit.attack.value = 0.001;
  limit.release.value = 0.08;
  // Then a soft clip (R294): straight to `CLIP_KNEE`, then bent toward full scale; its curve never past `CLIP_TOP`.
  // A shaper's curve spans −1 to 1 of its input: the signal goes in at half, the curve is of −2 to 2 of it.
  const half = ctx.createGain();
  half.gain.value = 0.5 * drive;
  const clip = ctx.createWaveShaper();
  clip.curve = softClip();
  clip.oversample = '2x';
  master.connect(comp);
  comp.connect(out);
  out.connect(limit);
  limit.connect(half);
  half.connect(clip);
  // Last the bound (R327): what the clip's resampling puts over its curve's top is cut there. A shaper not oversampled
  // holds its input to its curve's ends: the signal goes in over `CLIP_TOP`, and a straight curve gives it back whole.
  const fit = ctx.createGain();
  fit.gain.value = 1 / CLIP_TOP;
  const bound = ctx.createWaveShaper();
  bound.curve = new Float32Array([-CLIP_TOP, 0, CLIP_TOP]);
  clip.connect(fit);
  fit.connect(bound);
  bound.connect(ctx.destination);
  const room = ctx.createConvolver();
  // The echo is made of unit energy here: the convolver's own scaling left it 60 dB down (R292d).
  room.normalize = false;
  room.buffer = noiseBuffer(ctx, ROOM_SECONDS, 0x2007, 1);
  const effects = ctx.createGain();
  effects.connect(master);
  room.connect(effects);
  const cues = ctx.createGain();
  cues.connect(effects);
  const ui = ctx.createGain();
  ui.connect(effects);
  const battle = ctx.createGain();
  const duck = ctx.createGain();
  battle.connect(duck);
  duck.connect(effects);
  return { ctx, master, out, effects, room, cues, ui, battle, duck, noise: noiseBuffer(ctx, NOISE_SECONDS, 0x401) };
}

/**
 * Plays `notes` from `t0` into `out` (and `wet` of them into the room), at `pitch` times their pitch and `gain`
 * times their gain; its noise notes from `cut` seconds further into the noise (R315: a play's own). Returns the number
 * of notes played.
 */
export function playNotes(bus: Bus, notes: readonly Note[], t0: number, out: AudioNode, wet: number, pitch = 1, gain = 1, pan?: number, room: AudioNode = bus.room, cut = 0): number {
  const { ctx } = bus;
  // A battle's voice from where it is on the screen (R292c).
  if (pan !== undefined) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(out);
    out = p;
  }
  let send: GainNode | null = null;
  if (wet > 0) {
    send = ctx.createGain();
    send.gain.value = wet;
    send.connect(room);
  }
  for (const n of notes) {
    const start = t0 + n.at;
    const end = start + n.dur;
    const env = ctx.createGain();
    // A short rise and a decay to silence: no click at either end.
    env.gain.setValueAtTime(0, start);
    const peakAt = start + Math.min(n.attack ?? ATTACK, n.dur / 2);
    env.gain.linearRampToValueAtTime(n.gain * gain, peakAt);
    if (n.release !== undefined) {
      // Held, then a straight fall to silence (R297's pads and drones).
      env.gain.setValueAtTime(n.gain * gain, Math.max(peakAt, end - n.release));
      env.gain.linearRampToValueAtTime(0, end);
    } else env.gain.exponentialRampToValueAtTime(0.0001, end);
    let src: AudioScheduledSourceNode;
    let head: AudioNode;
    if (n.wave === 'noise') {
      const s = ctx.createBufferSource();
      s.buffer = bus.noise;
      s.loop = true;
      // Each noise note from its own place in the buffer: two alike in one cue are not one sound (and by `cut`, two plays).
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
      // Its pitch outright (R324): given by `setValueAtTime` alone, Chromium plays the note at an oscillator's default
      // 440 Hz until the render block after its start, up to 2.9 ms: a tick on every struck tone, and a phase that went
      // by where in a block the note began. The anchor stays for the glide. A filter has no such fault: its pitch by
      // `setValueAtTime` is its pitch from the note's first sample (`soundRender`'s case of R324 reads both).
      o.frequency.value = n.hz * pitch;
      o.frequency.setValueAtTime(n.hz * pitch, start);
      if (n.to !== undefined) o.frequency.exponentialRampToValueAtTime(n.to * pitch, end);
      head = o;
      if (n.lp !== undefined) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.Q.value = 0.7;
        f.frequency.setValueAtTime(n.lp, start);
        if (n.lpTo !== undefined) f.frequency.exponentialRampToValueAtTime(n.lpTo, end);
        o.connect(f);
        head = f;
      }
      src = o;
    }
    head.connect(env);
    env.connect(out);
    if (send) env.connect(send);
    if (n.wave === 'noise') (src as AudioBufferSourceNode).start(start, (n.at * 7.919 + n.hz * 0.0013 + cut) % NOISE_SECONDS);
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
 * A context's compressor opens over its first tens of milliseconds: a sound 10 ms into a new context is read up to
 * four times too quiet over its first 60 ms (R315's finding, as R310a's of the music: a written tank gun 0.0686 RMS
 * there, 0.080 to 0.088 after 0.1 s to 2 s of the context running, by where its start falls in the render's blocks;
 * flak 0.0218 and 0.0313). The game's context has run since the first press. A render that is to read as the game
 * plays gives the context this long first, and leaves it out of what it returns.
 */
export const WARM_SECONDS = 0.3;

/**
 * Renders `notes` (with `wet` of them in the room) through the whole graph at full volume into an
 * `OfflineAudioContext`: what a player hears at the loudest setting, read as samples. The notes begin 10 ms into what
 * is returned; `warm` (the rule since R325; cold only to show the difference): after `WARM_SECONDS` of the context
 * running, as in the game; `volume`: at that main volume.
 */
export async function renderOffline(notes: readonly Note[], wet: number, sampleRate = 44100, pitch = 1, cut = 0, warm = true, volume = 1): Promise<Rendered> {
  const end = notes.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
  const lead = warm ? WARM_SECONDS : 0;
  const ctx = new OfflineAudioContext(2, Math.ceil((lead + end + ROOM_SECONDS + 0.1) * sampleRate), sampleRate);
  const bus = makeBus(ctx, volume);
  playNotes(bus, notes, lead + 0.01, bus.cues, wet, pitch, 1, undefined, undefined, cut);
  const buf = await ctx.startRendering();
  const from = Math.round(lead * sampleRate);
  return { sampleRate, left: Array.from(buf.getChannelData(0).subarray(from)), right: Array.from(buf.getChannelData(1).subarray(from)) };
}

/**
 * Renders `notes` from `at` seconds with nothing after them (no room, compressor, limiter or clip): the oscillators and
 * envelopes as `playNotes` makes them, sample for sample (tests, R324). Mono, `seconds` long.
 */
export async function renderBare(notes: readonly Note[], at: number, seconds: number, sampleRate = 44100): Promise<number[]> {
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * sampleRate), sampleRate);
  playNotes(makeBus(ctx, 1), notes, at, ctx.destination, 0);
  return Array.from((await ctx.startRendering()).getChannelData(0));
}

/** The rumble under the battles (R292c): looped noise under 110 Hz into a gain at 0, on the battles' channel. */
function makeRumble(bus: Bus): GainNode {
  const ctx = bus.ctx;
  const src = ctx.createBufferSource();
  src.buffer = bus.noise;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 110;
  f.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(f);
  f.connect(gain);
  gain.connect(bus.battle);
  src.start();
  return gain;
}

/**
 * The far front's gate (R312), shut: its voices go through it and the air's low-pass to the battles' channel and, by
 * `FAR_WET`, to the room, so that the echo is shut with them (a note's own send would leave before the gate).
 */
function makeFar(bus: Bus): GainNode {
  const ctx = bus.ctx;
  const gate = ctx.createGain();
  gate.gain.value = 0;
  const air = ctx.createBiquadFilter();
  air.type = 'lowpass';
  air.frequency.value = FAR_AIR_HZ;
  air.Q.value = 0.7;
  gate.connect(air);
  air.connect(bus.battle);
  const send = ctx.createGain();
  send.gain.value = FAR_WET;
  air.connect(send);
  send.connect(bus.room);
  return gate;
}

export class Sound {
  /** The cues the news asked for, the newest last (the last `ASKED_KEPT`): a muted cue is not asked for. */
  readonly asked: Cue[] = [];
  /** How many cues were given to the audio context. */
  sounded = 0;
  /** How many cues of the news were held: by the cooldown (R292a: one as loud or louder still sounding) or by the pace (R311). */
  held = 0;
  /** How many calls were asked for (R318: an alert of the nation played), apart from the cues: `asked` and `sounded` count none. */
  called = 0;
  private vol: number = VOLUME_DEFAULT;
  private mute = false;
  /** The sounds' volume, under the master's (R307): the cues, the interface and the battles; 0, none is played. */
  private effectsVol = 1;
  /** The news's cues are heard (R307, the user's: the music alone; the settings' "Event sounds"). */
  cuesOn = true;
  private bus: Bus | null = null;
  private heard: Heard | null = null;
  private plays = 0;
  /** What the news has sounded (R311: the cooldown's last cue, the soft cues' gap, the loud ones' bucket; seconds of `clock`). */
  private pace: NewsPace = newsPace();
  /** The alerts told of (R318: the world and the last alert row), and the calls' own pace. */
  private told: Heard | null = null;
  private callPaced: CallPace = callPace();
  /** The interface's sounds asked for, the newest last, and how many reached the context (R292b). */
  readonly uiAsked: UiSound[] = [];
  uiSounded = 0;
  /** The pitch the last of them was asked at (R321a: the speed's tick at its level's; the others as written, 1). */
  uiPitch = 1;
  /** The interface's sounds are heard (R292b; the settings' "Interface sounds"). */
  uiOn = true;
  /** How many battle voices were given to the context (R292c). */
  battleVoices = 0;
  private battleEnabled = true;
  /** How many plays each battle sound has had: a play is by its sound and its number among that sound's (R315, `battlePlay`). */
  private readonly battlePlays: number[] = BATTLE_SOUNDS.map(() => 0);
  /** When the battle voices of the last second were for, and the voices the view offered in it (ms). */
  private readonly recent: number[] = [];
  private offered: number[] = [];
  private rumble: GainNode | null = null;
  /** How many voices of the far front were given to the context (R312), apart from `battleVoices`; its level now, 0 to 1. */
  farVoices = 0;
  farLevel = 0;
  private far: GainNode | null = null;
  /** The bus that gate is on: a gate is of its context, and a context that failed is let go (`unlock`). */
  private farBus: Bus | null = null;
  /** When the last far voice was for (ms, the snapshots' clock). */
  private farLast = -Infinity;
  /** A twin rendering offline (R292d): its context is not running until it renders. */
  private offline = false;
  private lastUi: UiSound | null = null;
  private lastUiAt = -Infinity;
  /** The music (R297, ADR-1220): made when first turned on after the first press; off by default (the settings' "Music"). */
  private music: Music | null = null;
  /** A touch screen (R298): a phone's speaker, the music voiced for it (`Music`'s `phone`). */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  private musicEnabled = false;
  private musicVol = 1;
  private musicFull: number | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  /** The tension (0 to 1: the world's, eased over game time; with a nation played its own, eased over the clock's seconds, R319), the tick and the world it was read at. */
  private tensionNow = 0;
  private tensionTick = 0;
  private tensionWorld = -1;
  /** The nation played the tension was last read for (0: watching; R298). */
  private tensionPlayer = 0;
  /**
   * With a nation played and living (R319): what the last statistics said its tension is, which `tensionNow` is eased
   * toward over the clock's seconds; null watching. `tensionAt`: the clock's second `tensionNow` is of; `tensionTold`:
   * what the music was last told.
   */
  private tensionTo: number | null = null;
  private tensionAt = 0;
  private tensionTold = NaN;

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
    this.musicStep();
  }
  /** The main volume's gain, after the compressor (R316): `volumeGain` of the volume, 0 when muted (null before the first press). */
  get outGain(): number | null {
    return this.bus ? this.bus.out.gain.value : null;
  }
  /** The drive into the compressor: the default volume's whatever the volume (R316; null before the first press). */
  get driveGain(): number | null {
    return this.bus ? this.bus.master.gain.value : null;
  }

  get soundVolume(): number {
    return this.effectsVol;
  }
  set soundVolume(v: number) {
    this.effectsVol = v;
    this.applyGain();
    if (v === 0) {
      this.rumbleTo(0);
      this.farTo(0);
    }
  }
  /** No sound but the music: muted, or the sounds' volume 0 (R307). */
  private get effectsOff(): boolean {
    return this.mute || this.effectsVol === 0;
  }
  /**
   * The page is hidden (a tab behind another, a window put away): nothing is given to sound from it. The battles and the
   * music by their own rules (ADR-1219, ADR-1220 (5)); the news's cues, the call and the interface's sounds too (R320).
   */
  private get hidden(): boolean {
    return typeof document !== 'undefined' && document.hidden;
  }

  private applyGain(): void {
    if (this.bus) {
      this.bus.out.gain.value = this.mute ? 0 : volumeGain(this.vol);
      this.bus.effects.gain.value = this.effectsVol;
    }
  }

  /** The player pressed something: sound is allowed from now on. */
  unlock(): void {
    try {
      if (!this.bus) {
        this.bus = makeBus(this.make(), this.mute ? 0 : this.vol);
        this.bus.battle.gain.value = this.battleEnabled ? 1 : 0;
        this.bus.effects.gain.value = this.effectsVol;
      }
      const ctx = this.bus.ctx;
      if (ctx.state === 'suspended') void ctx.resume?.().catch(() => {});
      this.musicStep();
    } catch {
      this.bus = null; // no audio here: the game is silent
    }
  }

  /**
   * As the game opens (R298, the user's): sound at once if the browser lets this page sound without a press here (a press on
   * the title screen of this site counts in Chromium). Held, the audio is let go: a context made in the first press runs at
   * once, where one held from before resumes a moment after the press, and the press's own sound would be lost. Tried
   * only on a page a press opened (`pressCarried`, R333).
   */
  tryEarly(carried = pressCarried()): void {
    // Not opened by a press here (R333): no context made before this page's own press, and no warning.
    if (!carried) return;
    this.unlock();
    const bus = this.bus;
    if (!bus || bus.ctx.state === 'running') return;
    void bus.ctx.close?.().catch(() => {});
    this.bus = null;
    this.music = null;
  }

  /**
   * The ticker's rows, the news and the played nation's alerts of a statistics message: the cue of what is new in them, and
   * before it the call when an alert is new (R318). The call has a pace of its own and the cue the news's, so either can
   * sound alone: a call whose cue the pace holds, a cue whose call it holds. With the page hidden as with the sounds off
   * (R320): nothing is asked for and no pace drawn on, and what came counts as heard and as told, so the page shown again
   * is silent about what it missed and sounds the next new row.
   */
  onTicker(rows: readonly TickerRow[], world: number, news: readonly number[] = [], alerts: readonly TickerRow[] = []): void {
    const next = cueOfTicker(rows, world, this.heard, news);
    this.heard = next.heard;
    const mine = callOfAlerts(alerts, world, this.told);
    this.told = mine.told;
    const cue = cueOfNews(next.cue, mine.cue);
    if ((!cue && !mine.call) || this.effectsOff || !this.cuesOn || this.hidden) return;
    const now = this.clock();
    let call = false;
    if (mine.call) {
      const paced = paceCall(now, this.callPaced);
      this.callPaced = paced.pace;
      call = paced.sounds;
    }
    let sounds = false;
    if (cue) {
      const paced = paceCue(cue, now, this.pace);
      this.pace = paced.pace;
      sounds = paced.sounds;
      if (!sounds) this.held++;
    }
    this.tell(call, sounds ? cue : null);
  }

  /**
   * A cue rendered offline at full volume (tests and the evidence's recordings, R292a); `warm`: as the game plays it
   * (`WARM_SECONDS`); `volume`: at that main volume (R316), as every render here takes it.
   */
  renderCue(cue: Cue, pitch = 1, warm = true, volume = 1): Promise<Rendered> {
    return renderOffline(CUE_NOTES[cue], CUE_WET[cue], 44100, pitch, 0, warm, volume);
  }

  /** An interface sound rendered so (R292b), at `pitch` (R321a: the speed's tick at a level's). */
  renderUi(s: UiSound, volume = 1, pitch = 1, warm = true): Promise<Rendered> {
    return renderOffline(UI_NOTES[s], UI_WET, 44100, pitch, 0, warm, volume);
  }

  /** The call rendered so (R318); `warm`: as the game plays it. */
  renderCall(warm = true, volume = 1): Promise<Rendered> {
    return renderOffline(CALL_NOTES, CALL_WET, 44100, 1, 0, warm, volume);
  }

  /**
   * A battle's sound rendered so (R292c): as written, at `pitch` (and `warm`, as a cue's); or its `play`th play (R315,
   * `battlePlay`) as the game plays it, its notes at its pitch from its place in the noise, the context warm
   * (`WARM_SECONDS`), its level left out.
   */
  renderBattle(s: BattleSound, play: number | null = null, pitch = 1, warm = true, volume = 1): Promise<Rendered> {
    if (play === null) return renderOffline(BATTLE_NOTES[s], BATTLE_WET[s], 44100, pitch, 0, warm, volume);
    const p = battlePlay(s, play);
    return renderOffline(p.notes, BATTLE_WET[s], 44100, p.pitch, p.cut * NOISE_SECONDS, true, volume);
  }

  /** Notes with nothing after them, sample for sample (R324; `renderBare`). */
  renderBare(notes: readonly Note[], at: number, seconds: number): Promise<number[]> {
    return renderBare(notes, at, seconds);
  }

  /** A cue with no room: what the echo adds is the difference (R292d). */
  renderCueDry(cue: Cue, volume = 1, warm = true): Promise<Rendered> {
    return renderOffline(CUE_NOTES[cue], 0, 44100, 1, 0, warm, volume);
  }

  /** The rumble alone at `level` for `seconds` (R292d). */
  async renderRumble(level: number, seconds = 2, volume = 1): Promise<Rendered> {
    const rate = 44100;
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    const bus = makeBus(ctx, volume);
    makeRumble(bus).gain.value = level * RUMBLE_GAIN;
    const buf = await ctx.startRendering();
    return { sampleRate: rate, left: Array.from(buf.getChannelData(0)), right: Array.from(buf.getChannelData(1)) };
  }

  /**
   * The battles of `log` (a `battleLog`) as they were heard, each at its arrival, at full volume, with the cue `over`
   * (a nuke, say) `overAt` seconds in: the whole mix through the compressor (R292d). `from`: every battle sound's plays
   * numbered from there (R315: the same fight at another moment of a game, other plays of each gun). `silent`: the
   * battles lowered as under the cue and the cue not played: what the mix with the cue has over this one is the cue.
   * `volume`: at that main volume (R316).
   */
  async renderBattleMix(log: readonly BattleHeard[], over: Cue | null = null, overAt = 1, from = 0, silent = false, volume = 1, drive = 1): Promise<Rendered> {
    const rate = 44100;
    const t0 = log[0]?.now ?? 0;
    const end = (log.length > 0 ? (log[log.length - 1]!.now - t0) / 1000 : 0) + 3;
    const ctx = new OfflineAudioContext(2, Math.ceil(end * rate), rate);
    const twin = new Sound(() => ctx);
    const bus = makeBus(ctx, volume, drive);
    twin.bus = bus;
    twin.offline = true;
    twin.battlePlays.fill(from);
    for (const b of log) twin.scheduleBattle(bus, b, 0.05 + (b.now - t0) / 1000);
    if (over) {
      if (!silent) playNotes(bus, CUE_NOTES[over], overAt, bus.cues, CUE_WET[over]);
      duckUnder(over, bus, null, overAt);
    }
    const buf = await ctx.startRendering();
    return { sampleRate: rate, left: Array.from(buf.getChannelData(0)), right: Array.from(buf.getChannelData(1)) };
  }

  /** The battles are heard (R292c; the settings' "Battle sounds"). */
  get battleOn(): boolean {
    return this.battleEnabled;
  }
  set battleOn(v: boolean) {
    this.battleEnabled = v;
    if (this.bus) this.bus.battle.gain.value = v ? 1 : 0;
    // The far front's echo does not pass the battles' gain.
    if (!v) this.farTo(0);
  }

  /**
   * What a snapshot brings of the battles in view (R292c): its voices, capped (`pickVoices`, `BATTLE_VOICES_A_SECOND`),
   * at its time, panned and at the zoom's gain; and the rumble's level, which falls to silence on its own when no
   * snapshot keeps it up (a pause, a hidden page, a load); and where no shot is heard the far front (R312, `farFront`).
   * Muted, off, before the first press, paused, or with the page hidden: nothing, the rumble falls and the far front is
   * shut, by the snapshot that finds it so (a pause sends one at once; the game runs on in a hidden page).
   */
  battle(b: BattleHeard): void {
    const bus = this.bus;
    if (!bus || bus.ctx.state !== 'running' || this.effectsOff || !this.battleEnabled || this.hidden || b.paused) {
      this.rumbleTo(0);
      this.farTo(0);
      return;
    }
    if (this.battleLog) this.battleLog.push({ ...b, voices: b.voices.map((v) => ({ ...v })) });
    this.scheduleBattle(bus, b, bus.ctx.currentTime);
  }

  /** The snapshots' battles the sound took, while a test or a recording asks for them (R292d); null: none kept. */
  battleLog: BattleHeard[] | null = null;

  /** Schedules what `b` brings on `bus`, its arrival at `at` (seconds of the context). */
  private scheduleBattle(bus: Bus, b: BattleHeard, at: number): void {
    // The voices of the last second, what is left of it, and how many a second the view brings.
    while (this.recent.length > 0 && this.recent[0]! < b.now - 1000) this.recent.shift();
    this.offered = this.offered.filter((t) => t >= b.now - 1000);
    for (const v of b.voices) this.offered.push(v.at);
    const g = battleGain(b.metresPerPx);
    if (g > 0) {
      for (const v of pickVoices(b.voices, BATTLE_VOICES_A_SECOND - this.recent.length)) {
        const k = BATTLE_SOUNDS[v.kind]!;
        // No two shots alike (R315): this sound's next play, its own notes, pitch, level and place in the noise.
        const play = battlePlay(k, this.battlePlays[v.kind]!++);
        const t0 = at + 0.01 + Math.max(0, (v.at - b.now) / 1000);
        playNotes(bus, play.notes, t0, bus.battle, BATTLE_WET[k], play.pitch, g * play.gain, v.pan * 2 - 1, undefined, play.cut * NOISE_SECONDS);
        this.recent.push(v.at);
        this.battleVoices++;
      }
    }
    this.rumbleTo(rumbleOf(b.metresPerPx, this.offered.length, b.engaged), bus, at);
    this.farFront(bus, b, at);
  }

  /**
   * The far front of `b` (R312): where no shot is heard, the formations in view in contact as distant guns, each panned to
   * one of them. So many a second of the clock, whatever the game's speed (`farShare`), each due a wait after the last
   * (`farVoiceOf`), so that a silence is ended at once and a view that comes and goes brings no gun each time; given to
   * the context up to `FAR_AHEAD` s ahead of the snapshot, behind the gate (`farTo`).
   */
  private farFront(bus: Bus, b: BattleHeard, at: number): void {
    const gain = farGain(b.metresPerPx, b.kmAcross ?? Infinity);
    const share = gain > 0 ? farShare(b.engaged) : 0;
    this.farTo(gain, bus, at);
    this.farLevel = gain * share;
    if (!this.far || share <= 0) return;
    const wait = 1000 / (FAR_VOICES_A_SECOND * share);
    const contacts = b.contacts ?? [];
    for (;;) {
      const v = farVoiceOf(hash2(this.farVoices, 0xfa7), contacts.length);
      const due = Math.max(this.farLast + wait * v.wait, b.now);
      if (due >= b.now + FAR_AHEAD * 1000) break;
      const pan = contacts.length > 0 ? contacts[v.contact]! * 2 - 1 : 0;
      playNotes(bus, (b.powder ? FAR_OLD_NOTES : FAR_NOTES)[v.sound], at + 0.01 + (due - b.now) / 1000, this.far, 0, v.pitch, v.gain * FAR_GAIN, pan);
      this.farLast = due;
      this.farVoices++;
    }
  }

  /**
   * Opens the far front's gate to `gain` and lets it fall shut `RUMBLE_HOLD` s on if no snapshot comes; 0 shuts it now:
   * what was given to the context ahead is not heard. The gate is made on `bus` when the first gun is due there: a gun
   * of one context cannot be joined to a gate of another.
   */
  private farTo(gain: number, bus = this.bus, t = bus?.ctx.currentTime ?? 0): void {
    if (gain <= 0) this.farLevel = 0;
    if (!bus || (!this.offline && bus.ctx.state !== 'running')) return;
    if (this.farBus !== bus) this.far = null;
    if (!this.far) {
      if (gain <= 0) return;
      this.far = makeFar(bus);
      this.farBus = bus;
    }
    const p = this.far.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(gain, t, FAR_GATE);
    if (gain > 0) p.setTargetAtTime(0, t + RUMBLE_HOLD, 0.3);
  }

  /** The rumble's level now, 0 to 1 (tests). */
  rumbleLevel = 0;

  /** Sets the rumble's level, gliding there, and its fall to silence after `RUMBLE_HOLD` s if no snapshot comes. */
  private rumbleTo(level: number, bus = this.bus, t = bus?.ctx.currentTime ?? 0): void {
    this.rumbleLevel = level;
    if (!bus || (!this.offline && bus.ctx.state !== 'running')) return;
    if (!this.rumble) {
      if (level <= 0) return;
      this.rumble = makeRumble(bus);
    }
    const p = this.rumble.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(level * RUMBLE_GAIN, t, 0.4);
    p.setTargetAtTime(0, t + RUMBLE_HOLD, 0.6);
  }

  /**
   * An interface sound (R292b): a press, a selection, an order, a refusal. Not the news's: neither `asked` nor
   * `sounded` counts it. Of two within `UI_GAP` the second only when louder. None from a hidden page (R320). `pitch`:
   * its notes that much higher (R321a: the speed's tick).
   */
  ui(s: UiSound, pitch = 1): void {
    if (this.effectsOff || !this.uiOn || this.hidden) return;
    const now = this.clock();
    if (!uiSounds(s, now, this.lastUi, this.lastUiAt)) return;
    this.lastUi = s;
    this.lastUiAt = now;
    this.uiAsked.push(s);
    if (this.uiAsked.length > ASKED_KEPT) this.uiAsked.shift();
    this.uiPitch = pitch;
    const bus = this.bus;
    if (!bus || bus.ctx.state !== 'running') return;
    playNotes(bus, UI_NOTES[s], bus.ctx.currentTime + 0.005, bus.ui, UI_WET, pitch);
    this.uiSounded++;
  }

  play(cue: Cue): void {
    this.tell(false, cue);
  }

  /** The sounds of God's acts asked for, the newest last, and how many reached the context (R436). */
  readonly actAsked: ActSound[] = [];
  actSounded = 0;
  private lastStepAt = -Infinity;
  private lastStompAt = -Infinity;
  /**
   * A sound of one of God's acts at the frame the map draws it (R436): the Halve's snap, the pancake's step, leap and
   * flop, its stomp and its sinking (R437). On the news's channel and with its setting; not the news's: neither `asked` nor `sounded` counts it, no pace
   * holds it, and nothing dips under it. A footfall only `STEP_GAP` after the last. None from a hidden page.
   */
  act(s: ActSound): void {
    if (this.effectsOff || !this.cuesOn || this.hidden) return;
    if (s === 'step' || s === 'stomp') {
      // A stomp waits for a stomp, a step for either (R437).
      const now = this.clock();
      if (now - (s === 'stomp' ? this.lastStompAt : Math.max(this.lastStepAt, this.lastStompAt)) < STEP_GAP) return;
      if (s === 'stomp') this.lastStompAt = now;
      else this.lastStepAt = now;
    }
    this.actAsked.push(s);
    if (this.actAsked.length > ASKED_KEPT) this.actAsked.shift();
    const bus = this.bus;
    if (!bus || bus.ctx.state !== 'running') return;
    playNotes(bus, ACT_NOTES[s], bus.ctx.currentTime + 0.005, bus.cues, ACT_WET[s]);
    this.actSounded++;
  }

  /** One of them rendered offline (tests, R436). */
  renderAct(s: ActSound, volume = 1): Promise<Rendered> {
    return renderOffline(ACT_NOTES[s], ACT_WET[s], 44100, 1, 0, true, volume);
  }

  /**
   * The news given to the context: the call (R318) when `call`, and `cue` when the call's notes are over; either alone
   * too. The call is as written: the variation is the cues' (`plays` counts none of it). Nothing from a hidden page
   * (R320), a cue asked for outright (`play`) neither.
   */
  private tell(call: boolean, cue: Cue | null): void {
    if ((!call && !cue) || this.effectsOff || !this.cuesOn || this.hidden) return;
    if (call) this.called++;
    if (cue) {
      this.asked.push(cue);
      if (this.asked.length > ASKED_KEPT) this.asked.shift();
    }
    const bus = this.bus;
    if (!bus || bus.ctx.state !== 'running') return;
    const t0 = bus.ctx.currentTime + 0.02;
    const lead = call ? CALL_SECONDS : 0;
    if (call) playNotes(bus, CALL_NOTES, t0, bus.cues, CALL_WET);
    if (cue) {
      const v = this.vary(this.plays++);
      playNotes(bus, CUE_NOTES[cue], t0 + lead, bus.cues, CUE_WET[cue], cuePitch(cue, v.pitch), v.gain);
      this.sounded++;
    }
    duckUnder(cue, bus, this.music, t0, lead);
  }

  /** The music is heard (R297; the settings' "Music", off by default). */
  get musicOn(): boolean {
    return this.musicEnabled;
  }
  set musicOn(v: boolean) {
    this.musicEnabled = v;
    if (v && !this.musicTimer && typeof setInterval !== 'undefined') this.musicTimer = setInterval(() => this.musicStep(), 200);
    if (!v && this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicStep();
  }
  /** The music's own volume (0 to 1), under the master's. */
  get musicVolume(): number {
    return this.musicVol;
  }
  set musicVolume(v: number) {
    this.musicVol = v;
    if (this.music) this.music.volume = v;
  }
  /** How many of the music's notes reached the context (tests). */
  get musicNotes(): number {
    return this.music?.notes ?? 0;
  }
  /** The tension now (0 to 1): the world's, or with a nation played its own as eased to this second (R319); and the layers' levels at it. */
  get tension(): number {
    return this.tensionMoved();
  }
  get musicLevels(): Record<MusicLayer, number> | null {
    return this.music?.levels ?? null;
  }
  /** The music's share under the news now: 1, down to `MUSIC_DUCK` while a loud cue plays (null: no music made; tests). */
  get musicDuck(): number | null {
    return this.music?.duck.gain.value ?? null;
  }

  /** The war's phrases at this fullness whatever the tension (R314; the bench: the cost of the fullest), or null for the tension's. */
  set musicFullness(v: number | null) {
    this.musicFull = v;
    if (this.music) this.music.fullness = v;
  }

  /** Schedules the music that is due, or lets it fall silent: off, muted, hidden or no context running. */
  private musicStep(): void {
    // Its part of the graph is made when it is first wanted after the first press: the game with the music off has none.
    if (!this.music && this.musicEnabled && this.bus) {
      this.tensionTold = this.tensionMoved();
      this.music = new Music(this.bus, this.musicVol, this.tensionTold, this.phone);
      this.music.fullness = this.musicFull;
    }
    const music = this.music;
    if (!music) return;
    // With a nation played the tension moves between the statistics, and paused none come (R319): the music is told here.
    if (this.tensionTo !== null) this.tellMusic(this.tensionMoved(), false);
    music.step(this.musicEnabled && !this.mute && !this.hidden && this.bus?.ctx.state === 'running');
  }

  /**
   * The tension at this second of the clock: with a nation played, eased toward its own over the seconds since it was
   * last moved (R319); watching, as the last statistics left it.
   */
  private tensionMoved(): number {
    const t = this.clock();
    if (this.tensionTo !== null) this.tensionNow = easePlayed(this.tensionNow, this.tensionTo, t - this.tensionAt);
    this.tensionAt = t;
    return this.tensionNow;
  }

  /** The music told the tension: at every statistics message, and between them when it has moved (`always` false). */
  private tellMusic(t: number, always: boolean): void {
    if (!this.music || (!always && Math.abs(t - this.tensionTold) < 1e-4)) return;
    this.tensionTold = t;
    this.music.setTension(t);
  }

  /**
   * A statistics message (R297): the world's tension, or with a nation played its own (R298, `playerTension`). Watching (no
   * nation played, or the one played not among the living) it is eased over the game's hours since the last message. With
   * a nation played the message says what its tension is eased toward, and the clock's seconds move it (R319,
   * `tensionMoved`): first up to now toward what the message before said, so no message moves it by itself. A new world
   * (a new game, a load), a tick gone back or another nation played starts from what it is now.
   */
  onStats(m: MusicStats): void {
    const world = tensionOf(m.nations, m.wars);
    const own = playerTension(m.player, m.nations, m.wars, m.fronts ?? [], world);
    const now = own ?? world;
    const played = this.tensionTo !== null;
    this.tensionMoved();
    if (m.world !== this.tensionWorld || m.tick < this.tensionTick || m.player !== this.tensionPlayer) this.tensionNow = now;
    // The hours since a message that had the nation played were the clock's: its death moves nothing at its message.
    else if (own === null && !played) this.tensionNow = easeTension(this.tensionNow, now, m.tick - this.tensionTick);
    this.tensionTo = own;
    this.tensionWorld = m.world;
    this.tensionTick = m.tick;
    this.tensionPlayer = m.player;
    this.tellMusic(this.tensionNow, true);
  }

  /**
   * The music at tension `t` (or at the layers' levels given) for `seconds` at full volume, through the whole graph, the cue
   * `over` (with its duck) `overAt` seconds in when given (R297); with `cueHeard` false its duck alone; at the sound's `volume`.
   * `war` (R314): the war's phrases of `weight` (the tension's when a tension is given, 0 with levels) from phrase `from` on.
   */
  async renderMusic(
    t: number | Record<MusicLayer, number>,
    seconds: number,
    over: Cue | null = null,
    overAt = 1,
    cueHeard = true,
    volume = 1,
    phone = false,
    war: { weight?: number; from?: number } = {},
  ): Promise<Rendered> {
    const rate = 44100;
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    const bus = makeBus(ctx, volume);
    const music = new Music(bus, 1, typeof t === 'number' ? t : 0, phone);
    if (typeof t !== 'number') music.setLevels(t);
    if (war.weight !== undefined) music.fullness = war.weight;
    if (war.from !== undefined) music.from(war.from);
    music.step(true, true);
    music.schedule(seconds, seconds);
    if (over) {
      if (cueHeard) playNotes(bus, CUE_NOTES[over], overAt, bus.cues, CUE_WET[over]);
      duckUnder(over, bus, music, overAt);
    }
    const buf = await ctx.startRendering();
    return { sampleRate: rate, left: Array.from(buf.getChannelData(0)), right: Array.from(buf.getChannelData(1)) };
  }
}

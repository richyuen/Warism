/**
 * The music (ROADMAP R297, ADR-1220): the three layers of `src/shared/music.ts` played on a channel of the sound's graph,
 * each through a fader set by the world's tension, the whole under a duck that a cue of the news lowers. The notes are
 * scheduled a little ahead, a few at a time (no frame pays for a whole phrase); off, muted, before the first press or
 * with the page hidden, nothing is scheduled and the faders fall to silence.
 */
import { layerLevels, MUSIC_LAYERS, MUSIC_WET, musicPhrase, PHRASE_SECONDS, warWeight, type MusicLayer } from '../shared/music';
import type { Note } from '../shared/sound';
import { playNotes, type Bus } from './sound';

/**
 * The music at full volume, under the news (its duck). R305 (the user's report: too quiet, even on a desk): twice R297's
 * 0.55, each layer 0.06 to 0.07 RMS at full volume, as loud as the quieter cues; the news still 88 to 97 % of its level over it.
 */
export const MUSIC_GAIN = 1.1;
/** The music's share while a cue of the news plays. */
export const MUSIC_DUCK = 0.35;
/** How far ahead phrases are made, and notes given to the context (seconds). */
const PHRASE_AHEAD = 0.8;
const NOTE_AHEAD = 0.4;
/** The faders' glide to a new level (a time constant, seconds), and to silence when the music stops. */
const GLIDE = 1.2;
const FALL = 0.5;

/**
 * A phone's speaker (R298, the user's report: the cues heard and no music): it gives little under about 300 Hz, where the
 * music's basses, drones, heartbeat and strings are (above 300 Hz the music measured 0.0045 to 0.009 RMS, the quietest cue
 * 0.022). On a touch screen the music's low part also goes through a shaper that makes its harmonics, which the ear hears as
 * the bass (as a phone's own enhancer does), high-passed above what the speaker cannot give. The notes are the same.
 */
const PHONE_LOW = 280;
const PHONE_HIGH = 300;
const PHONE_DRIVE = 30;
export const PHONE_GAIN = 0.2;

/** `tanh` of a drive, its full scale 1: near silence it is straight (no harmonic), louder it bends. */
function shaperCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = Math.tanh(drive * ((2 * i) / (n - 1) - 1)) / Math.tanh(drive);
  return c;
}

interface Layer {
  name: MusicLayer;
  dry: GainNode;
  wet: GainNode;
  fader: GainNode;
  wetFader: GainNode;
  /** The context's time of its next phrase, and that phrase's number. */
  next: number;
  k: number;
  /** Notes made and not yet given to the context, `at` in the context's time, earliest first. */
  pending: Note[];
}

export class Music {
  /** The music's channel: its volume (`MUSIC_GAIN` × the music's own), then the duck, into the master. */
  readonly channel: GainNode;
  readonly duck: GainNode;
  private readonly layers: Layer[];
  private running = false;
  private level: Record<MusicLayer, number>;
  /** How full the war's phrases are made (R314): `warWeight` of the tension, or what `setLevels` is given. A phrase has the weight of the moment it is made. */
  private weight: number;
  /** The war's fullness whatever the tension, or null for the tension's (the bench: the cost of the fullest phrases; a render at one weight). */
  fullness: number | null = null;
  /** How many notes were given to the context (tests). */
  notes = 0;

  constructor(
    private readonly bus: Bus,
    volume: number,
    tension: number,
    phone = false,
  ) {
    const ctx = bus.ctx;
    this.channel = ctx.createGain();
    this.channel.gain.value = volume * MUSIC_GAIN;
    this.duck = ctx.createGain();
    this.channel.connect(this.duck);
    this.duck.connect(bus.master);
    if (phone) {
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = PHONE_LOW;
      const shaper = ctx.createWaveShaper();
      shaper.curve = shaperCurve(PHONE_DRIVE);
      shaper.oversample = '2x';
      let at: AudioNode = shaper;
      this.channel.connect(low);
      low.connect(shaper);
      for (let i = 0; i < 2; i++) {
        const high = ctx.createBiquadFilter();
        high.type = 'highpass';
        high.frequency.value = PHONE_HIGH;
        at.connect(high);
        at = high;
      }
      const g = ctx.createGain();
      g.gain.value = PHONE_GAIN;
      at.connect(g);
      g.connect(this.duck);
    }
    // The music's own room, of the same echo, into its channel: the echo follows the music's volume and its duck.
    const room = ctx.createConvolver();
    room.normalize = false;
    room.buffer = bus.room.buffer;
    room.connect(this.channel);
    this.level = layerLevels(tension);
    this.weight = warWeight(tension);
    this.layers = MUSIC_LAYERS.map((name) => {
      const dry = ctx.createGain();
      const wet = ctx.createGain();
      const fader = ctx.createGain();
      const wetFader = ctx.createGain();
      fader.gain.value = 0;
      wetFader.gain.value = 0;
      dry.connect(fader);
      fader.connect(this.channel);
      // The echo of a layer is faded with it.
      wet.connect(wetFader);
      wetFader.connect(room);
      return { name, dry, wet, fader, wetFader, next: 0, k: 0, pending: [] };
    });
  }

  set volume(v: number) {
    this.channel.gain.value = v * MUSIC_GAIN;
  }

  /** Sets the layers' levels for tension `t`, gliding there (`now`: at once, for a render). */
  setTension(t: number, now = false): void {
    this.level = layerLevels(t);
    this.weight = warWeight(t);
    if (this.running) this.fade(now ? 0 : GLIDE);
  }

  /** Sets the layers' levels as given (a render of one layer alone, R297's measure), the war's phrases of `weight`. */
  setLevels(levels: Record<MusicLayer, number>, weight = 0): void {
    this.level = { ...levels };
    this.weight = weight;
    if (this.running) this.fade(0);
  }

  get levels(): Record<MusicLayer, number> {
    return { ...this.level };
  }

  /** Every layer's next phrase is number `k` (a render from another phrase than the first). */
  from(k: number): void {
    for (const l of this.layers) l.k = k;
  }

  /** The layers glide to their levels (`tc` 0: set at once). */
  private fade(tc: number, to?: number): void {
    const t = this.bus.ctx.currentTime;
    for (const l of this.layers) {
      const v = to ?? this.level[l.name];
      for (const p of [l.fader.gain, l.wetFader.gain]) {
        p.cancelScheduledValues(t);
        if (tc === 0) p.setValueAtTime(v, t);
        else p.setTargetAtTime(v, t, tc);
      }
    }
  }

  /**
   * Schedules what is due: called often (a timer, a render). `on` false (off, muted, hidden, no context running): the
   * music falls silent and what was made and not given is dropped; on again, each layer goes on from its next phrase.
   */
  step(on: boolean, instant = false): void {
    const now = this.bus.ctx.currentTime;
    if (!on) {
      if (this.running) {
        this.running = false;
        this.fade(FALL, 0);
        for (const l of this.layers) l.pending.length = 0;
      }
      return;
    }
    if (!this.running) {
      this.running = true;
      for (const l of this.layers) l.next = now + 0.05;
      this.fade(instant ? 0 : GLIDE);
    }
    this.schedule(now + PHRASE_AHEAD, now + NOTE_AHEAD);
  }

  /** Makes the phrases that begin before `phrasesTo` and gives the context the notes that begin before `notesTo`. */
  schedule(phrasesTo: number, notesTo: number): void {
    for (const l of this.layers) {
      while (l.next < phrasesTo) {
        for (const n of musicPhrase(l.name, l.k, this.fullness ?? this.weight)) l.pending.push({ ...n, at: n.at + l.next });
        l.pending.sort((a, b) => a.at - b.at);
        l.next += PHRASE_SECONDS[l.name];
        l.k++;
      }
      let due = 0;
      while (due < l.pending.length && l.pending[due]!.at < notesTo) due++;
      if (due === 0) continue;
      const notes = l.pending.splice(0, due);
      playNotes(this.bus, notes, 0, l.dry, MUSIC_WET[l.name], 1, 1, undefined, l.wet);
      this.notes += notes.length;
    }
  }

  /** Lowers the music to `MUSIC_DUCK` from `t0` for `seconds`, then lets it back up (a cue of the news). */
  duckFor(t0: number, seconds: number): void {
    const p = this.duck.gain;
    p.cancelScheduledValues(t0);
    p.setTargetAtTime(MUSIC_DUCK, t0, 0.05);
    p.setTargetAtTime(1, t0 + seconds, 0.4);
  }
}

import { describe, expect, it } from 'vitest';
import { LOOKS } from '../../src/render/fx/fire';
import { BATTLE_DUCK, CLIP_KNEE, MASTER, softClip, Sound, type SoundContext } from '../../src/app/sound';
import { EventKind } from '../../src/shared/events';
import { REPORT_KINDS, TICKER_KINDS, type TickerRow } from '../../src/shared/history';
import {
  BATTLE_CLOSE_GAIN,
  BATTLE_CLOSE_M,
  BATTLE_FAR_M,
  BATTLE_NOTES,
  BATTLE_SOUNDS,
  BATTLE_VOICES_A_SECOND,
  BATTLE_VOICES_AT_ONCE,
  battleGain,
  pickVoices,
  RUMBLE_FAR_M,
  rumbleOf,
  type BattleHeard,
  COOLDOWN_SHARE, CUE_NOTES, CUE_WET, CUES, cueOfKind, cueOfTicker, cueSeconds, cueSounds, DETUNE_CENTS, GAIN_SPREAD, LOUD_BURST, LOUD_EVERY, newsPace, paceCue, SOFT_CUES, SOFT_GAP, UI_GAP, UI_NOTES, UI_SOUNDS, uiSounds, variationOf, type Cue } from '../../src/shared/sound';
import { hash2 } from '../../src/render/hash';
import { AirMark, airSoundOf } from '../../src/render/fx/air';
import { Weapon } from '../../src/shared/unitLooks';
import cadence from '../fixtures/newsCadence.json';

// PLAN 3.12d AT (critic R3-B6): a cue is asked for on a declaration of war. No audio runs in
// Node: the cue of an event is a function, and the player is given a context that counts.

const row = (i: number, kind: number): TickerRow => ({ i, kind, tick: i, a: 1, b: 2, x: 0, y: 0, an: '=A', bn: '=B', of: '' });

/** An audio context that records what was made on it: its sources (an oscillator or a noise), their pitch, start and stop, each gain's peak, and the levels its parameters were sent gliding to. */
function fakeContext(state: AudioContextState = 'running') {
  const made = { oscillators: [] as { type: string; hz: number; start: number; stop: number }[], peaks: [] as number[], targets: [] as number[], resumed: 0, filters: 0, panners: 0 };
  const param = (onSet: (v: number) => void = () => {}) => {
    let value = 0;
    return {
      get value() {
        return value;
      },
      set value(v: number) {
        value = v;
        onSet(v);
      },
      setValueAtTime: (v: number) => onSet(v),
      linearRampToValueAtTime: (v: number) => onSet(v),
      exponentialRampToValueAtTime: (v: number) => onSet(v),
      setTargetAtTime: (v: number) => {
        made.targets.push(v);
        onSet(v);
      },
      cancelScheduledValues: () => {},
    };
  };
  const node = () => ({ connect: () => {}, disconnect: () => {} });
  const source = (type: string, hzOf?: () => number) => {
    const o = { type, hz: 0, start: 0, stop: 0 };
    made.oscillators.push(o);
    return { o, node: { ...node(), start: (t: number) => (o.start = t), stop: (t: number) => (o.stop = t), hz: hzOf } };
  };
  const ctx = {
    currentTime: 10,
    sampleRate: 8000,
    destination: {},
    state,
    resume: () => {
      made.resumed++;
      ctx.state = 'running';
      return Promise.resolve();
    },
    createGain: () => {
      let peak = 0;
      const at = made.peaks.push(0) - 1;
      return { ...node(), gain: param((v) => (made.peaks[at] = peak = Math.max(peak, v))) };
    },
    createOscillator: () => {
      const { o, node: n } = source('sine');
      return {
        ...n,
        set type(v: string) {
          o.type = v;
        },
        frequency: param((v) => (o.hz ||= v)),
      };
    },
    // A noise note: a buffer's source and a filter after it, whose frequency is the note's.
    createBufferSource: () => {
      const { o, node: n } = source('noise');
      last = o;
      return { ...n, buffer: null, loop: false, loopStart: 0, loopEnd: 0 };
    },
    createBiquadFilter: () => {
      made.filters++;
      const into = last;
      last = null;
      return { ...node(), type: 'lowpass', Q: param(), frequency: param((v) => into && (into.hz ||= v)) };
    },
    createBuffer: (channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c: number) => data[c]! };
    },
    createConvolver: () => ({ ...node(), buffer: null }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createWaveShaper: () => ({ ...node(), curve: null, oversample: 'none' }),
    createStereoPanner: () => {
      made.panners++;
      return { ...node(), pan: param() };
    },
  };
  let last: { hz: number } | null = null;
  return { ctx: ctx as unknown as SoundContext, made };
}

/** No variation: a cue as its notes are written. */
const PLAIN = () => ({ pitch: 1, gain: 1 });
/** The graph's own gains before the first note's: the master, the soft clip's input (R294), the sounds' channel (R307), the cues' channel, the interface's (R292b), the battles' (R292c). */
const BUS_GAINS = 7;

describe('sound cues (PLAN 3.12d)', () => {
  it('every major event has a cue, a declaration of war the war cue, and no other event has one', () => {
    expect(cueOfKind(EventKind.WarDeclared)).toBe('war');
    expect(cueOfKind(EventKind.PeaceSigned)).toBe('peace');
    expect(cueOfKind(EventKind.CapitalCaptured)).toBe('capital');
    expect(cueOfKind(EventKind.NationRevived)).toBe('return');
    for (const k of [EventKind.NationEliminated, EventKind.NationCollapsed, EventKind.NationAnnexed]) expect(cueOfKind(k)).toBe('death');
    // The month's air war (PLAN 5.11a), the quietest.
    for (const k of [EventKind.AirWar, EventKind.AirRaids]) expect(cueOfKind(k)).toBe('air');
    // God Mode's acts (PLAN 7.33b): a nation set down as a return, a town its own.
    expect(cueOfKind(EventKind.NationSpawned)).toBe('return');
    for (const k of [EventKind.CitySpawned, EventKind.CityRazed]) expect(cueOfKind(k)).toBe('town');
    // A forced war's bonds broken (PLAN 7.175a): the war's.
    expect(cueOfKind(EventKind.BondsBroken)).toBe('war');
    // A war left, a revolt (PLAN 7.192).
    expect(cueOfKind(EventKind.WarLeft)).toBe('peace');
    expect(cueOfKind(EventKind.PuppetRevolt)).toBe('war');
    for (const k of Object.values(EventKind)) expect(cueOfKind(k) !== null, `kind ${k}`).toBe(TICKER_KINDS.has(k));
  });

  it('each cue is a few notes that can be heard, over in a second and a half', () => {
    for (const cue of CUES) {
      const notes = CUE_NOTES[cue];
      expect(notes.length, cue).toBeGreaterThanOrEqual(2);
      expect(cueSeconds(cue), cue).toBeGreaterThan(0.3);
      expect(cueSeconds(cue), cue).toBeLessThanOrEqual(1.5);
      for (const n of notes) {
        for (const hz of [n.hz, n.to ?? n.hz]) {
          expect(hz, cue).toBeGreaterThanOrEqual(40);
          expect(hz, cue).toBeLessThanOrEqual(4000);
        }
        expect(n.dur, cue).toBeGreaterThan(0.05);
        expect(n.gain, cue).toBeGreaterThan(0);
        expect(n.gain, cue).toBeLessThanOrEqual(1);
      }
    }
    // No two cues are the same notes.
    expect(new Set(CUES.map((c) => JSON.stringify(CUE_NOTES[c]))).size).toBe(CUES.length);
  });

  it("a world's first message is its past; after it a new row asks for its cue, once", () => {
    const past = [row(3, EventKind.WarDeclared), row(5, EventKind.PeaceSigned)];
    const first = cueOfTicker(past, 1, null);
    expect(first).toEqual({ cue: null, heard: { world: 1, i: 5 } });
    // The same rows again: nothing new.
    expect(cueOfTicker(past, 1, first.heard).cue).toBeNull();
    const war = cueOfTicker([...past, row(8, EventKind.WarDeclared)], 1, first.heard);
    expect(war).toEqual({ cue: 'war', heard: { world: 1, i: 8 } });
    expect(cueOfTicker([...past, row(8, EventKind.WarDeclared)], 1, war.heard).cue).toBeNull();
    // The rows fell out of the ticker's month: what was heard is not forgotten.
    expect(cueOfTicker([], 1, war.heard)).toEqual({ cue: null, heard: { world: 1, i: 8 } });
    // A loaded game is another world: its rows are its past, whatever their numbers.
    expect(cueOfTicker([row(40, EventKind.WarDeclared)], 2, war.heard)).toEqual({ cue: null, heard: { world: 2, i: 40 } });
    // A world with no row yet, and then its first.
    const empty = cueOfTicker([], 3, null);
    expect(cueOfTicker([row(0, EventKind.WarDeclared)], 3, empty.heard).cue).toBe('war');
  });

  it('one cue a message: of several new rows the first in the order of the cues', () => {
    const heard = { world: 1, i: 0 };
    const rows = [row(1, EventKind.PeaceSigned), row(2, EventKind.NationRevived), row(3, EventKind.CapitalCaptured), row(4, EventKind.NationAnnexed), row(5, EventKind.PeaceSigned)];
    expect(cueOfTicker(rows, 1, heard).cue).toBe('death');
    expect(cueOfTicker([...rows, row(6, EventKind.WarDeclared)], 1, heard).cue).toBe('war');
    expect(cueOfTicker(rows.slice(0, 3), 1, heard).cue).toBe('capital');
    expect(cueOfTicker(rows.slice(0, 2), 1, heard).cue).toBe('return');
    expect(cueOfTicker(rows.slice(0, 1), 1, heard).cue).toBe('peace');
    // Rows already heard do not count.
    expect(cueOfTicker(rows, 1, { world: 1, i: 4 }).cue).toBe('peace');
  });

  // PLAN 3.12Rh2: at Max speed a message spans a fortnight and the ticker holds its last five
  // rows. The message's news is the kinds of every major row since the message before.
  it('a war followed by seven captured capitals in one message is the war cue: the news, not the five rows', () => {
    const heard = { world: 1, i: 0 };
    const log = [row(1, EventKind.WarDeclared), ...[2, 3, 4, 5, 6, 7, 8].map((i) => row(i, EventKind.CapitalCaptured))];
    const news = [EventKind.WarDeclared, EventKind.CapitalCaptured];
    expect(cueOfTicker(log.slice(-5), 1, heard, news)).toEqual({ cue: 'war', heard: { world: 1, i: 8 } });
    // News whose rows are all older than the ticker's month, or behind an event the ticker does not tell twice.
    expect(cueOfTicker([], 1, heard, [EventKind.PeaceSigned, EventKind.NationRevived]).cue).toBe('return');
    // No news and no new row; and a kind that has no cue.
    expect(cueOfTicker(log.slice(-5), 1, { world: 1, i: 8 }, []).cue).toBeNull();
    expect(cueOfTicker([], 1, heard, [EventKind.AllianceJoined]).cue).toBeNull();
    // A world's first message is its past, whatever it carries.
    expect(cueOfTicker(log.slice(-5), 2, heard, news).cue).toBeNull();
    expect(cueOfTicker(log.slice(-5), 1, null, news).cue).toBeNull();
    const { ctx } = fakeContext();
    const sound = new Sound(() => ctx);
    sound.unlock();
    sound.onTicker([], 1, []);
    sound.onTicker(log.slice(-5), 1, news);
    expect(sound.asked).toEqual(['war']);
  });

  it('a declaration of war asks the player for the war cue, and its notes are given to the context', () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN);
    sound.unlock();
    sound.onTicker([], 1);
    expect(sound.asked).toEqual([]);
    sound.onTicker([row(0, EventKind.WarDeclared)], 1);
    expect(sound.asked).toEqual(['war']);
    expect(sound.sounded).toBe(1);
    // Each note a source: an oscillator at its pitch, or a noise whose filter is at it (R292a).
    expect(made.oscillators.map((o) => [o.type, o.hz])).toEqual(CUE_NOTES.war.map((n) => [n.wave, n.hz]));
    expect(made.filters).toBe(CUE_NOTES.war.filter((n) => n.wave === 'noise' || n.lp !== undefined).length);
    // Each note starts after now and stops after it starts.
    for (const o of made.oscillators) {
      expect(o.start).toBeGreaterThan(10);
      expect(o.stop).toBeGreaterThan(o.start);
    }
    // The same message again is no news.
    sound.onTicker([row(0, EventKind.WarDeclared)], 1);
    expect(sound.asked).toEqual(['war']);
  });

  it('the sounds have their own volume under the master, and the event sounds can be turned off (R307)', () => {
    const { ctx } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN);
    sound.unlock();
    sound.soundVolume = 0.25;
    expect(sound.masterGain).toBeCloseTo(0.5 * MASTER, 9);
    // The event sounds off: no cue is asked for; on again, it is.
    sound.cuesOn = false;
    sound.play('war');
    expect(sound.asked).toEqual([]);
    sound.cuesOn = true;
    sound.play('war');
    expect(sound.asked).toEqual(['war']);
    // The sounds at 0: no cue and no interface sound; the master (the music's way out) untouched.
    sound.soundVolume = 0;
    sound.play('peace');
    sound.ui('click');
    expect(sound.asked).toEqual(['war']);
    expect(sound.uiAsked).toEqual([]);
    expect(sound.masterGain).toBeCloseTo(0.5 * MASTER, 9);
  });

  it('the volume scales every note, and a muted cue is not asked for', () => {
    // The volume is the master gain's (R292a): every note goes through it, the room's echo too.
    const peaks = (volume: number): { master: number; notes: number[] } => {
      const { ctx, made } = fakeContext();
      const sound = new Sound(() => ctx, PLAIN);
      sound.volume = volume;
      sound.unlock();
      sound.play('war');
      // The master, the channels, the room's send, then a gain a note.
      return { master: sound.masterGain!, notes: made.peaks.slice(BUS_GAINS + 1) };
    };
    const full = peaks(1);
    const quarter = peaks(0.25);
    expect(full.notes.length).toBe(CUE_NOTES.war.length);
    expect(full.master).toBeCloseTo(MASTER, 9);
    expect(quarter.master / full.master).toBeCloseTo(0.25, 6);
    full.notes.forEach((p, i) => {
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThanOrEqual(1);
      expect(p).toBeCloseTo(CUE_NOTES.war[i]!.gain, 9);
      expect(quarter.notes[i]).toBeCloseTo(p, 9);
    });
    // A volume chosen after the press, and the mute, are the master's at once: a note sounding is taken down too.
    const { ctx: c2 } = fakeContext();
    const later = new Sound(() => c2, PLAIN);
    later.unlock();
    later.volume = 0.25;
    expect(later.masterGain).toBeCloseTo(0.25 * MASTER, 9);
    later.muted = true;
    expect(later.masterGain).toBe(0);
    later.muted = false;
    expect(later.masterGain).toBeCloseTo(0.25 * MASTER, 9);

    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx);
    sound.unlock();
    sound.muted = true;
    sound.onTicker([], 1);
    sound.onTicker([row(0, EventKind.WarDeclared)], 1);
    expect(sound.asked).toEqual([]);
    expect(made.oscillators).toEqual([]);
    // Unmuted, the war that was muted is not sounded late: the next news is.
    sound.muted = false;
    sound.onTicker([row(0, EventKind.WarDeclared)], 1);
    expect(sound.asked).toEqual([]);
    sound.onTicker([row(0, EventKind.WarDeclared), row(1, EventKind.PeaceSigned)], 1);
    expect(sound.asked).toEqual(['peace']);
  });

  it('before the first press a cue is asked for and not sounded; a suspended context is resumed; no audio at all is silence', () => {
    const { ctx, made } = fakeContext('suspended');
    const sound = new Sound(() => ctx);
    sound.play('war');
    expect(sound.asked).toEqual(['war']);
    expect(sound.sounded).toBe(0);
    sound.unlock();
    expect(made.resumed).toBe(1);
    // The cue asked for before the press was dropped, not kept.
    expect(made.oscillators).toEqual([]);
    sound.play('peace');
    expect(sound.sounded).toBe(1);

    const none = new Sound(() => {
      throw new Error('no audio');
    });
    none.unlock();
    none.play('war');
    expect(none.asked).toEqual(['war']);
    expect(none.sounded).toBe(0);
  });

  // ROADMAP R292a: the cooldown of the news, and a cue's variation.
  it('a cue as loud or louder still sounding holds a cue; a louder one never waits', () => {
    // A run of captured capitals at Max: the second within 80 % of the drum's length is held, the third after it sounds.
    const drum = cueSeconds('capital');
    expect(cueSounds('capital', 1, 'capital', 1 - drum * COOLDOWN_SHARE * 0.5)).toBe(false);
    expect(cueSounds('capital', 1, 'capital', 1 - drum * COOLDOWN_SHARE)).toBe(true);
    // A town after a war: held; a war or a nuke after a town: at once, whatever the time.
    expect(cueSounds('town', 1, 'war', 0.9)).toBe(false);
    expect(cueSounds('war', 1, 'town', 0.999)).toBe(true);
    expect(cueSounds('nuke', 1, 'peace', 1)).toBe(true);
    expect(cueSounds('peace', 1, null, -Infinity)).toBe(true);

    let t = 0;
    const { ctx } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.onTicker([], 1);
    sound.onTicker([row(0, EventKind.CapitalCaptured)], 1);
    t = 0.2;
    sound.onTicker([row(1, EventKind.CapitalCaptured)], 1);
    t = 0.25;
    sound.onTicker([row(2, EventKind.WarDeclared)], 1);
    t = 0.3;
    sound.onTicker([row(3, EventKind.CityRazed)], 1);
    t = 2;
    sound.onTicker([row(4, EventKind.CityRazed)], 1);
    expect(sound.asked).toEqual(['capital', 'war', 'town']);
    expect(sound.held).toBe(2);
    expect(sound.sounded).toBe(3);
  });

  // ROADMAP R311 (ADR-1225 (2) and (3)): the news at speed.
  /** The cues of `cues` (seconds, cue) that sound, through the pace from nothing sounded. */
  const paced = (cues: readonly (readonly [number, Cue])[]): [number, Cue][] => {
    let pace = newsPace();
    const out: [number, Cue][] = [];
    for (const [t, cue] of cues) {
      const p = paceCue(cue, t, pace);
      pace = p.pace;
      if (p.sounds) out.push([t, cue]);
    }
    return out;
  };

  it('at speed: of the soft cues one in six seconds; of the loud three with no wait, then one in five; the nuke always (R311)', () => {
    expect([...SOFT_CUES]).toEqual(['town', 'air']);
    // A soft cue, then none for `SOFT_GAP` seconds, the town's or the air's; then one again.
    expect(paced([[0, 'town'], [2, 'air'], [4, 'town'], [SOFT_GAP - 0.01, 'air'], [SOFT_GAP, 'air'], [SOFT_GAP + 3, 'town'], [2 * SOFT_GAP, 'town']])).toEqual([[0, 'town'], [SOFT_GAP, 'air'], [2 * SOFT_GAP, 'town']]);
    // A loud cue between them is not one of theirs, and waits for none of them.
    expect(paced([[0, 'town'], [1, 'war'], [3, 'town'], [SOFT_GAP, 'air']])).toEqual([[0, 'town'], [1, 'war'], [SOFT_GAP, 'air']]);
    // The loud ones, a war a second (each clear of the cooldown): `LOUD_BURST` as they come, then one each `LOUD_EVERY` seconds.
    expect(LOUD_BURST).toBe(3);
    expect(LOUD_EVERY).toBe(5);
    const wars = Array.from({ length: 12 }, (_, i): [number, Cue] => [i, 'war']);
    expect(paced(wars).map(([t]) => t)).toEqual([0, 1, 2, 5, 10]);
    // Three at once, each louder than the last (the cooldown holds none of them); the bucket is empty for the next.
    const burst: [number, Cue][] = [[0, 'capital'], [0.1, 'death'], [0.2, 'war']];
    expect(paced(burst)).toEqual(burst);
    expect(paced([...burst, [2, 'peace'], [3, 'capital'], [4, 'war'], [5.2, 'return']])).toEqual([...burst, [5.2, 'return']]);
    // The nuke always sounds and takes none of the bucket: after three, after itself a cooldown later, and a war still has its place.
    expect(paced([...burst, [0.3, 'nuke'], [2, 'nuke'], [3.5, 'nuke']]).length).toBe(6);
    expect(paced([[0, 'nuke'], [2, 'war'], [3, 'war'], [4, 'war'], [5, 'war']]).map(([t]) => t)).toEqual([0, 2, 3, 4]);
    // The cooldown is kept: within it a louder one is not held by it, a quieter or an equal one is.
    expect(paced([[0, 'capital'], [0.1, 'capital'], [0.2, 'peace'], [0.3, 'war'], [0.4, 'town']])).toEqual([[0, 'capital'], [0.3, 'war']]);
    // A soft cue takes nothing of the loud ones' bucket.
    let pace = newsPace();
    for (const [t, cue] of [[0, 'town'], [7, 'air'], [14, 'town']] as const) pace = paceCue(cue, t, pace).pace;
    expect(pace.loud).toBe(LOUD_BURST);

    // Through the sound, on its clock: a town a second for 13 s is three knocks, the rest held; a war is heard among them.
    let t = 0;
    const { ctx } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.onTicker([], 1);
    let rows = 0;
    for (let i = 0; i < 13; i++) {
      t = i;
      sound.onTicker([row(rows++, EventKind.CityRazed)], 1);
      if (i === 8) {
        t = 8.5;
        sound.onTicker([row(rows++, EventKind.WarDeclared)], 1);
      }
    }
    // The knocks at 0, 6 and 12 s; held: five and two for the gap, one under the war (the cooldown), two more for the gap.
    expect(sound.asked).toEqual(['town', 'town', 'war', 'town']);
    expect(sound.held).toBe(10);
  });

  it('a tally in the news asks for nothing; its row on the ticker does (R311)', () => {
    const heard = { world: 1, i: 0 };
    for (const kind of REPORT_KINDS) expect(cueOfTicker([], 1, heard, [kind]).cue, `kind ${kind}`).toBeNull();
    expect(cueOfTicker([], 1, heard, [EventKind.AirRaids, EventKind.AirWar]).cue).toBeNull();
    // Other news with it is heard as it was.
    expect(cueOfTicker([], 1, heard, [EventKind.AirWar, EventKind.CitySpawned]).cue).toBe('town');
    expect(cueOfTicker([], 1, heard, [EventKind.AirWar, EventKind.PeaceSigned]).cue).toBe('peace');
    // The tally's row new on the ticker (R280: it is there only with no headline): the air's cue.
    expect(cueOfTicker([row(1, EventKind.AirWar)], 1, heard, [EventKind.AirWar])).toEqual({ cue: 'air', heard: { world: 1, i: 1 } });
    expect(cueOfTicker([row(1, EventKind.AirWar)], 1, { world: 1, i: 1 }, [EventKind.AirWar]).cue).toBeNull();
  });

  // The running game before R311, watched for 90 s at each of three speeds in two worlds: at four days a second 37 and 50
  // cues, the music down under them 50 and 75 % of the time (a cue's length and 0.4 s); at Max 57 and 76, 67 and 96 %.
  it('the running game through the pace: at the default speed as it was, at speed the music down a third of the time or less (R311)', () => {
    const windows = cadence.windows as unknown as { world: string; speed: 'x5' | 'x7' | 'max'; seconds: number; cues: [number, Cue][] }[];
    expect(windows.map((w) => `${w.world} ${w.speed}: ${w.cues.length}`)).toEqual(['the replay from 1941 x5: 4', 'the replay from 1941 x7: 37', 'the replay from 1941 max: 57', '1938, seed 99 x5: 17', '1938, seed 99 x7: 50', '1938, seed 99 max: 76']);
    /** The share of `seconds` the music is down under `cues`: each from its start for its length and 0.4 s; `soft`: under the soft ones too, as before R311. */
    const down = (cues: readonly [number, Cue][], seconds: number, soft = false): number => {
      let total = 0;
      let end = -Infinity;
      for (const [t, cue] of cues) {
        if (!soft && SOFT_CUES.has(cue)) continue;
        const to = t + cueSeconds(cue) + 0.4;
        total += Math.max(0, to - Math.max(t, end));
        end = Math.max(end, to);
      }
      return total / seconds;
    };
    const rows: string[] = [];
    for (const w of windows) {
      const out = paced(w.cues);
      const loud = (cues: readonly [number, Cue][]): number => cues.filter(([, c]) => !SOFT_CUES.has(c)).length;
      const soft = out.length - loud(out);
      rows.push(`${w.world} ${w.speed}: loud ${loud(out)} of ${loud(w.cues)}, soft ${soft} of ${w.cues.length - loud(w.cues)}, the music down ${(down(out, w.seconds) * 100).toFixed(0)} % of the time (${(down(w.cues, w.seconds, true) * 100).toFixed(0)} % before)`);
      // At a day a second the bucket holds no loud cue: every one sounds as before.
      if (w.speed === 'x5') expect(loud(out), `${w.world} ${w.speed}`).toBe(loud(w.cues));
      else expect(down(out, w.seconds), `${w.world} ${w.speed}`).toBeLessThanOrEqual(0.35);
      expect((soft * 60) / w.seconds, `${w.world} ${w.speed}`).toBeLessThanOrEqual(10);
      // The nuke is never held (none in these windows: the rule's own test has it).
      expect(out.filter(([, c]) => c === 'nuke').length).toBe(w.cues.filter(([, c]) => c === 'nuke').length);
    }
    process.stderr.write(rows.join('\n') + '\n');
  });

  it('the battles dip under every cue, a soft one too (R294; R311 takes the music out from under a soft cue, `music.test.ts`)', () => {
    for (const cue of CUES) {
      const { ctx, made } = fakeContext();
      const sound = new Sound(() => ctx, PLAIN);
      sound.unlock();
      expect(made.targets, cue).not.toContain(BATTLE_DUCK);
      sound.play(cue);
      expect(sound.sounded, cue).toBe(1);
      expect(made.targets, cue).toContain(BATTLE_DUCK);
    }
  });

  it('a cue played again is a little detuned and quieter, its chord kept, its notes over by 1.5 s; the bells ring in the room', () => {
    const vs = Array.from({ length: 400 }, (_, n) => variationOf(hash2(n, 0x50d)));
    const cents = vs.map((v) => 1200 * Math.log2(v.pitch));
    expect(Math.max(...cents)).toBeLessThanOrEqual(DETUNE_CENTS);
    expect(Math.min(...cents)).toBeGreaterThanOrEqual(-DETUNE_CENTS);
    // Spread over the whole range, not one value.
    expect(Math.max(...cents) - Math.min(...cents)).toBeGreaterThan(DETUNE_CENTS);
    for (const v of vs) {
      expect(v.gain).toBeGreaterThanOrEqual(1 - GAIN_SPREAD);
      expect(v.gain).toBeLessThanOrEqual(1);
    }
    // Two plays of one cue: every note by the same factor.
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx);
    sound.unlock();
    sound.play('peace');
    sound.play('peace');
    const n = CUE_NOTES.peace.length;
    const first = made.oscillators.slice(0, n).map((o) => o.hz);
    const second = made.oscillators.slice(n).map((o) => o.hz);
    const k = second[0]! / first[0]!;
    expect(k).not.toBe(1);
    second.forEach((hz, i) => expect(hz / first[i]!).toBeCloseTo(k, 9));
    // The echo: every cue sends some, the bells and the blast the most, the knocks the least.
    for (const cue of CUES) {
      expect(CUE_WET[cue]).toBeGreaterThan(0);
      expect(CUE_WET[cue]).toBeLessThanOrEqual(CUE_WET.peace);
      expect(CUE_WET[cue]).toBeGreaterThanOrEqual(CUE_WET.town);
    }
  });

  // ROADMAP R292b: the interface's sounds.
  it('an interface sound is short, its own channel, never the news, louder ones first, and can be turned off', () => {
    for (const u of UI_SOUNDS) {
      expect(UI_NOTES[u].length, u).toBeGreaterThanOrEqual(2);
      for (const n of UI_NOTES[u]) {
        expect(n.at + n.dur, u).toBeLessThanOrEqual(0.3);
        expect(n.gain, u).toBeGreaterThan(0);
        expect(n.gain, u).toBeLessThanOrEqual(1);
      }
    }
    expect(new Set(UI_SOUNDS.map((u) => JSON.stringify(UI_NOTES[u]))).size).toBe(UI_SOUNDS.length);
    // A press that selects: the select after the click, at once; a click after a select within the gap: not.
    expect(uiSounds('select', 1, 'click', 0.99)).toBe(true);
    expect(uiSounds('click', 1, 'select', 1 - UI_GAP / 2)).toBe(false);
    expect(uiSounds('click', 1, 'select', 1 - UI_GAP * 1.01)).toBe(true);
    expect(uiSounds('refused', 1, 'order', 1)).toBe(true);

    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.ui('click');
    t = 0.01;
    sound.ui('click');
    sound.ui('order');
    t = 0.02;
    sound.ui('refused');
    expect(sound.uiAsked).toEqual(['click', 'order', 'refused']);
    expect(sound.uiSounded).toBe(3);
    expect(made.oscillators.length).toBe(UI_NOTES.click.length + UI_NOTES.order.length + UI_NOTES.refused.length);
    expect(sound.asked).toEqual([]);
    expect(sound.sounded).toBe(0);
    // Off, or muted: nothing.
    t = 1;
    sound.uiOn = false;
    sound.ui('click');
    sound.uiOn = true;
    sound.muted = true;
    sound.ui('click');
    expect(sound.uiAsked.length).toBe(3);
  });

  // ROADMAP R292c: the battles in view.
  it('a battle is louder as the camera comes down, silent at world zoom; the heaviest of more than the cap are heard', () => {
    expect(battleGain(BATTLE_FAR_M * 1.01)).toBe(0);
    expect(battleGain(BATTLE_FAR_M)).toBeCloseTo(0.35, 9);
    // R294: louder close (1 before; 2.4 at R294, 1.6 since R296 paid for a tank gun's longer roll: the fight's loudness is
    // soundRender's bar).
    expect(battleGain(BATTLE_CLOSE_M)).toBeCloseTo(BATTLE_CLOSE_GAIN, 9);
    expect(battleGain(1)).toBe(BATTLE_CLOSE_GAIN);
    expect(BATTLE_CLOSE_GAIN).toBeGreaterThan(1);
    expect(battleGain(100)).toBeGreaterThan(battleGain(300));
    // The rumble: at T2 from the fire, at T1 from the formations in contact (half at most), none at world zoom.
    expect(rumbleOf(RUMBLE_FAR_M * 1.01, 100, 100)).toBe(0);
    expect(rumbleOf(1000, 0, 30)).toBeCloseTo(0.5, 9);
    expect(rumbleOf(1000, 0, 0)).toBe(0);
    expect(rumbleOf(300, 40, 0)).toBeCloseTo(battleGain(300), 9);
    // The rumble no louder close than full (R294: the guns louder, not it).
    expect(rumbleOf(20, 400, 0)).toBe(1);
    expect(rumbleOf(100, 0, 50)).toBe(0);
    for (const k of BATTLE_SOUNDS) {
      expect(BATTLE_NOTES[k].length, k).toBeGreaterThanOrEqual(2);
      for (const n of BATTLE_NOTES[k]) expect(n.at + n.dur, k).toBeLessThanOrEqual(1.2);
    }

    const v = (kind: number, at: number) => ({ kind, at, pan: 0.5 });
    // Twelve rifles, a ship's gun, two shells: the gun, the shells, two crackles; never more than the cap or the room.
    const many = [...Array.from({ length: 12 }, (_, i) => v(0, i)), v(2, 50), v(3, 60), v(2, 40)];
    expect(pickVoices(many, 99).map((x) => [x.kind, x.at])).toEqual([[3, 60], [2, 40], [2, 50], [0, 0], [0, 1]]);
    expect(pickVoices(Array.from({ length: 30 }, (_, i) => v(1, i)), 99).length).toBe(BATTLE_VOICES_AT_ONCE);
    expect(pickVoices(many, 2).length).toBe(2);
    expect(pickVoices(many, -3)).toEqual([]);
  });

  it('the battles sound capped a second, panned, off when muted, turned off, paused or before the press', () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN);
    const heard = (now: number, over: Partial<BattleHeard> = {}): BattleHeard => ({
      now,
      metresPerPx: 100,
      voices: Array.from({ length: 10 }, (_, i) => ({ kind: 1, at: now + i * 30, pan: i / 9 })),
      engaged: 0,
      paused: false,
      ...over,
    });
    // Before the press: nothing.
    sound.battle(heard(0));
    expect(sound.battleVoices).toBe(0);
    sound.unlock();
    // Ten snapshots a second of ten shots each: the cap of the second, whatever comes.
    for (let i = 0; i < 10; i++) sound.battle(heard(i * 100));
    expect(sound.battleVoices).toBe(BATTLE_VOICES_A_SECOND);
    expect(made.panners).toBe(BATTLE_VOICES_A_SECOND);
    expect(sound.rumbleLevel).toBeGreaterThan(0.3);
    // A second later the next is heard again.
    sound.battle(heard(2100));
    expect(sound.battleVoices).toBe(BATTLE_VOICES_A_SECOND + BATTLE_VOICES_AT_ONCE);
    const at = sound.battleVoices;
    // Paused, muted, off, at world zoom: no voice, and the rumble falls.
    sound.battle(heard(4000, { paused: true }));
    expect(sound.rumbleLevel).toBe(0);
    sound.muted = true;
    sound.battle(heard(6000));
    sound.muted = false;
    sound.battleOn = false;
    sound.battle(heard(8000));
    sound.battleOn = true;
    sound.battle(heard(10000, { metresPerPx: 5000 }));
    expect(sound.battleVoices).toBe(at);
    expect(sound.rumbleLevel).toBe(0);
    // At T1 the formations in contact are a rumble, with no voice.
    sound.battle(heard(12000, { metresPerPx: 1000, voices: [], engaged: 30 }));
    expect(sound.rumbleLevel).toBeCloseTo(0.5, 9);
    expect(sound.battleVoices).toBe(at);
    // None of it the news's.
    expect(sound.asked).toEqual([]);
    expect(sound.sounded).toBe(0);
  });

  // ROADMAP R292d: what the view hands the sound is the sound of that weapon and that air mark.
  it("a shot's weapon and an air mark are their own battle sound; a strike's hits are not heard twice", () => {
    expect(BATTLE_SOUNDS[Weapon.smallArms]).toBe('smallArms');
    expect(BATTLE_SOUNDS[Weapon.cannon]).toBe('cannon');
    expect(BATTLE_SOUNDS[Weapon.shell]).toBe('shell');
    expect(BATTLE_SOUNDS[Weapon.naval]).toBe('naval');
    expect(BATTLE_SOUNDS[Weapon.torpedo]).toBe('torpedo');
    expect(BATTLE_SOUNDS[airSoundOf(AirMark.fight)!]).toBe('dogfight');
    expect(BATTLE_SOUNDS[airSoundOf(AirMark.bombs)!]).toBe('bombs');
    expect(BATTLE_SOUNDS[airSoundOf(AirMark.flak)!]).toBe('flak');
    expect(airSoundOf(AirMark.hit)).toBeNull();
  });

  // R294: the last stage bends what is over the knee toward full scale and never past it; under it, nothing changes.
  it('the soft clip is straight under its knee, rising, and under 0.99 at twice full scale', () => {
    const c = softClip();
    const at = (x: number): number => c[Math.round(((x + 2) / 4) * (c.length - 1))]!;
    for (const x of [0, 0.1, -0.3, CLIP_KNEE * 0.99]) expect(at(x)).toBeCloseTo(x, 3);
    for (let i = 1; i < c.length; i++) expect(c[i]!).toBeGreaterThanOrEqual(c[i - 1]!);
    expect(at(2)).toBeLessThan(0.99);
    expect(at(-2)).toBeGreaterThan(-0.99);
    expect(at(1)).toBeGreaterThan(0.8);
  });

  // R294: a tank gun's, artillery's and a ship's shell is heard landing as its tracer lands on the map (`LOOKS[...].flight`).
  it('a shell is heard landing when its tracer lands', () => {
    for (const [s, w] of [['cannon', Weapon.cannon], ['shell', Weapon.shell], ['naval', Weapon.naval]] as const) {
      expect(BATTLE_NOTES[s].some((n) => n.at > 0 && Math.abs(n.at - LOOKS[w].flight / 1000) < 1e-9), s).toBe(true);
    }
  });
});

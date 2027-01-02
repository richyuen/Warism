import { describe, expect, it, vi } from 'vitest';
import { LOOKS } from '../../src/render/fx/fire';
import { VOLUMES } from '../../src/app/settings';
import { BATTLE_DUCK, CLIP_KNEE, CLIP_TOP, MASTER, NOISE_SECONDS, softClip, Sound, type SoundContext } from '../../src/app/sound';
import { EventKind } from '../../src/shared/events';
import { ALERT_KINDS, REPORT_KINDS, TICKER_KINDS, type TickerRow } from '../../src/shared/history';
import { ACT_NOTES, ACT_SOUNDS, ACT_WET, STEP_GAP } from '../../src/shared/sound';
import {
  BATTLE_CLOSE_GAIN,
  BATTLE_CLOSE_M,
  BATTLE_DETUNE,
  BATTLE_FAR_M,
  BATTLE_NOTES,
  BATTLE_SHAPES,
  BATTLE_SOUNDS,
  BATTLE_VOICES_A_SECOND,
  BATTLE_VOICES_AT_ONCE,
  BATTLE_WET,
  battleGain,
  battlePlay,
  battleShape,
  FAR_FULL_ENGAGED,
  FAR_FULL_KM,
  FAR_NONE_KM,
  FAR_NOTES,
  FAR_OLD_NOTES,
  FAR_SOUNDS,
  farGain,
  farLevel,
  farShare,
  farVoiceOf,
  OLD_FLIGHT,
  pickVoices,
  POWDER_SOUNDS,
  RIFLES_SECONDS,
  RUMBLE_FAR_M,
  rumbleOf,
  shotSound,
  type BattleHeard,
  type Note,
  CALL_GONGS, CALL_NOTES, CALL_SECONDS, callOfAlerts, callPace, COOLDOWN_SHARE, CUE_DETUNE, CUE_NOTES, cuePitch, CUE_WET, CUES, cueOfAlert, cueOfKind, cueOfNews, cueOfTicker, cueSeconds, cueSounds, DETUNE_CENTS, GAIN_SPREAD, LOUD_BURST, LOUD_EVERY, newsPace, NUCLEAR_CUES, OVER_ALERT, paceCall, paceCue, SOFT_CUES, SOFT_GAP, SPEED_STEPS, speedPitch, UI_GAP, UI_NOTES, UI_SOUNDS, uiSounds, variationOf, VOLUME_DB, VOLUME_DEFAULT, volumeGain, type Cue, type UiSound } from '../../src/shared/sound';
import { SPEED_LEVELS } from '../../src/shared/speed';
import { hash2 } from '../../src/render/hash';
import { AirMark, airSoundOf } from '../../src/render/fx/air';
import { Weapon } from '../../src/shared/unitLooks';
import cadence from '../fixtures/newsCadence.json';

// PLAN 3.12d AT (critic R3-B6): a cue is asked for on a declaration of war. No audio runs in
// Node: the cue of an event is a function, and the player is given a context that counts.

const row = (i: number, kind: number): TickerRow => ({ i, kind, tick: i, a: 1, b: 2, x: 0, y: 0, an: '=A', bn: '=B', of: '' });

/** An audio context that records what was made on it: its sources (an oscillator or a noise), their pitch, start and stop (and where in its buffer a noise began), each gain's peak, and the levels its parameters were sent gliding to. */
function fakeContext(state: AudioContextState = 'running') {
  const made = { oscillators: [] as { type: string; hz: number; start: number; stop: number; offset: number }[], peaks: [] as number[], targets: [] as number[], pans: [] as number[], resumed: 0, filters: 0, panners: 0, shapers: [] as { curve: Float32Array | null; oversample: string }[] };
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
    const o = { type, hz: 0, start: 0, stop: 0, offset: 0 };
    made.oscillators.push(o);
    return {
      o,
      node: {
        ...node(),
        start: (t: number, offset = 0) => {
          o.start = t;
          o.offset = offset;
        },
        stop: (t: number) => (o.stop = t),
        hz: hzOf,
      },
    };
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
    createWaveShaper: () => {
      const s = { ...node(), curve: null as Float32Array | null, oversample: 'none' };
      made.shapers.push(s);
      return s;
    },
    createStereoPanner: () => {
      made.panners++;
      return { ...node(), pan: param((v) => made.pans.push(v)) };
    },
  };
  let last: { hz: number } | null = null;
  return { ctx: ctx as unknown as SoundContext, made };
}

/** No variation: a cue as its notes are written. */
const PLAIN = () => ({ pitch: 1, gain: 1 });
/** The graph's own gains before the first note's: the drive, the main volume (R316), the soft clip's input (R294), its bound's (R327), the sounds' channel (R307), the cues' channel, the interface's (R292b), the battles' (R292c) and their duck (R294). */
const BUS_GAINS = 9;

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
    // God Mode's giant pancake (ROADMAP R422).
    expect(cueOfKind(EventKind.PancakeLanded)).toBe('capital');
    expect(cueOfKind(EventKind.PancakeGone)).toBe('town');
    // A forced war's bonds broken (PLAN 7.175a): the war's.
    expect(cueOfKind(EventKind.BondsBroken)).toBe('war');
    // A war left, a revolt (PLAN 7.192).
    expect(cueOfKind(EventKind.WarLeft)).toBe('peace');
    expect(cueOfKind(EventKind.PuppetRevolt)).toBe('war');
    // A battle won (R527): an army broken, the capital's fall as God's Breakthrough.
    for (const k of [EventKind.GodBreakthrough, EventKind.MajorBattleEnded, EventKind.FortressFell]) expect(cueOfKind(k)).toBe('capital');
    // Nuclear news (R317): a strike the blast; a bomber stopped and a new nuclear power the alarm.
    expect(cueOfKind(EventKind.NukeCasualties)).toBe('nuke');
    for (const k of [EventKind.NukeIntercepted, EventKind.NuclearPower]) expect(cueOfKind(k)).toBe('alarm');
    for (const k of Object.values(EventKind)) expect(cueOfKind(k) !== null, `kind ${k}`).toBe(TICKER_KINDS.has(k));
  });

  // ROADMAP R317 (ADR-1225 (5)): until it a bomber stopped short and a new nuclear power played the strike's blast, the
  // loudest cue there is. The two have the alarm, second of the cues; the blast is a strike's alone, and of the two in
  // one message it is the one heard.
  it('nuclear news with no blast is the alarm; a strike and a new power in one message sound the nuke (R317)', () => {
    expect(CUES.slice(0, 3)).toEqual(['nuke', 'alarm', 'war']);
    expect(CUES.length).toBe(9);
    // No other kind asks for the blast, none but the two for the alarm.
    const asks = (cue: Cue): number[] => Object.values(EventKind).filter((k) => cueOfKind(k) === cue);
    expect(asks('nuke')).toEqual([EventKind.NukeCasualties]);
    expect(asks('alarm').sort((a, b) => a - b)).toEqual([EventKind.NukeIntercepted, EventKind.NuclearPower].sort((a, b) => a - b));

    const heard = { world: 1, i: 0 };
    // By the ticker's new rows: each of the two alone, and over a war of the same message; a strike over them, whichever came first.
    expect(cueOfTicker([row(1, EventKind.NuclearPower)], 1, heard).cue).toBe('alarm');
    expect(cueOfTicker([row(1, EventKind.NukeIntercepted)], 1, heard).cue).toBe('alarm');
    expect(cueOfTicker([row(1, EventKind.WarDeclared), row(2, EventKind.NuclearPower), row(3, EventKind.CapitalCaptured)], 1, heard).cue).toBe('alarm');
    expect(cueOfTicker([row(1, EventKind.NuclearPower), row(2, EventKind.NukeCasualties)], 1, heard).cue).toBe('nuke');
    expect(cueOfTicker([row(1, EventKind.NukeCasualties), row(2, EventKind.NuclearPower), row(3, EventKind.NukeIntercepted)], 1, heard).cue).toBe('nuke');
    // By the message's news, whose rows the ticker need not have (Max speed).
    expect(cueOfTicker([], 1, heard, [EventKind.NuclearPower, EventKind.NukeCasualties]).cue).toBe('nuke');
    expect(cueOfTicker([], 1, heard, [EventKind.NukeCasualties, EventKind.NukeIntercepted]).cue).toBe('nuke');
    expect(cueOfTicker([], 1, heard, [EventKind.WarDeclared, EventKind.NukeIntercepted]).cue).toBe('alarm');
    expect(cueOfTicker([row(1, EventKind.NuclearPower)], 1, heard, [EventKind.NukeCasualties]).cue).toBe('nuke');

    // Through the sound: one cue for the message of the two, the nuke; a new power alone, the alarm, its notes given to the context.
    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.onTicker([], 1);
    sound.onTicker([row(0, EventKind.NuclearPower), row(1, EventKind.NukeCasualties)], 1, [EventKind.NuclearPower, EventKind.NukeCasualties]);
    expect(sound.asked).toEqual(['nuke']);
    expect(sound.sounded).toBe(1);
    const before = made.oscillators.length;
    t = 10;
    sound.onTicker([row(2, EventKind.NuclearPower)], 1, [EventKind.NuclearPower]);
    expect(sound.asked).toEqual(['nuke', 'alarm']);
    expect(made.oscillators.slice(before).map((o) => [o.type, o.hz])).toEqual(CUE_NOTES.alarm.map((n) => [n.wave, n.hz]));
    t = 20;
    sound.onTicker([row(3, EventKind.NukeIntercepted)], 1, [EventKind.NukeIntercepted]);
    expect(sound.asked).toEqual(['nuke', 'alarm', 'alarm']);
    expect(sound.held).toBe(0);
  });

  // ROADMAP R318 (ADR-1225, the user's "A sound for your nation"): an alert of the nation played (R281) sounded as any
  // nation's news. A call before its cue, a field telephone's ring: once for a message with an alert not told before.
  it("the played nation's alert: the call, then its event's cue, once; none watching, none for the past, none with the event sounds off (R318)", () => {
    // The call's notes: nine strokes 28 ms apart on two gongs in turn, each with a high partial; short as an interface sound.
    expect(CALL_NOTES.length).toBe(18);
    expect(CALL_SECONDS).toBeCloseTo(0.29, 9);
    for (const n of CALL_NOTES) {
      expect(n.wave).toBe('sine');
      expect(n.gain).toBeGreaterThan(0);
      expect(n.gain).toBeLessThanOrEqual(1);
      expect(n.at + n.dur).toBeLessThanOrEqual(0.3);
    }
    const strokes = CALL_NOTES.filter((n) => CALL_GONGS.includes(n.hz));
    expect(strokes.map((n) => n.at)).toEqual([0, 0.028, 0.056, 0.084, 0.112, 0.14, 0.168, 0.196, 0.224]);
    expect(strokes.map((n) => n.hz)).toEqual([1250, 1500, 1250, 1500, 1250, 1500, 1250, 1500, 1250]);
    // No held tone under the strokes: when a gong is struck again its last stroke has rung down to under a thirtieth of
    // its peak (a note decays to 0.0001 by its end), and no partial sounds over another of its pitch at all.
    for (const [k, a] of CALL_NOTES.entries()) {
      for (const b of CALL_NOTES.slice(k + 1)) {
        if (a.hz !== b.hz || b.at >= a.at + a.dur) continue;
        const peakAt = a.at + (a.attack ?? 0);
        const left = Math.pow(0.0001 / a.gain, (b.at - peakAt) / (a.at + a.dur - peakAt));
        expect(left, `${a.hz} Hz at ${a.at} s under the stroke at ${b.at} s`).toBeLessThan(1 / 30);
        expect(CALL_GONGS, `${a.hz} Hz`).toContain(a.hz);
      }
    }

    // The alerts' rule. A world's first message is its past, alerts and all.
    const first = callOfAlerts([row(4, EventKind.WarDeclared)], 1, null);
    expect(first).toEqual({ call: false, cue: null, told: { world: 1, i: 4 } });
    // A row told before asks for nothing; a new one for the call and its event's cue; none, nothing, and what was told is kept.
    expect(callOfAlerts([row(4, EventKind.WarDeclared)], 1, first.told)).toEqual({ call: false, cue: null, told: { world: 1, i: 4 } });
    expect(callOfAlerts([row(4, EventKind.WarDeclared), row(9, EventKind.WarDeclared)], 1, first.told)).toEqual({ call: true, cue: 'war', told: { world: 1, i: 9 } });
    expect(callOfAlerts([], 1, { world: 1, i: 9 })).toEqual({ call: false, cue: null, told: { world: 1, i: 9 } });
    // A world with no alert yet, and then its first.
    expect(callOfAlerts([row(0, EventKind.PeaceSigned)], 3, callOfAlerts([], 3, null).told)).toEqual({ call: true, cue: 'peace', told: { world: 3, i: 0 } });
    // A loaded game is another world: its rows are its past, whatever their numbers.
    expect(callOfAlerts([row(40, EventKind.CapitalCaptured)], 2, { world: 1, i: 9 })).toEqual({ call: false, cue: null, told: { world: 2, i: 40 } });
    // Each kind of alert has a cue after the call: its event's own; a war joined the war's (its row has none: every nation's would sound).
    // Its own end (R323) the bell. A rising's headline (R521) the war's, a government's fall too. A battle of its own won or lost (R527) the capital's; a fortress fallen (R528) too, a siege begun or raised a town's. A friend's promise (R529) a town's, a keeper beaten and a friend paid their peace's. A commander of its own (R553) a town's.
    expect(cueOfKind(EventKind.WarJoined)).toBeNull();
    const cues: [number, Cue][] = [[EventKind.WarDeclared, 'war'], [EventKind.WarJoined, 'war'], [EventKind.PuppetRevolt, 'war'], [EventKind.CapitalCaptured, 'capital'], [EventKind.PeaceSigned, 'peace'], [EventKind.WarEnded, 'peace'], [EventKind.MassingSeen, 'town'], [EventKind.NationAnnexed, 'death'], [EventKind.NationCollapsed, 'death'], [EventKind.NationEliminated, 'death'], [EventKind.Rising, 'war'], [EventKind.MajorBattleEnded, 'capital'], [EventKind.SiegeBegan, 'town'], [EventKind.FortressFell, 'capital'], [EventKind.SiegeRaised, 'town'], [EventKind.FriendStands, 'town'], [EventKind.KeeperBeaten, 'peace'], [EventKind.FriendPaid, 'peace'], [EventKind.UnionNamed, 'return'], [EventKind.CommanderNews, 'town']];
    expect(new Set(cues.map(([k]) => k))).toEqual(new Set(ALERT_KINDS));
    for (const [kind, cue] of cues) {
      expect(cueOfAlert(kind), `kind ${kind}`).toBe(cue);
      expect(callOfAlerts([row(1, kind)], 1, { world: 1, i: 0 }), `kind ${kind}`).toEqual({ call: true, cue, told: { world: 1, i: 1 } });
    }
    // A revolt against it (R569) comes as the row of who rose, which on the ticker has no cue of its own: the war's, as the war it is.
    expect(callOfAlerts([row(1, EventKind.RevoltSpawned)], 1, { world: 1, i: 0 })).toEqual({ call: true, cue: 'war', told: { world: 1, i: 1 } });
    // Several alerts in one message: one call, and the first of the cues among theirs.
    expect(callOfAlerts([row(1, EventKind.PeaceSigned), row(2, EventKind.CapitalCaptured), row(3, EventKind.MassingSeen)], 1, { world: 1, i: 0 })).toEqual({ call: true, cue: 'capital', told: { world: 1, i: 3 } });
    // The message's one cue: the alert's own before another nation's louder news. Three it is not put before: a strike's
    // blast and the alarm, as they always sound, and the bell of a nation's end (beside an alert nearly always the end of
    // the nation the alert is about, or the played nation's own, an alert itself since R323); of the alert's own and such a one
    // the first of the cues, so its own war is before the bell. With no alert the news's, as ever.
    expect([...OVER_ALERT].sort()).toEqual(['alarm', 'death', 'nuke']);
    expect(cueOfNews('war', 'peace')).toBe('peace');
    expect(cueOfNews('war', 'capital')).toBe('capital');
    expect(cueOfNews('capital', 'town')).toBe('town');
    expect(cueOfNews('return', 'peace')).toBe('peace');
    expect(cueOfNews('death', 'capital')).toBe('death');
    expect(cueOfNews('death', 'peace')).toBe('death');
    expect(cueOfNews('death', 'town')).toBe('death');
    expect(cueOfNews('death', 'war')).toBe('war');
    expect(cueOfNews('peace', 'war')).toBe('war');
    expect(cueOfNews('nuke', 'war')).toBe('nuke');
    expect(cueOfNews('alarm', 'war')).toBe('alarm');
    expect(cueOfNews('alarm', 'peace')).toBe('alarm');
    expect(cueOfNews('town', null)).toBe('town');
    expect(cueOfNews(null, 'war')).toBe('war');
    expect(cueOfNews(null, null)).toBeNull();

    // Through the sound (the context's clock stands at 10 s; a note is given 0.02 s ahead).
    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    const dips = (): number => made.targets.filter((v) => v === BATTLE_DUCK).length;
    const kinds = (notes: readonly Note[]): (string | number)[][] => notes.map((n) => [n.wave, n.hz]);
    // The world's first message is its past: an alert in it is told and not sounded.
    sound.onTicker([row(0, EventKind.WarDeclared)], 1, [], [row(0, EventKind.WarDeclared)]);
    expect([sound.called, sound.asked.length, made.oscillators.length]).toEqual([0, 0, 0]);
    // None watching: another nation's war is the war's cue alone, begun as ever.
    t = 10;
    sound.onTicker([row(1, EventKind.WarDeclared)], 1, [EventKind.WarDeclared]);
    expect(sound.called).toBe(0);
    expect(sound.asked).toEqual(['war']);
    expect(made.oscillators.map((o) => [o.type, o.hz])).toEqual(kinds(CUE_NOTES.war));
    expect(made.oscillators[0]!.start).toBeCloseTo(10.02, 9);
    expect(dips()).toBe(1);
    // A war declared on the nation played: the call, and the war's cue when the call's notes are over; the battles dip
    // once under both.
    t = 20;
    let before = made.oscillators.length;
    const mine = [[row(2, EventKind.WarDeclared)], 1, [EventKind.WarDeclared], [row(2, EventKind.WarDeclared)]] as const;
    sound.onTicker(...mine);
    expect(sound.called).toBe(1);
    expect(sound.asked).toEqual(['war', 'war']);
    expect(sound.sounded).toBe(2);
    let got = made.oscillators.slice(before);
    expect(got.map((o) => [o.type, o.hz])).toEqual(kinds([...CALL_NOTES, ...CUE_NOTES.war]));
    got.slice(0, CALL_NOTES.length).forEach((o, k) => expect(o.start, `the call's note ${k}`).toBeCloseTo(10.02 + CALL_NOTES[k]!.at, 9));
    got.slice(CALL_NOTES.length).forEach((o, k) => expect(o.start, `the cue's note ${k}`).toBeCloseTo(10.02 + CALL_SECONDS + CUE_NOTES.war[k]!.at, 9));
    expect(dips()).toBe(2);
    // Once: its rows and its alert again (a message's news is of what came since the last) ask for nothing.
    sound.onTicker(mine[0], 1, [], mine[3]);
    expect([sound.called, sound.asked.length, made.oscillators.length]).toEqual([1, 2, before + got.length]);

    // The event sounds off, muted, or the sounds at 0: no call and no cue; and the alerts that came then are told, not
    // sounded when the sound is back.
    t = 40;
    sound.cuesOn = false;
    sound.onTicker([row(3, EventKind.CapitalCaptured)], 1, [EventKind.CapitalCaptured], [row(3, EventKind.CapitalCaptured)]);
    sound.cuesOn = true;
    sound.muted = true;
    sound.onTicker([row(4, EventKind.CapitalCaptured)], 1, [EventKind.CapitalCaptured], [row(4, EventKind.CapitalCaptured)]);
    sound.muted = false;
    sound.soundVolume = 0;
    sound.onTicker([row(5, EventKind.CapitalCaptured)], 1, [EventKind.CapitalCaptured], [row(5, EventKind.CapitalCaptured)]);
    sound.soundVolume = 1;
    sound.onTicker([row(3, EventKind.CapitalCaptured), row(4, EventKind.CapitalCaptured), row(5, EventKind.CapitalCaptured)], 1, [], [row(3, EventKind.CapitalCaptured), row(4, EventKind.CapitalCaptured), row(5, EventKind.CapitalCaptured)]);
    expect([sound.called, sound.asked.length, made.oscillators.length]).toEqual([1, 2, before + got.length]);

    // Its peace in a message with another nation's war: the call and the bells, not the bugle.
    t = 60;
    sound.onTicker([row(6, EventKind.WarDeclared), row(7, EventKind.PeaceSigned)], 1, [EventKind.WarDeclared, EventKind.PeaceSigned], [row(7, EventKind.PeaceSigned)]);
    expect(sound.called).toBe(2);
    expect(sound.asked.at(-1)).toBe('peace');
    // With a strike in the message the blast, after the call.
    t = 80;
    before = made.oscillators.length;
    sound.onTicker([row(8, EventKind.NukeCasualties), row(9, EventKind.CapitalCaptured)], 1, [EventKind.NukeCasualties, EventKind.CapitalCaptured], [row(9, EventKind.CapitalCaptured)]);
    expect(sound.called).toBe(3);
    expect(sound.asked.at(-1)).toBe('nuke');
    expect(made.oscillators.slice(before).map((o) => [o.type, o.hz])).toEqual(kinds([...CALL_NOTES, ...CUE_NOTES.nuke]));
    // A war joined, its declaration told in a message before: the call and the war's cue.
    t = 100;
    sound.onTicker([], 1, [], [row(10, EventKind.WarJoined)]);
    expect(sound.called).toBe(4);
    expect(sound.asked.at(-1)).toBe('war');
    expect(sound.held).toBe(0);
    // The call alone: half a second on that cue still sounds and holds the peace's (the cooldown); the call is not the
    // news's to hold. Its notes alone, and the battles' dip for its length.
    t = 100.5;
    before = made.oscillators.length;
    const dipped = dips();
    sound.onTicker([row(11, EventKind.PeaceSigned)], 1, [EventKind.PeaceSigned], [row(11, EventKind.PeaceSigned)]);
    expect(sound.called).toBe(5);
    expect(sound.held).toBe(1);
    expect(sound.asked.at(-1)).toBe('war');
    got = made.oscillators.slice(before);
    expect(got.map((o) => [o.type, o.hz])).toEqual(kinds(CALL_NOTES));
    expect(dips()).toBe(dipped + 1);
    // Its peace in a message with a nation's end (the nation it annexed, or its own end): the call and the bell.
    t = 120;
    before = made.oscillators.length;
    sound.onTicker([row(12, EventKind.PeaceSigned), row(13, EventKind.NationAnnexed)], 1, [EventKind.PeaceSigned, EventKind.NationAnnexed], [row(12, EventKind.PeaceSigned)]);
    expect(sound.called).toBe(6);
    expect(sound.asked.at(-1)).toBe('death');
    expect(made.oscillators.slice(before).map((o) => [o.type, o.hz])).toEqual(kinds([...CALL_NOTES, ...CUE_NOTES.death]));
    // A war it joined in a message with a nation's end: its war's cue, before the bell by the cues' order.
    t = 140;
    sound.onTicker([row(14, EventKind.NationEliminated)], 1, [EventKind.NationEliminated], [row(15, EventKind.WarJoined)]);
    expect(sound.called).toBe(7);
    expect(sound.asked.at(-1)).toBe('war');
    // The call is as written at every play: the cues' variation is not its own (a cue's second play is detuned).
    const twice = fakeContext();
    const other = new Sound(() => twice.ctx, undefined, () => t);
    other.unlock();
    other.onTicker([], 1);
    for (const [k, at] of [200, 300].entries()) {
      t = at;
      other.onTicker([], 1, [], [row(k, EventKind.WarDeclared)]);
    }
    const n = CALL_NOTES.length + CUE_NOTES.war.length;
    expect(twice.made.oscillators.slice(n, n + CALL_NOTES.length).map((o) => o.hz)).toEqual(CALL_NOTES.map((x) => x.hz));
    expect(twice.made.oscillators[n + CALL_NOTES.length]!.hz).not.toBe(twice.made.oscillators[CALL_NOTES.length]!.hz);
  });

  it("the call's pace is its own: three with no wait, then one in five seconds; none while one rings; the news's pace holds none of it (R318)", () => {
    const calls = (times: readonly number[]): number[] => {
      let pace = callPace();
      const out: number[] = [];
      for (const x of times) {
        const p = paceCall(x, pace);
        pace = p.pace;
        if (p.sounds) out.push(x);
      }
      return out;
    };
    // An alert a second, as the messages come at Max: the loud cues' own shape.
    expect(calls(Array.from({ length: 12 }, (_, i) => i))).toEqual([0, 1, 2, 5, 10]);
    // After a quiet minute three again.
    expect(calls([0, 1, 2, 3, 63, 64, 65, 66])).toEqual([0, 1, 2, 63, 64, 65]);
    // None while one still rings, and a call held so takes nothing from the bucket.
    expect(calls([0, CALL_SECONDS / 2, CALL_SECONDS])).toEqual([0, CALL_SECONDS]);
    expect(calls([0, 0.1, 0.2, 1, 2, 3])).toEqual([0, 1, 2]);

    // Through the sound. Three wars of other nations in three seconds empty the loud cues' bucket; a war on the nation
    // played a second later: its cue is held, its call sounds.
    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.onTicker([], 1);
    let i = 0;
    for (t = 0; t < 3; t++) sound.onTicker([row(i++, EventKind.WarDeclared)], 1, [EventKind.WarDeclared]);
    expect([sound.asked.length, sound.called, sound.held]).toEqual([3, 0, 0]);
    let before = made.oscillators.length;
    sound.onTicker([row(i, EventKind.WarDeclared)], 1, [EventKind.WarDeclared], [row(i++, EventKind.WarDeclared)]);
    expect([sound.asked.length, sound.called, sound.held]).toEqual([3, 1, 1]);
    expect(made.oscillators.length - before).toBe(CALL_NOTES.length);
    // An army massing on its border each second (a soft cue, one in six seconds): calls at 10, 11 and 12 s, none at
    // 13 s; the knock at 10 s alone.
    for (t = 10; t < 14; t++) sound.onTicker([row(i, EventKind.MassingSeen)], 1, [EventKind.MassingSeen], [row(i++, EventKind.MassingSeen)]);
    expect([sound.asked.length, sound.called, sound.held]).toEqual([4, 4, 4]);
    expect(sound.asked.at(-1)).toBe('town');
    // The calls' bucket empty, a war on it is the war's cue with no call before it: begun as ever.
    t = 14;
    before = made.oscillators.length;
    sound.onTicker([row(i, EventKind.WarDeclared)], 1, [EventKind.WarDeclared], [row(i, EventKind.WarDeclared)]);
    expect([sound.asked.length, sound.called, sound.held]).toEqual([5, 4, 4]);
    expect(made.oscillators.slice(before).map((o) => [o.type, o.hz])).toEqual(CUE_NOTES.war.map((n) => [n.wave, n.hz]));
    expect(made.oscillators[before]!.start).toBeCloseTo(10.02, 9);
  });

  // ROADMAP R320 (ADR-1225 (9), the user's "No news in a hidden tab"): the music and the battles stopped on a hidden page
  // and the news went on sounding. Hidden, the page is as one with its sounds off: no cue, no call and no interface sound
  // is asked for and no pace drawn on, and what came counts as heard and as told. Shown again it is silent about what it
  // missed and sounds the next new row.
  it('a hidden page asks for no cue, no call and no interface sound; what came then is heard and told; shown, the next new row sounds (R320)', () => {
    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.onTicker([], 1, [], []);
    const counts = (): number[] => [sound.asked.length, sound.sounded, sound.held, sound.called, sound.uiAsked.length, sound.uiSounded, made.oscillators.length];
    const WAR = EventKind.WarDeclared;
    const CAPITAL = EventKind.CapitalCaptured;
    try {
      vi.stubGlobal('document', { hidden: true });
      // A war declared: nothing is asked for.
      sound.onTicker([row(0, WAR)], 1, [WAR]);
      expect(counts()).toEqual([0, 0, 0, 0, 0, 0, 0]);
      // A war a second for ten more, each on the nation played: no cue, none held by the pace, no call.
      for (t = 1; t <= 10; t++) sound.onTicker([row(t, WAR)], 1, [WAR], [row(t, WAR)]);
      // A cue asked for outright (the settings' volume chosen) and each of the interface's sounds: nothing.
      sound.play('peace');
      for (const u of UI_SOUNDS) sound.ui(u);
      expect(counts()).toEqual([0, 0, 0, 0, 0, 0, 0]);
      vi.unstubAllGlobals();

      // Shown: the rows that came hidden are on the ticker still, and among the alerts, and ask for nothing.
      t = 11;
      const missed = Array.from({ length: 11 }, (_, i) => row(i, WAR));
      sound.onTicker(missed, 1, [], missed.slice(1));
      expect(counts()).toEqual([0, 0, 0, 0, 0, 0, 0]);
      // The next new row sounds, a capital of the played nation's taken: its cue and not the war's (were a missed war
      // not heard, the war's is before it among the cues), after its call.
      sound.onTicker([...missed, row(11, CAPITAL)], 1, [CAPITAL], [...missed.slice(1), row(11, CAPITAL)]);
      expect([sound.asked, sound.sounded, sound.held, sound.called]).toEqual([['capital'], 1, 0, 1]);
      expect(made.oscillators.map((o) => [o.type, o.hz])).toEqual([...CALL_NOTES, ...CUE_NOTES.capital].map((n) => [n.wave, n.hz]));
      // No pace was drawn on while hidden: after eleven wars in ten seconds there the loud cues' bucket and the calls'
      // were full for the capital (each of three, one back in five seconds). So of three wars on the nation played
      // with no wait after it two sound, each with its call, and the third is held and has no call.
      let i = 12;
      for (t = 12; t < 15; t++) sound.onTicker([row(i, WAR)], 1, [WAR], [row(i++, WAR)]);
      expect(sound.asked).toEqual(['capital', 'war', 'war']);
      expect([sound.sounded, sound.held, sound.called]).toEqual([3, 1, 3]);
      // The interface's sounds again.
      sound.ui('click');
      expect([sound.uiAsked, sound.uiSounded]).toEqual([['click'], 1]);

      // Hidden again with the buckets all but empty, and shown ten seconds on: the news of those seconds asked for
      // nothing, held nothing and drew on no bucket, and both filled as the clock went: three wars with no wait sound
      // again, each with its call (had the hidden wars drawn on the buckets, one of the three).
      vi.stubGlobal('document', { hidden: true });
      const [asked, held, called] = [sound.asked.length, sound.held, sound.called];
      for (t = 15; t < 25; t++) sound.onTicker([row(i, WAR)], 1, [WAR], [row(i++, WAR)]);
      expect([sound.asked.length, sound.held, sound.called]).toEqual([asked, held, called]);
      vi.unstubAllGlobals();
      for (t = 25; t < 28; t++) sound.onTicker([row(i, WAR)], 1, [WAR], [row(i++, WAR)]);
      expect([sound.asked.length - asked, sound.held - held, sound.called - called]).toEqual([3, 0, 3]);
    } finally {
      vi.unstubAllGlobals();
    }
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
    expect(sound.outGain).toBe(1);
    expect(sound.driveGain).toBeCloseTo(VOLUME_DEFAULT * MASTER, 9);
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
    expect(sound.outGain).toBe(1);
    expect(sound.driveGain).toBeCloseTo(VOLUME_DEFAULT * MASTER, 9);
  });

  it("the main volume's law: silence at 0, the default's gain 1, a step of its own for every volume offered, louder at every hundredth with no jump (R316)", () => {
    expect(volumeGain(0)).toBe(0);
    expect(volumeGain(-0.5)).toBe(0);
    expect(volumeGain(Number.NaN)).toBe(0);
    expect(volumeGain(VOLUME_DEFAULT)).toBe(1);
    // Each volume the settings offer above silence is a step of the law, at its dB against the default's.
    expect(VOLUME_DB.map(([v]) => v)).toEqual(VOLUMES.filter((v) => v > 0));
    for (const [v, d] of VOLUME_DB) expect(20 * Math.log10(volumeGain(v)), `${v}`).toBeCloseTo(d, 9);
    // Louder at every hundredth, and no jump between two.
    let last = 0;
    for (let i = 1; i <= 100; i++) {
      const g = volumeGain(i / 100);
      expect(g, `${i} %`).toBeGreaterThan(last);
      expect(g - last, `${i} %`).toBeLessThan(0.03);
      last = g;
    }
    // Past the last step is the last step.
    expect(volumeGain(2)).toBe(volumeGain(1));
  });

  // ROADMAP R327: the bound after the soft clip. The clip's shaper is oversampled and overshoots its curve; a second, not
  // oversampled, holds every sample to the curve's top and gives one under it back whole: its input gain times its
  // curve's end is 1, its curve is straight, and its top is the soft clip's own last point.
  it('the soft clip is followed by a bound at its own top that passes what is under it whole', () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN);
    sound.unlock();
    const curve = softClip();
    expect(CLIP_TOP).toBeCloseTo(curve[curve.length - 1]!, 6);
    expect(CLIP_TOP).toBeLessThan(0.99);
    for (const v of curve) expect(Math.abs(v)).toBeLessThanOrEqual(curve[curve.length - 1]!);
    expect(made.shapers.map((s) => s.oversample)).toEqual(['2x', 'none']);
    const bound = made.shapers[1]!.curve!;
    expect(Array.from(bound)).toEqual(Array.from(new Float32Array([-CLIP_TOP, 0, CLIP_TOP])));
    const gains = made.peaks.slice(0, BUS_GAINS).filter((g) => Math.abs(g * bound[2]! - 1) < 1e-6);
    expect(gains.length).toBe(1);
  });

  it('the volume scales every note, and a muted cue is not asked for', () => {
    // The volume is one gain's (R292a): every note goes through it, the room's echo too. Since R316 it stands after the
    // compressor, by the volume's law, and the drive into the compressor is the default volume's whatever the volume.
    const peaks = (volume: number): { out: number; drive: number; notes: number[] } => {
      const { ctx, made } = fakeContext();
      const sound = new Sound(() => ctx, PLAIN);
      sound.volume = volume;
      sound.unlock();
      sound.play('war');
      // The drive, the volume, the channels, the room's send, then a gain a note.
      return { out: sound.outGain!, drive: sound.driveGain!, notes: made.peaks.slice(BUS_GAINS + 1) };
    };
    const full = peaks(1);
    const quarter = peaks(0.25);
    expect(full.notes.length).toBe(CUE_NOTES.war.length);
    expect(full.out).toBeCloseTo(volumeGain(1), 9);
    expect(quarter.out).toBeCloseTo(volumeGain(0.25), 9);
    expect(quarter.out).toBeLessThan(full.out);
    expect(peaks(VOLUME_DEFAULT).out).toBe(1);
    for (const v of [0.25, 0.5, 0.75, 1]) expect(peaks(v).drive, `the drive at ${v}`).toBeCloseTo(VOLUME_DEFAULT * MASTER, 9);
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
    expect(later.outGain).toBeCloseTo(volumeGain(0.25), 9);
    later.muted = true;
    expect(later.outGain).toBe(0);
    expect(later.driveGain).toBeCloseTo(VOLUME_DEFAULT * MASTER, 9);
    later.muted = false;
    expect(later.outGain).toBeCloseTo(volumeGain(0.25), 9);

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
    // The alarm as the nuke, whose cue its events had until R317: it always sounds and takes none. Within the nuke's
    // cooldown it is held, as any cue no louder; the nuke is not held within the alarm's.
    expect([...NUCLEAR_CUES]).toEqual(['nuke', 'alarm']);
    expect(paced([...burst, [0.3, 'alarm'], [2, 'alarm'], [3.5, 'alarm']]).length).toBe(6);
    expect(paced([[0, 'alarm'], [2, 'war'], [3, 'war'], [4, 'war'], [5, 'war']]).map(([t]) => t)).toEqual([0, 2, 3, 4]);
    expect(paced([[0, 'alarm'], [0.1, 'nuke'], [0.2, 'alarm'], [2, 'alarm']])).toEqual([[0, 'alarm'], [0.1, 'nuke'], [2, 'alarm']]);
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
      // The nuclear news is never held (none in these windows: the rule's own test has it).
      expect(out.filter(([, c]) => NUCLEAR_CUES.has(c)).length).toBe(w.cues.filter(([, c]) => NUCLEAR_CUES.has(c)).length);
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
    sound.play('return');
    sound.play('return');
    const n = CUE_NOTES.return.length;
    const first = made.oscillators.slice(0, n).map((o) => o.hz);
    const second = made.oscillators.slice(n).map((o) => o.hz);
    const k = second[0]! / first[0]!;
    expect(k).not.toBe(1);
    second.forEach((hz, i) => expect(hz / first[i]!).toBeCloseTo(k, 9));
    // R326: a bell has one pitch. The death's and the peace's are played as written whatever the play's variation, their
    // level still varied; every other cue over the whole range.
    for (const cue of CUES) {
      expect(CUE_DETUNE[cue], cue).toBe(cue === 'death' || cue === 'peace' ? 0 : DETUNE_CENTS);
      for (const v of vs) expect(cuePitch(cue, v.pitch), cue).toBeCloseTo(CUE_DETUNE[cue] === 0 ? 1 : v.pitch, 12);
    }
    for (const bell of ['death', 'peace'] as const) {
      const f = fakeContext();
      const s = new Sound(() => f.ctx);
      s.unlock();
      const levels = new Set<number>();
      for (let play = 0; play < 6; play++) {
        const [o0, p0] = [f.made.oscillators.length, f.made.peaks.length];
        s.play(bell);
        const hz = f.made.oscillators.slice(o0).map((o) => o.hz);
        expect(hz.length, `${bell}, play ${play}`).toBe(CUE_NOTES[bell].length);
        expect(hz, `${bell}, play ${play}`).toEqual(CUE_NOTES[bell].map((x) => x.hz));
        // The play's gains (its notes', and what else it makes), summed: the level's mark.
        levels.add(f.made.peaks.slice(p0).reduce((a, b) => a + b, 0));
      }
      expect(levels.size, bell).toBeGreaterThan(1);
    }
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

  // ROADMAP R436 (the user: "Add the sounds"): God's acts had the news's cues alone, at their rows. The Halve's snap and
  // the pancake's step, leap and flop are sounds of their own, at the frame the map draws them.
  it("the sounds of God's acts: a snap that is a crack and a pop, short; each its own; on the news's channel, never the news; a footfall no sooner than its gap (R436)", () => {
    for (const a of ACT_SOUNDS) {
      expect(ACT_NOTES[a].length, a).toBeGreaterThanOrEqual(3);
      for (const n of ACT_NOTES[a]) {
        expect(n.at + n.dur, a).toBeLessThanOrEqual(a === 'sink' ? 1.2 : 0.65);
        expect(n.gain, a).toBeGreaterThan(0);
        expect(n.gain, a).toBeLessThanOrEqual(1);
      }
      expect(ACT_WET[a], a).toBeGreaterThan(0);
    }
    expect(new Set(ACT_SOUNDS.map((a) => JSON.stringify(ACT_NOTES[a]))).size).toBe(ACT_SOUNDS.length);
    // A snap: every note struck within a millisecond and from its first 4 ms; its crack over in 15 ms; its body a pop
    // between 1 and 2.5 kHz; all of it over in an eighth of a second, and nothing of it under 800 Hz.
    const snap = ACT_NOTES.snap;
    for (const n of snap) {
      expect(n.attack).toBeLessThanOrEqual(0.001);
      expect(n.at).toBeLessThanOrEqual(0.004);
      expect(Math.min(n.hz, n.to ?? n.hz)).toBeGreaterThanOrEqual(800);
    }
    expect(snap.some((n) => n.wave === 'noise' && n.filter === 'highpass' && n.dur <= 0.015)).toBe(true);
    expect(snap.some((n) => n.wave !== 'noise' && n.hz >= 1000 && n.hz <= 2500 && n.dur <= 0.06)).toBe(true);
    expect(Math.max(...snap.map((n) => n.at + n.dur))).toBeLessThanOrEqual(0.125);
    // The flop is the longest and has the ground's thump; the leap rises; a step is a thud shorter than the gap.
    expect(ACT_NOTES.flop.some((n) => n.wave === 'sine' && (n.to ?? n.hz) < 60)).toBe(true);
    expect(ACT_NOTES.leap.every((n) => (n.to ?? n.hz) > n.hz)).toBe(true);
    expect(Math.max(...ACT_NOTES.step.map((n) => n.at + n.dur))).toBeLessThanOrEqual(STEP_GAP);

    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    sound.act('snap');
    expect(made.oscillators.length).toBe(ACT_NOTES.snap.length);
    sound.act('step');
    t = STEP_GAP / 2;
    sound.act('step');
    sound.act('leap');
    t = STEP_GAP * 1.01;
    sound.act('step');
    sound.act('flop');
    expect(sound.actAsked).toEqual(['snap', 'step', 'leap', 'step', 'flop']);
    expect(sound.actSounded).toBe(5);
    expect(made.oscillators.length).toBe(ACT_NOTES.snap.length + 2 * ACT_NOTES.step.length + ACT_NOTES.leap.length + ACT_NOTES.flop.length);
    // Not the news's, nor the interface's.
    expect(sound.asked).toEqual([]);
    expect(sound.sounded).toBe(0);
    expect(sound.uiAsked).toEqual([]);
    // With the event sounds off, the sounds' volume 0, or muted: nothing.
    sound.cuesOn = false;
    sound.act('snap');
    sound.cuesOn = true;
    sound.soundVolume = 0;
    sound.act('snap');
    sound.soundVolume = 1;
    sound.muted = true;
    sound.act('snap');
    sound.muted = false;
    expect(sound.actAsked.length).toBe(5);
    // A stomp (R437) is a step and more: its thud lower and longer, a crunch and cracks over it; it waits for a stomp
    // alone, and a step waits for it.
    const low = (a: 'step' | 'stomp'): number => Math.min(...ACT_NOTES[a].filter((n) => n.wave === 'sine').map((n) => n.to ?? n.hz));
    expect(low('stomp')).toBeLessThan(low('step'));
    expect(ACT_NOTES.stomp.filter((n) => n.wave === 'noise' && n.filter === 'highpass' && n.dur <= 0.015).length).toBe(3);
    expect(Math.max(...ACT_NOTES.stomp.map((n) => n.at + n.dur))).toBeGreaterThan(Math.max(...ACT_NOTES.step.map((n) => n.at + n.dur)));
    t = 10;
    sound.act('step');
    sound.act('stomp');
    sound.act('stomp');
    t = 10 + STEP_GAP / 2;
    sound.act('step');
    sound.act('stomp');
    t = 10 + STEP_GAP * 1.01;
    sound.act('stomp');
    sound.act('step');
    expect(sound.actAsked.slice(5)).toEqual(['step', 'stomp', 'stomp']);
    // The sinking: the longest, falling, with bubbles that rise.
    expect(Math.max(...ACT_NOTES.sink.map((n) => n.at + n.dur))).toBeGreaterThan(1);
    expect(ACT_NOTES.sink[0]!.to!).toBeLessThan(ACT_NOTES.sink[0]!.hz / 3);
    expect(ACT_NOTES.sink.filter((n) => n.dur <= 0.1 && (n.to ?? 0) > n.hz * 1.8).length).toBe(4);
    // Before the first press: asked for, not sounded.
    const quiet = new Sound(() => fakeContext().ctx, PLAIN, () => 0);
    quiet.act('flop');
    expect(quiet.actAsked).toEqual(['flop']);
    expect(quiet.actSounded).toBe(0);
  });

  // ROADMAP R321a (ADR-1225 (10)): the clock's own sounds. Pause and the speed changed, by key as by button, with no
  // sound of their own. Now the pause (a falling pair), the go (the same pair rising) and the speed's tick, higher the
  // faster.
  it("the pause falls and the go rises on the same two notes; the speed's tick is higher at each of the nine levels, at its pitch on the context (R321a)", () => {
    // Louder ones first, the four older sounds in their order; the pause and the go before the select and the click (a
    // press that pauses, the time-lapse's button, is the pause), the tick before the click.
    expect(UI_SOUNDS.filter((u) => u !== 'pause' && u !== 'go' && u !== 'speed')).toEqual(['refused', 'order', 'select', 'click']);
    const rank = (u: UiSound): number => UI_SOUNDS.indexOf(u);
    for (const u of ['pause', 'go'] as const) {
      expect(rank(u), u).toBeGreaterThan(rank('order'));
      expect(rank(u), u).toBeLessThan(rank('select'));
    }
    expect(rank('speed')).toBeLessThan(rank('click'));

    // The pause falls a fourth, the go rises one: the same two notes, one the other backwards, the second after the first.
    const [p1, p2] = UI_NOTES.pause as [Note, Note];
    const [g1, g2] = UI_NOTES.go as [Note, Note];
    expect([UI_NOTES.pause.length, UI_NOTES.go.length]).toEqual([2, 2]);
    expect(p2.hz).toBeLessThan(p1.hz);
    expect(g2.hz).toBeGreaterThan(g1.hz);
    expect(p1.hz / p2.hz).toBeCloseTo(4 / 3, 2);
    expect([g1.hz, g2.hz]).toEqual([p2.hz, p1.hz]);
    for (const [a, b] of [[p1, p2], [g1, g2]] as const) {
      expect(b.at).toBeGreaterThanOrEqual(a.at + a.dur);
      expect([b.wave, b.dur, b.gain, b.at]).toEqual([UI_NOTES.pause[1]!.wave, UI_NOTES.pause[1]!.dur, UI_NOTES.pause[1]!.gain, UI_NOTES.pause[1]!.at]);
    }

    // The tick: a pitch a level, each a whole tone at least over the one before (the ear tells them) and a fourth at
    // most, from the notes as written at the slowest to two octaves up at Max. A level out of range: the nearest's.
    expect(SPEED_STEPS.length).toBe(SPEED_LEVELS.length);
    const pitches = SPEED_LEVELS.map((_, l) => speedPitch(l));
    expect(pitches[0]).toBe(1);
    for (let l = 1; l < pitches.length; l++) {
      const semitones = 12 * Math.log2(pitches[l]! / pitches[l - 1]!);
      expect(semitones, `level ${l}`).toBeGreaterThanOrEqual(2 - 1e-9);
      expect(semitones, `level ${l}`).toBeLessThanOrEqual(5 + 1e-9);
    }
    const top = pitches.at(-1)!;
    expect(top).toBeCloseTo(4, 9);
    expect([speedPitch(-3), speedPitch(99), speedPitch(3.4)]).toEqual([1, top, pitches[3]]);

    // Asked at a level's pitch, every note of the tick is that much higher on the context, and the pitch is on record;
    // a sound asked plainly is as written again.
    let t = 0;
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN, () => t);
    sound.unlock();
    for (const l of [0, 4, SPEED_LEVELS.length - 1]) {
      const from = made.oscillators.length;
      t += 1;
      sound.ui('speed', pitches[l]!);
      expect(sound.uiPitch).toBe(pitches[l]);
      const hz = made.oscillators.slice(from).map((o) => o.hz);
      expect(hz.length).toBe(UI_NOTES.speed.length);
      hz.forEach((v, i) => expect(v, `level ${l}`).toBeCloseTo(UI_NOTES.speed[i]!.hz * pitches[l]!, 6));
    }
    t += 1;
    const plain = made.oscillators.length;
    sound.ui('pause');
    expect(sound.uiPitch).toBe(1);
    expect(made.oscillators.slice(plain).map((o) => o.hz)).toEqual(UI_NOTES.pause.map((n) => n.hz));

    // The gap is every interface sound's: of two ticks within it one (a key held repeats faster), the next after it; a
    // pause within it of a press's click is heard, a click within it of a pause or of a tick is not.
    t += 1;
    const n0 = sound.uiAsked.length;
    sound.ui('speed', pitches[1]!);
    t += UI_GAP / 2;
    sound.ui('speed', pitches[2]!);
    expect(sound.uiAsked.slice(n0)).toEqual(['speed']);
    expect(sound.uiPitch).toBe(pitches[1]);
    t += UI_GAP;
    sound.ui('speed', pitches[3]!);
    expect(sound.uiAsked.slice(n0)).toEqual(['speed', 'speed']);
    expect(sound.uiPitch).toBe(pitches[3]);
    sound.ui('click');
    t += 1;
    sound.ui('click');
    sound.ui('pause');
    sound.ui('click');
    expect(sound.uiAsked.slice(n0)).toEqual(['speed', 'speed', 'click', 'pause']);
    // The news's record is not theirs; turned off, none of the three.
    expect(sound.asked).toEqual([]);
    expect(sound.sounded).toBe(0);
    t += 1;
    const asked = sound.uiAsked.length;
    const sources = made.oscillators.length;
    sound.uiOn = false;
    sound.ui('pause');
    t += 1;
    sound.ui('go');
    t += 1;
    sound.ui('speed', top);
    expect([sound.uiAsked.length, made.oscillators.length]).toEqual([asked, sources]);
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

  // ROADMAP R312 (ADR-1225 (1)): the far front. Where no shot is heard the formations in view in contact are distant guns,
  // by how many km the view is across: a cut of the director (1,500 km, `PLACE_VIEW_KM`) is 1,071 m/px in a window 1400 px
  // wide and 3,846 m/px on a phone 390 px wide, and sounds the same on both.
  it('the far front: none where the shots are heard, with none in contact or from 6,000 km across; full at a cut with 30 in contact, on a desk and on a phone', () => {
    expect(farLevel(1071, 1500, 30)).toBe(1);
    expect(farLevel(3846, 1500, 30)).toBe(1);
    expect(farLevel(3846, 1500, 300)).toBe(1);
    // At 450 m/px and closer the guns themselves are heard.
    expect(farLevel(BATTLE_FAR_M, 630, 30)).toBe(0);
    expect(farLevel(100, 140, 30)).toBe(0);
    expect(farLevel(BATTLE_FAR_M * 1.01, 636, 30)).toBe(1);
    expect(farLevel(1071, 1500, 0)).toBe(0);
    expect(farLevel(15385, FAR_NONE_KM, 30)).toBe(0);
    expect(farLevel(30000, 11700, 300)).toBe(0);
    // Between: the guns' gain straight down from 3,000 to 6,000 km, their number by the square root of those in contact.
    expect(farGain(7692, FAR_FULL_KM)).toBe(1);
    expect(farGain(11538, 4500)).toBeCloseTo(0.5, 9);
    expect(farShare(FAR_FULL_ENGAGED / 4)).toBeCloseTo(0.5, 9);
    expect(farShare(1)).toBeCloseTo(Math.sqrt(1 / FAR_FULL_ENGAGED), 9);
    expect(farLevel(11538, 4500, FAR_FULL_ENGAGED / 4)).toBeCloseTo(0.25, 9);
    // The guns are dull: no crack (a close gun's is high-passed noise that peaks in 2 ms), a start of 5 ms or more, nothing
    // written over 1.2 kHz; each over within 2 s.
    for (const k of FAR_SOUNDS) {
      expect(FAR_NOTES[k].length, k).toBeGreaterThanOrEqual(3);
      for (const n of FAR_NOTES[k]) {
        expect(n.filter, k).not.toBe('highpass');
        expect(n.hz, k).toBeLessThanOrEqual(1200);
        expect(n.attack ?? 0, k).toBeGreaterThanOrEqual(0.005);
        expect(n.at + n.dur, k).toBeLessThanOrEqual(2);
      }
    }
    // A far voice of any hash: one of the three sounds, panned to one of those in contact, its wait the mean on average.
    const seen = new Set<string>();
    let wait = 0;
    for (let i = 0; i < 2000; i++) {
      const v = farVoiceOf(hash2(i, 0xfa7), 7);
      seen.add(v.sound);
      wait += v.wait;
      expect(v.contact).toBeGreaterThanOrEqual(0);
      expect(v.contact).toBeLessThan(7);
      expect(v.pitch).toBeGreaterThanOrEqual(0.8);
      expect(v.pitch).toBeLessThan(1.2 + 1e-9);
      expect(v.gain).toBeGreaterThan(0.5);
      expect(v.gain).toBeLessThanOrEqual(1);
      expect(v.wait).toBeGreaterThanOrEqual(0.4);
      expect(v.wait).toBeLessThan(1.6 + 1e-9);
    }
    expect([...seen].sort()).toEqual([...FAR_SOUNDS].sort());
    expect(wait / 2000).toBeCloseTo(1, 1);
    expect(farVoiceOf(0xffffffff, 7).contact).toBe(6);
    expect(farVoiceOf(0xffffffff, 0).contact).toBe(0);
  });

  it('the far front sounds by the clock: 4 to 25 guns in 10 s at full, each panned to a formation in contact; none paused, hidden, muted, off, or where the shots are heard', () => {
    const contacts = Array.from({ length: 30 }, (_, i) => i / 29);
    const far = (now: number, over: Partial<BattleHeard> = {}): BattleHeard => ({ now, metresPerPx: 3846, kmAcross: 1500, voices: [], engaged: 30, contacts, paused: false, ...over });
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN);
    // Before the press: nothing.
    sound.battle(far(0));
    expect(sound.farVoices).toBe(0);
    sound.unlock();
    // A phone's cut at the slowest speed: a snapshot a second for ten seconds.
    for (let i = 0; i < 10; i++) sound.battle(far(i * 1000));
    const slow = sound.farVoices;
    expect(slow).toBeGreaterThanOrEqual(4);
    expect(slow).toBeLessThanOrEqual(25);
    expect(sound.farLevel).toBe(1);
    // Each through a panner of its own, at one of the formations in contact; no shot among them, and none of it the news's.
    expect(made.panners).toBe(slow);
    for (const pan of made.pans) expect(contacts.some((c) => Math.abs(c * 2 - 1 - pan) < 1e-9), `pan ${pan}`).toBe(true);
    expect(new Set(made.pans).size).toBeGreaterThan(3);
    expect(sound.battleVoices).toBe(0);
    expect(sound.rumbleLevel).toBe(0);
    expect(sound.asked).toEqual([]);
    expect(sound.sounded).toBe(0);
    // Given to the context from the snapshot on, up to 1.25 s ahead (the next comes a second later): the fake's clock stands at 10.
    const starts = made.oscillators.map((o) => o.start);
    expect(Math.min(...starts)).toBeGreaterThanOrEqual(10.01 - 1e-9);
    expect(Math.max(...starts)).toBeLessThan(10.01 + 1.25 + 0.6);
    // The gate: opened by each snapshot, with its fall after the hold (the last two levels it was sent to).
    expect(made.targets.slice(-2)).toEqual([1, 0]);

    // A desk's cut of the same km has the same guns (and the rumble of T1 under them).
    const desk = new Sound(() => fakeContext().ctx, PLAIN);
    desk.unlock();
    for (let i = 0; i < 10; i++) desk.battle(far(i * 1000, { metresPerPx: 1071 }));
    expect(desk.farVoices).toBe(slow);
    expect(desk.rumbleLevel).toBeCloseTo(0.5, 9);
    // By the clock, not the game's speed: ten snapshots a second bring the guns of the same seconds (and of the 0.9 s more
    // their last looks ahead).
    const quick = new Sound(() => fakeContext().ctx, PLAIN);
    quick.unlock();
    for (let i = 0; i < 100; i++) quick.battle(far(i * 100));
    expect(quick.farVoices).toBeGreaterThanOrEqual(slow);
    expect(quick.farVoices).toBeLessThanOrEqual(slow + 2);
    process.stderr.write(`R312 far front at full: ${slow} guns in 10 s of a snapshot a second, ${quick.farVoices} of ten a second\n`);

    // Paused: no gun, and the gate shut at once, with no hold: what was given ahead is not heard.
    const n = sound.farVoices;
    sound.battle(far(20_000, { paused: true }));
    expect(sound.farVoices).toBe(n);
    expect(sound.farLevel).toBe(0);
    expect(made.targets.slice(-3)).toEqual([1, 0, 0]);
    // Hidden, muted, the sounds at 0, the battles off: no gun.
    vi.stubGlobal('document', { hidden: true });
    sound.battle(far(30_000));
    vi.unstubAllGlobals();
    sound.muted = true;
    sound.battle(far(40_000));
    sound.muted = false;
    sound.soundVolume = 0;
    sound.battle(far(50_000));
    sound.soundVolume = 1;
    sound.battleOn = false;
    sound.battle(far(60_000));
    sound.battleOn = true;
    expect(sound.farVoices).toBe(n);
    // Where the shots are heard, with none in contact, with the whole theatre in view, from a view that tells no width: no gun.
    sound.battle(far(70_000, { metresPerPx: 100, kmAcross: 39 }));
    sound.battle(far(80_000, { engaged: 0, contacts: [] }));
    sound.battle(far(90_000, { metresPerPx: 15385, kmAcross: 6000 }));
    sound.battle({ now: 100_000, metresPerPx: 3846, voices: [], engaged: 30, paused: false });
    expect(sound.farVoices).toBe(n);
    expect(sound.farLevel).toBe(0);
    // Half way out (4,500 km across): the gate at half, the guns as many.
    sound.battle(far(110_000, { metresPerPx: 11538, kmAcross: 4500 }));
    expect(sound.farLevel).toBeCloseTo(0.5, 9);
    expect(made.targets.slice(-2)).toEqual([0.5, 0]);
    // After the silence a gun at once.
    expect(sound.farVoices).toBeGreaterThan(n);
    expect(sound.asked).toEqual([]);
  });

  it('the far front of a small fight: fewer guns, still heard; a view that comes and goes brings no gun each time', () => {
    const far = (now: number, over: Partial<BattleHeard> = {}): BattleHeard => ({ now, metresPerPx: 3846, kmAcross: 1500, voices: [], engaged: 1, contacts: [0.25], paused: false, ...over });
    const full = new Sound(() => fakeContext().ctx, PLAIN);
    full.unlock();
    for (let i = 0; i < 20; i++) full.battle(far(i * 1000, { engaged: 30 }));
    const { ctx, made } = fakeContext();
    const lone = new Sound(() => ctx, PLAIN);
    lone.unlock();
    // One formation in contact, twenty seconds: a gun every four seconds or so (0.4 to 1.6 of the mean wait), the first at once.
    lone.battle(far(0));
    expect(lone.farVoices).toBe(1);
    for (let i = 1; i < 20; i++) lone.battle(far(i * 1000));
    expect(lone.farVoices).toBeGreaterThanOrEqual(3);
    expect(lone.farVoices).toBeLessThanOrEqual(14);
    expect(lone.farVoices).toBeLessThan(full.farVoices / 2);
    // All where that one formation is.
    expect(made.pans.every((p) => p === -0.5)).toBe(true);
    // The camera dragged across 450 m/px ten times in three seconds: the guns of those seconds (two or three, by the wait),
    // not one for each time the far view came back.
    const drag = new Sound(() => fakeContext().ctx, PLAIN);
    drag.unlock();
    for (let i = 0; i < 30; i++) drag.battle(far(i * 100, i % 3 === 0 ? { metresPerPx: 100, kmAcross: 39 } : {}));
    expect(drag.farVoices).toBeGreaterThanOrEqual(1);
    expect(drag.farVoices).toBeLessThanOrEqual(3);
    process.stderr.write(`R312 far front, one in contact: ${lone.farVoices} guns in 20 s (${full.farVoices} at full); the camera dragged across 450 m/px for 3 s: ${drag.farVoices}\n`);
  });

  it('the far front after the audio failed and a press made it anew: its guns behind a gate of the new context', () => {
    const far = (now: number): BattleHeard => ({ now, metresPerPx: 3846, kmAcross: 1500, voices: [], engaged: 30, contacts: [0.5], paused: false });
    const first = fakeContext();
    const second = fakeContext();
    let asked = 0;
    const sound = new Sound(() => (asked++ === 0 ? first.ctx : second.ctx), PLAIN);
    sound.unlock();
    sound.battle(far(0));
    expect(sound.farVoices).toBeGreaterThan(0);
    expect(first.made.targets.slice(-2)).toEqual([1, 0]);
    // The context fails at a press: the game is silent (`unlock`), and the far front with it.
    const lost = first.ctx as unknown as { state: AudioContextState; resume: () => Promise<void> };
    lost.state = 'suspended';
    lost.resume = () => {
      throw new Error('the audio is gone');
    };
    sound.unlock();
    const silent = sound.farVoices;
    sound.battle(far(5000));
    expect(sound.farVoices).toBe(silent);
    // The next press makes another: the guns are that context's, behind a gate made on it. Nothing more is asked of the first.
    sound.unlock();
    expect(asked).toBe(2);
    const before = { targets: first.made.targets.length, panners: second.made.panners };
    sound.battle(far(10_000));
    expect(sound.farVoices).toBeGreaterThan(silent);
    expect(second.made.panners - before.panners).toBe(sound.farVoices - silent);
    expect(second.made.targets.slice(-2)).toEqual([1, 0]);
    expect(first.made.targets.length).toBe(before.targets);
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

  // ROADMAP R315 (ADR-1225's addendum): no two shots alike. A play of a battle sound is by the sound and the play's number
  // among that sound's plays: one of the sound's shapes, and within it its own gaps, pitches and levels.
  it("a battle sound's shapes are dealt as from a bag: each once a bag, never the one before, in more orders than a few (R315)", () => {
    for (const s of BATTLE_SOUNDS) {
      const k = BATTLE_SHAPES[s];
      expect(k, s).toBeGreaterThanOrEqual(3);
      const orders = new Set<string>();
      let last = -1;
      for (let b = 0; b < 600; b++) {
        const bag = Array.from({ length: k }, (_, i) => battleShape(s, b * k + i));
        expect([...bag].sort((x, y) => x - y), `${s}, bag ${b}`).toEqual(Array.from({ length: k }, (_, i) => i));
        // The first of a bag is not the last of the bag before: no shape twice running, none waited for past two bags.
        expect(bag[0], `${s}, bag ${b}`).not.toBe(last);
        last = bag[k - 1]!;
        orders.add(bag.join(''));
      }
      // Not one order round and round (four shapes have 24 orders).
      expect(orders.size, s).toBeGreaterThanOrEqual(12);
    }
  });

  it('a play of a battle sound: the same for the same sound and number, no two running alike, a shell landing with its tracer in every one (R315)', () => {
    // When each note comes and how long it is, to the millisecond; and when each comes, to 10 ms (what an ear tells apart).
    const when = (notes: readonly Note[]): string => notes.map((n) => `${Math.round(n.at * 1000)}+${Math.round(n.dur * 1000)}`).join(' ');
    const times = (notes: readonly Note[]): string => notes.map((n) => Math.round(n.at * 100)).join(' ');
    const flights: Partial<Record<(typeof BATTLE_SOUNDS)[number], number>> = { cannon: LOOKS[Weapon.cannon].flight / 1000, shell: LOOKS[Weapon.shell].flight / 1000, naval: LOOKS[Weapon.naval].flight / 1000 };
    const landing = (notes: readonly Note[], flight: number): number => notes.filter((n) => Math.abs(n.at - flight) < 1e-9).length;
    for (const s of BATTLE_SOUNDS) {
      expect(battlePlay(s, 7), s).toEqual(battlePlay(s, 7));
      const plays = Array.from({ length: 2000 }, (_, n) => battlePlay(s, n));
      const bad: string[] = [];
      const say = (n: number, what: string): void => {
        if (bad.length < 5) bad.push(`${s} ${n}: ${what}`);
      };
      plays.forEach((p, n) => {
        if (p.shape !== battleShape(s, n)) say(n, 'its shape');
        // What a play costs the context: 16 notes at most (a written tank gun is twelve), each over by 1.2 s as written.
        if (p.notes.length < 2 || p.notes.length > 16) say(n, `${p.notes.length} notes`);
        for (const x of p.notes) {
          if (!(x.at >= 0 && x.dur > 0 && x.at + x.dur <= 1.2)) say(n, `a note from ${x.at} for ${x.dur}`);
          if (!(x.gain > 0 && x.hz > 20 && (x.to === undefined || x.to > 20))) say(n, `a note of ${x.hz} Hz at ${x.gain}`);
          if ((x.attack ?? 0) > x.dur) say(n, 'an attack longer than its note');
        }
        // Its pitch (wider for the small ones), its level, and its place in the noise as a share of the noise.
        if (Math.abs(1200 * Math.log2(p.pitch)) > BATTLE_DETUNE[s] + 1e-9) say(n, `pitch ${p.pitch}`);
        if (!(p.gain <= 1 && p.gain >= 1 - GAIN_SPREAD - 1e-12)) say(n, `gain ${p.gain}`);
        if (!(p.cut >= 0 && p.cut < 1)) say(n, `cut ${p.cut}`);
        // No two running alike: another shape, and so other times.
        if (n > 0 && (p.shape === plays[n - 1]!.shape || when(p.notes) === when(plays[n - 1]!.notes))) say(n, 'as the play before');
        // The hit is heard when the tracer lands (R294), all of it, whatever the play.
        const flight = flights[s];
        if (flight !== undefined && landing(p.notes, flight) !== landing(BATTLE_NOTES[s], flight)) say(n, 'its hit off its tracer');
      });
      expect(bad, s).toEqual([]);
      // A shape is its own count of notes or its own times: no play of one shape has the times of a play of another.
      const shapeOf = new Map<string, number>();
      let shared = 0;
      for (const p of plays) {
        const w = when(p.notes);
        if ((shapeOf.get(w) ?? p.shape) !== p.shape) shared++;
        shapeOf.set(w, p.shape);
      }
      expect(shared, s).toBe(0);
    }
    expect(Object.values(flights).every((f) => f !== undefined && f > 0.1)).toBe(true);
    // The pitch moves most where the sound is small and heard most often; a gun's moves as a cue's does.
    for (const s of ['smallArms', 'flak', 'dogfight'] as const) expect(BATTLE_DETUNE[s], s).toBeGreaterThanOrEqual(DETUNE_CENTS * 4);
    for (const s of ['cannon', 'shell', 'naval', 'torpedo'] as const) expect(BATTLE_DETUNE[s], s).toBe(DETUNE_CENTS);
    // Of 16 plays of the sounds heard most, 8 or more are told apart by when their notes come.
    for (const s of ['smallArms', 'bombs', 'flak', 'dogfight'] as const) {
      expect(new Set(Array.from({ length: 16 }, (_, n) => times(battlePlay(s, n).notes))).size, s).toBeGreaterThanOrEqual(8);
    }

    // What each sound's plays are.
    const each = <T>(s: (typeof BATTLE_SOUNDS)[number], of: (notes: readonly Note[]) => T): T[] => Array.from({ length: 600 }, (_, n) => of(battlePlay(s, n).notes));
    const span = (xs: readonly number[]): [number, number] => [Math.min(...xs), Math.max(...xs)];
    // Rifles: three to five cracks, the last `RIFLES_SECONDS` after the first at most (the written burst's is 0.32 s: R296's
    // bar is a tank gun's ring against a burst's, between any two plays, `soundRender`).
    const cracks = (notes: readonly Note[]): Note[] => notes.filter((n) => n.filter === 'highpass');
    expect(span(each('smallArms', (n) => cracks(n).length))).toEqual([3, 5]);
    expect(Math.max(...each('smallArms', (n) => Math.max(...cracks(n).map((c) => c.at))))).toBeLessThanOrEqual(RIFLES_SECONDS + 1e-9);
    expect(RIFLES_SECONDS).toBeLessThan(Math.max(...BATTLE_NOTES.smallArms.map((n) => n.at)));
    // Flak: one to three bursts. Bombs: a stick of two to four over one ground. A dogfight: one engine, three to five rounds.
    expect(span(each('flak', (n) => cracks(n).length))).toEqual([1, 3]);
    expect(span(each('bombs', (n) => n.filter((x) => x.wave === 'noise' && x.to !== undefined).length))).toEqual([2, 4]);
    expect(span(each('bombs', (n) => n.filter((x) => x.wave === 'sine').length))).toEqual([1, 1]);
    expect(span(each('dogfight', (n) => n.filter((x) => x.wave === 'sawtooth').length))).toEqual([1, 1]);
    expect(span(each('dogfight', (n) => cracks(n).length))).toEqual([3, 5]);
    // A tank gun's and a shell's notes are the written ones moved, none louder than written: the close fight's room under
    // the clip (R294) is theirs.
    for (const s of ['cannon', 'shell'] as const) {
      const written = BATTLE_NOTES[s];
      const louder: string[] = [];
      for (let n = 0; n < 600; n++) {
        const notes = battlePlay(s, n).notes;
        written.forEach((w, i) => {
          const x = notes[i];
          if (louder.length < 5 && (!x || x.wave !== w.wave || x.gain > w.gain + 1e-12)) louder.push(`${s} ${n}: note ${i} is ${x?.wave} at ${x?.gain}, written ${w.wave} at ${w.gain}`);
        });
      }
      expect(louder, s).toEqual([]);
    }
  });

  it("the game plays each battle sound's plays in their order, a count a sound: a play's notes, pitch, level and place in the noise (R315)", () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx, PLAIN);
    sound.unlock();
    const g = battleGain(100);
    // Rifles, flak, a tank gun, a dogfight and bombs by turns, two seconds apart: one count for them all would give the
    // second burst of rifles the third play.
    const kinds = [0, 7, 0, 1, 0, 7, 5, 0, 1, 6, 7, 0, 5, 6, 1];
    const count = BATTLE_SOUNDS.map(() => 0);
    const seen: string[] = [];
    kinds.forEach((kind, i) => {
      const sources = made.oscillators.length;
      const gains = made.peaks.length;
      sound.battle({ now: i * 2000, metresPerPx: 100, voices: [{ kind, at: i * 2000, pan: 0.5 }], engaged: 0, paused: false });
      const s = BATTLE_SOUNDS[kind]!;
      const play = battlePlay(s, count[kind]!++);
      // The voice's sources (the rumble's own, made at the first of them, never stops).
      const got = made.oscillators.slice(sources).filter((o) => o.stop > 0);
      expect(got.length, `${s}, voice ${i}`).toBe(play.notes.length);
      got.forEach((o, j) => {
        const n = play.notes[j]!;
        expect(o.type, `${s}, voice ${i}, note ${j}`).toBe(n.wave);
        expect(o.hz, `${s}, voice ${i}, note ${j}`).toBeCloseTo(n.hz * play.pitch, 6);
        expect(o.start, `${s}, voice ${i}, note ${j}`).toBeCloseTo(10.01 + n.at, 9);
        // A noise note from the play's own place in the noise.
        expect(o.offset, `${s}, voice ${i}, note ${j}`).toBeCloseTo(n.wave === 'noise' ? (n.at * 7.919 + n.hz * 0.0013 + play.cut * NOISE_SECONDS) % NOISE_SECONDS : 0, 9);
      });
      // Its room's share, then each note at the zoom's level and the play's.
      const levels = made.peaks.slice(gains, gains + 1 + play.notes.length);
      expect(levels[0], `${s}, voice ${i}`).toBeCloseTo(BATTLE_WET[s], 9);
      play.notes.forEach((n, j) => expect(levels[1 + j], `${s}, voice ${i}, note ${j}`).toBeCloseTo(n.gain * g * play.gain, 9));
      seen.push(`${s} ${play.shape}`);
    });
    expect(sound.battleVoices).toBe(kinds.length);
    expect(count).toEqual([5, 3, 0, 0, 0, 2, 2, 3, 0, 0, 0, 0]);
    // The five bursts of rifles: no two running of one shape.
    const rifles = seen.filter((x) => x.startsWith('smallArms'));
    rifles.forEach((x, i) => i > 0 && expect(x).not.toBe(rifles[i - 1]));
  });

  // ROADMAP R556 (ADR-1456): where guns fire black powder a shot has the sound of its time, and no other: a line's volley, a field gun, a broadside, horse sallying.
  it('every shot of a time of black powder has a sound of its own time, and 1938 its own as before (R556)', () => {
    const named = (weapon: number, rides = false): string => BATTLE_SOUNDS[shotSound(weapon, true, rides)]!;
    expect(named(Weapon.smallArms)).toBe('volley');
    expect(named(Weapon.smallArms, true)).toBe('charge');
    expect(named(Weapon.shell)).toBe('fieldGun');
    expect(named(Weapon.cannon)).toBe('fieldGun');
    expect(named(Weapon.naval)).toBe('broadside');
    for (const w of Object.values(Weapon)) {
      for (const rides of [false, true]) {
        expect(POWDER_SOUNDS as readonly string[], `weapon ${w}`).toContain(named(w, rides));
        // Whoever rides in 1938 fires as the rest.
        expect(shotSound(w, false, rides), `weapon ${w}`).toBe(w);
      }
    }
    // What a play is comes of its sound's index: 1938's eight stand where they stood.
    expect(BATTLE_SOUNDS.slice(0, 8)).toEqual(['smallArms', 'cannon', 'shell', 'naval', 'torpedo', 'dogfight', 'bombs', 'flak']);
    expect(BATTLE_SOUNDS.slice(8)).toEqual([...POWDER_SOUNDS]);
  });

  it('no gun of black powder begins with the crack of a rifle; a line is ten muskets and a broadside seven guns; what a gun fired lands with its tracer (R556)', () => {
    const each = <T>(s: (typeof BATTLE_SOUNDS)[number], of: (notes: readonly Note[]) => T): T[] => Array.from({ length: 600 }, (_, n) => of(battlePlay(s, n).notes));
    const span = (xs: readonly number[]): [number, number] => [Math.min(...xs), Math.max(...xs)];
    for (const s of POWDER_SOUNDS) {
      const sharp = each(s, (notes) => notes.filter((n) => n.wave === 'noise' && (n.attack ?? 0) < 0.001).length);
      // Timber breaks where a broadside lands, and nothing else is that sudden.
      expect(Math.max(...sharp), s).toBe(0);
      // A noise over a rifle's 2,300 Hz is spray alone.
      const high = each(s, (notes) => notes.filter((n) => n.wave === 'noise' && n.filter === 'highpass').length);
      expect(span(high), s).toEqual(s === 'broadside' ? [1, 1] : [0, 0]);
    }
    // A musket's report is a tenth of a second at the most, and falls; the roar they run together into is longer.
    const shots = (notes: readonly Note[]): number => new Set(notes.filter((n) => n.wave === 'noise' && n.to !== undefined && n.dur <= 0.1).map((n) => n.at)).size;
    expect(span(each('volley', shots))).toEqual([6, 10]);
    const guns = (notes: readonly Note[]): number => notes.filter((n) => n.wave === 'noise' && n.to === 75).length;
    expect(span(each('broadside', guns))).toEqual([1, 7]);
    for (const [s, w] of [['fieldGun', Weapon.shell], ['broadside', Weapon.naval]] as const) {
      const flight = LOOKS[w].flight / 1000;
      expect(OLD_FLIGHT[s], s).toBeCloseTo(flight, 9);
      expect(Math.min(...each(s, (notes) => notes.filter((n) => Math.abs(n.at - flight) < 1e-9).length)), s).toBeGreaterThanOrEqual(1);
    }
  });

  it('of one snapshot two volleys at most are heard, and the guns before them (R556)', () => {
    const of = (s: (typeof BATTLE_SOUNDS)[number]): number => BATTLE_SOUNDS.indexOf(s);
    const v = (s: (typeof BATTLE_SOUNDS)[number], at: number) => ({ kind: of(s), at, pan: 0.5 });
    const many = [...Array.from({ length: 12 }, (_, i) => v('volley', i)), v('charge', 3), v('fieldGun', 50), v('broadside', 60), v('fieldGun', 40)];
    expect(pickVoices(many, 99).map((x) => [BATTLE_SOUNDS[x.kind], x.at])).toEqual([['broadside', 60], ['fieldGun', 40], ['fieldGun', 50], ['charge', 3], ['volley', 0], ['volley', 1]]);
  });

  it("the far front of black powder is guns and musketry of its own, as many notes or fewer than twice 1938's, each over in two seconds and a half (R556)", () => {
    for (const s of FAR_SOUNDS) {
      expect(FAR_OLD_NOTES[s], s).not.toEqual(FAR_NOTES[s]);
      expect(FAR_OLD_NOTES[s].length, s).toBeLessThan(2 * FAR_NOTES[s].length);
      for (const n of FAR_OLD_NOTES[s]) expect(n.at + n.dur, s).toBeLessThanOrEqual(2.5);
    }
  });
});

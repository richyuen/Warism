import { describe, expect, it } from 'vitest';
import { MUSIC_DUCK } from '../../src/app/music';
import { Sound, type SoundContext } from '../../src/app/sound';
import { EventKind } from '../../src/shared/events';
import type { TickerRow } from '../../src/shared/history';
import {
  easePlayed,
  easeTension,
  layerLevels,
  MUSIC_BEAT,
  MUSIC_LAYERS,
  musicPhrase,
  PHRASE_SECONDS,
  playerTension,
  TENSION_FULL,
  TENSION_HOURS,
  TENSION_SECONDS,
  tensionOf,
  WAR_FILLED,
  WAR_FULL_FROM,
  warPlan,
  warSection,
  warWeight,
  type MusicLayer,
} from '../../src/shared/music';
import { CALL_SECONDS, type Note } from '../../src/shared/sound';
import { SPEED_LEVELS } from '../../src/shared/speed';

// ROADMAP R297 (ADR-1220): the music's notes, its mix by the world's tension, and its switch. No audio runs in Node: the
// context below counts the sources started on it, keeps each gain's last value (and what it was sent towards, with when:
// R318), and each oscillator's pitch (and what it glides to) with when it starts.

function fakeContext() {
  const made = { sources: 0, gains: [] as { value: number; set: number[]; targets: [number, number][] }[], starts: [] as { hz: number; to: number | null; at: number }[] };
  const param = () => {
    const set: number[] = [];
    const targets: [number, number][] = [];
    const to = (v: number): void => {
      p.value = v;
      set.push(v);
    };
    const p = {
      value: 0,
      set,
      targets,
      setValueAtTime: to,
      linearRampToValueAtTime: to,
      exponentialRampToValueAtTime: to,
      setTargetAtTime: (v: number, at: number): void => {
        to(v);
        targets.push([v, at]);
      },
      cancelScheduledValues: () => {},
    };
    return p;
  };
  const node = () => ({ connect: () => {}, disconnect: () => {} });
  const source = () => ({ ...node(), start: () => void made.sources++, stop: () => {} });
  const ctx = {
    currentTime: 10,
    sampleRate: 8000,
    destination: {},
    state: 'running' as AudioContextState,
    resume: () => Promise.resolve(),
    createGain: () => {
      const gain = param();
      made.gains.push(gain);
      return { ...node(), gain };
    },
    createOscillator: () => {
      const frequency = param();
      const start = (at: number): void => {
        made.sources++;
        made.starts.push({ hz: frequency.set[0] ?? 0, to: frequency.set[1] ?? null, at });
      };
      return { ...node(), start, stop: () => {}, type: 'sine', frequency };
    },
    createBufferSource: () => ({ ...source(), buffer: null, loop: false, loopStart: 0, loopEnd: 0 }),
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', Q: param(), frequency: param() }),
    createBuffer: (channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c: number) => data[c]! };
    },
    createConvolver: () => ({ ...node(), buffer: null, normalize: true }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createWaveShaper: () => ({ ...node(), curve: null, oversample: 'none' }),
    createStereoPanner: () => ({ ...node(), pan: param() }),
  };
  return { ctx: ctx as unknown as SoundContext & { currentTime: number }, made };
}

const nation = (id: number, landShare: number, men = 1000) => ({ id, landShare, men });
const war = (attackers: number[], defenders: number[], fought = true) => ({ attackers, defenders, fought });
type N = ReturnType<typeof nation>;
type Wr = ReturnType<typeof war>;
const stats = (nations: N[], wars: Wr[], tick: number, world: number, player = 0, fronts: { mine: number }[] = []) => ({ nations, wars, tick, world, player, fronts });

const heart = (n: { hz: number; to?: number | null }): boolean => n.hz === 90 && n.to === 45;
const timpani = (n: { hz: number; to?: number | null }): boolean => n.to !== undefined && n.to !== null && Math.abs(n.hz / n.to - 1.06) < 1e-9;

describe('music (ROADMAP R297)', () => {
  it('peace alone at 0, crisis at its fullest at a half, war alone at 1', () => {
    expect(layerLevels(0)).toEqual({ peace: 1, crisis: 0, war: 0 });
    const half = layerLevels(0.5);
    expect(half.crisis).toBe(1);
    expect(half.peace).toBeCloseTo(0.2);
    expect(half.war).toBeCloseTo(1 / 6);
    expect(layerLevels(1)).toEqual({ peace: 0, crisis: 0, war: 1 });
    // Out of range is held to it.
    expect(layerLevels(-1)).toEqual(layerLevels(0));
    expect(layerLevels(2)).toEqual(layerLevels(1));
  });

  it("the tension is the land of nations at war, full at TENSION_FULL of the world's", () => {
    const nations = [nation(1, 0.3), nation(2, 0.2), nation(3, 0.5)];
    expect(tensionOf(nations, [])).toBe(0);
    expect(tensionOf(nations, [war([1], [2])])).toBeCloseTo(0.5 / TENSION_FULL);
    // A nation in two wars counts once; everyone at war is full.
    expect(tensionOf(nations, [war([1], [2]), war([1, 3], [2])])).toBe(1);
    // A nation not in the list (dead) counts for nothing.
    expect(tensionOf(nations, [war([9], [2])])).toBeCloseTo(0.2 / TENSION_FULL);
    expect(tensionOf([], [])).toBe(0);
  });

  it('the tension eases over game time: a month two thirds of the way, a day hardly', () => {
    expect(easeTension(0, 1, TENSION_HOURS)).toBeCloseTo(1 - Math.exp(-1));
    expect(easeTension(0, 1, 24)).toBeLessThan(0.05);
    expect(easeTension(0.4, 1, 0)).toBe(0.4);
    expect(easeTension(0.4, 0, 1e9)).toBeCloseTo(0);
  });

  it('a phrase is the same notes for the same number, the bells and clusters vary from one to the next', () => {
    for (const layer of MUSIC_LAYERS) {
      expect(musicPhrase(layer, 7)).toEqual(musicPhrase(layer, 7));
      for (const n of musicPhrase(layer, 3)) {
        expect(n.at).toBeGreaterThanOrEqual(0);
        expect(n.at).toBeLessThan(PHRASE_SECONDS[layer]);
        expect(n.dur).toBeGreaterThan(0);
        expect(n.gain).toBeGreaterThan(0);
        if (n.release !== undefined) expect(n.release + (n.attack ?? 0)).toBeLessThanOrEqual(n.dur);
      }
    }
    const bells = (k: number) => JSON.stringify(musicPhrase('peace', k).filter((n) => n.dur === 2.6));
    expect(new Set([0, 4, 8, 12].map(bells)).size).toBeGreaterThan(1);
    const clusters = (k: number) => JSON.stringify(musicPhrase('crisis', k).filter((n) => n.hz > 1000));
    expect(new Set([0, 1, 2, 3].map(clusters)).size).toBeGreaterThan(1);
    // No written melody: the war's strings are its chord's root, octave and fifth only.
    const strings = musicPhrase('war', 0).filter((n) => n.wave === 'sawtooth' && n.dur < 0.3);
    expect(strings.length).toBe(64);
  });

  // ROADMAP R313 (ADR-1225 (8)): the crisis's heartbeat and the war's timpani on one beat. They were 1.2 and 1.25 s apart,
  // and between tension 0.55 and 0.84, where both sound, they drifted through each other every 30 s.
  // R314: the timpani strike a figure of the beats and in a phrase of the strings alone none (they struck every beat): the
  // heartbeat is on every beat as it was, and every stroke of the timpani that sounds is on one.
  it("every heartbeat of the crisis is on a beat of 1.25 s from the music's start, and every timpani stroke of the war (R313)", () => {
    expect(MUSIC_BEAT).toBe(1.25);
    // Twenty phrases of the crisis last as long as twenty-five of the war: 250 s, 200 beats.
    expect(PHRASE_SECONDS.crisis).toBe(12.5);
    expect(20 * PHRASE_SECONDS.crisis).toBe(25 * PHRASE_SECONDS.war);
    const beats = (layer: MusicLayer, phrases: number, is: (n: Note) => boolean, weight = 0): number[] => {
      const at: number[] = [];
      for (let k = 0; k < phrases; k++) for (const n of musicPhrase(layer, k, weight)) if (is(n)) at.push((k * PHRASE_SECONDS[layer] + n.at) / MUSIC_BEAT);
      return at.sort((a, b) => a - b);
    };
    const every = Array.from({ length: 200 }, (_, i) => i);
    // Exactly: a beat, a phrase and an eighth are whole in binary.
    expect(beats('crisis', 20, heart)).toEqual(every);
    // The timpani over 400 phrases (3,200 beats): each stroke on a beat and no beat struck twice, more than half the beats
    // struck, and the same strokes at every weight.
    const strokes = beats('war', 400, timpani);
    expect(strokes.every((b) => Number.isInteger(b))).toBe(true);
    expect(new Set(strokes).size).toBe(strokes.length);
    expect(strokes.length).toBeGreaterThan(1600);
    expect(strokes.length).toBeLessThan(3200);
    for (const weight of [0.5, 1]) expect(beats('war', 400, timpani, weight)).toEqual(strokes);
    // A phrase with the timpani has every bar's first beat (a phrase is four bars of two beats), struck the harder.
    for (let k = 0; k < 400; k++) {
      const struck = musicPhrase('war', k).filter(timpani);
      if (warSection(k) === 'strings') expect(struck).toEqual([]);
      else expect(struck.filter((n) => n.gain === 0.55).map((n) => n.at / MUSIC_BEAT)).toEqual([0, 2, 4, 6]);
    }
    // A heartbeat's second thump follows its first as it did: a heart's own interval, not the beat's.
    const crisis = musicPhrase('crisis', 3);
    const second = crisis.filter((n) => n.hz === 80 && n.to === 42).map((n) => n.at);
    expect(second).toEqual(crisis.filter(heart).map((n) => n.at + 0.28));
    // The drones, the tones and the swell in proportion to the phrase: the second drone begins half way, each rings 3/4 of
    // a phrase and fades in and out over a quarter, so that one takes over from the other as before.
    const drones = crisis.filter((n) => n.wave === 'sawtooth' && n.lp === 320);
    expect(drones.map((n) => n.at)).toEqual([0, 0, PHRASE_SECONDS.crisis / 2, PHRASE_SECONDS.crisis / 2]);
    for (const n of drones) {
      expect(n.dur / PHRASE_SECONDS.crisis).toBeCloseTo(0.75, 9);
      expect(n.attack! / PHRASE_SECONDS.crisis).toBeCloseTo(0.25, 9);
      expect(n.release! / PHRASE_SECONDS.crisis).toBeCloseTo(0.25, 9);
    }
  });

  it('as the game plays them the heartbeat and the timpani fall together, and again after the music was off (R313)', () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx);
    sound.unlock();
    // The game's timer: a step every 200 ms of the context's clock.
    const run = (seconds: number): void => {
      for (let t = 0; t < seconds; t += 0.2) {
        ctx.currentTime += 0.2;
        sound.musicOn = true;
      }
    };
    const strokes = (from: number): { hearts: number[]; timpani: number[] } => {
      const given = made.starts.slice(from);
      return { hearts: given.filter(heart).map((s) => s.at), timpani: given.filter(timpani).map((s) => s.at) };
    };
    // The beats the timpani strike in the war's first `phrases` phrases, counted from the first's start (R314: `warPlan`).
    const planned = (phrases: number): number[] => {
      const at: number[] = [];
      for (let k = 0; k < phrases; k++) warPlan(k).timpani.forEach((on, b) => on === 1 && at.push(k * 8 + b));
      return at;
    };
    const together = (from: number, seconds: number): { first: number; struck: number[] } => {
      const { hearts, timpani: strokesOf } = strokes(from);
      const first = hearts[0]!;
      // The heartbeat from the first moment, one on every beat.
      const whole = Math.floor((seconds - 1) / MUSIC_BEAT);
      expect(hearts.length).toBeGreaterThanOrEqual(whole);
      hearts.forEach((t, i) => expect((t - first) / MUSIC_BEAT, `heartbeat ${i}`).toBeCloseTo(i, 6));
      // Each stroke of the timpani with a heartbeat: a whole number of beats from the first, none before it.
      expect(strokesOf.length).toBeGreaterThan(0);
      const struck = strokesOf.map((t) => (t - first) / MUSIC_BEAT);
      struck.forEach((b, i) => expect(Math.abs(b - Math.round(b)), `timpani ${i}`).toBeLessThan(1e-6));
      const on = struck.map((b) => Math.round(b));
      expect(Math.min(...on)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...on)).toBeLessThanOrEqual(hearts.length);
      return { first, struck: on };
    };
    sound.musicOn = true;
    run(70);
    const { first, struck } = together(0, 70);
    expect(first).toBeCloseTo(10.05, 9);
    // From the war's first phrase: the strokes its phrases plan, the first with the first heartbeat (six whole phrases and
    // what was given of the next).
    expect(struck.length).toBeGreaterThanOrEqual(planned(6).length);
    expect(struck).toEqual(planned(9).slice(0, struck.length));
    expect(struck[0]).toBe(0);
    // Off for an odd while and on again: each layer goes on from its next phrase, all from one moment.
    sound.musicOn = false;
    ctx.currentTime += 3.37;
    const from = made.starts.length;
    sound.musicOn = true;
    run(40);
    const again = together(from, 40);
    expect(again.first).toBeGreaterThan(first + 70);
    // Muted and back: the same.
    sound.muted = true;
    ctx.currentTime += 1.11;
    const then = made.starts.length;
    sound.muted = false;
    run(30);
    together(then, 30);
    sound.musicOn = false;
  });

  it('off by default: no note and no music graph; on, notes are scheduled; muted or off again, none more', () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx);
    sound.unlock();
    const gains = made.gains.length;
    expect(sound.musicOn).toBe(false);
    expect(sound.musicNotes).toBe(0);
    expect(made.gains.length).toBe(gains);

    sound.musicOn = true;
    const first = sound.musicNotes;
    expect(first).toBeGreaterThan(0);
    expect(made.sources).toBeGreaterThan(0);
    // A quiet world: the peace alone.
    expect(sound.musicLevels).toEqual({ peace: 1, crisis: 0, war: 0 });

    sound.muted = true;
    ctx.currentTime += 30;
    sound.musicOn = true;
    expect(sound.musicNotes).toBe(first);
    sound.muted = false;
    expect(sound.musicNotes).toBeGreaterThan(first);
    const second = sound.musicNotes;
    sound.musicOn = false;
    ctx.currentTime += 30;
    sound.musicOn = false;
    expect(sound.musicNotes).toBe(second);
  });

  it("the stats' wars set the mix; a new world starts from its own; a cue of the news lowers the music", () => {
    const { ctx, made } = fakeContext();
    const sound = new Sound(() => ctx);
    sound.unlock();
    sound.musicOn = true;
    const nations = [nation(1, 0.4), nation(2, 0.4), nation(3, 0.2)];
    sound.onStats(stats(nations, [], 100, 1));
    expect(sound.tension).toBe(0);
    // A world war breaks out: a day later the tension has hardly moved, a year later it is full.
    sound.onStats(stats(nations, [war([1], [2])], 124, 1));
    expect(sound.tension).toBeLessThan(0.05);
    sound.onStats(stats(nations, [war([1], [2])], 124 + 365 * 24, 1));
    expect(sound.tension).toBeCloseTo(1);
    expect(sound.musicLevels!.war).toBeCloseTo(1);
    // A load of a world at peace: at peace at once.
    sound.onStats(stats(nations, [], 50, 2));
    expect(sound.tension).toBe(0);

    const ducked = (): boolean => made.gains.some((g) => g.set.includes(MUSIC_DUCK));
    expect(ducked()).toBe(false);
    // A soft cue, a town's or the air's, leaves the music as it is (R311).
    sound.play('town');
    sound.play('air');
    expect(sound.asked).toEqual(['town', 'air']);
    expect(ducked()).toBe(false);
    sound.play('war');
    expect(ducked()).toBe(true);
  });

  // ROADMAP R318 (ADR-1225, the user's "A sound for your nation"): the call before the news of the nation played is as
  // quiet as an interface sound and is heard over the music as it is (in its gongs' band 9 to 12 dB over the war's music
  // at its fullest), so the music goes down when the cue begins, the call's notes over, and under a call alone not at all.
  it('the call of the nation played leaves the music as it is: the music goes down when its cue begins (R318)', () => {
    const { ctx, made } = fakeContext();
    let now = 0;
    const sound = new Sound(() => ctx, undefined, () => now);
    sound.unlock();
    sound.musicOn = true;
    const row = (i: number, kind: number): TickerRow => ({ i, kind, tick: i, a: 1, b: 2, x: 0, y: 0, an: '=A', bn: '=B', of: '' });
    /** When the music was sent down, in the context's seconds. */
    const downs = (): number[] => made.gains.flatMap((g) => g.targets.filter(([v]) => v === MUSIC_DUCK).map(([, at]) => at));
    sound.onTicker([], 1);
    // Another nation's war, watching: down from the cue's start, as ever.
    sound.onTicker([row(0, EventKind.WarDeclared)], 1, [EventKind.WarDeclared]);
    expect(sound.called).toBe(0);
    expect(downs().length).toBe(1);
    expect(downs()[0]).toBeCloseTo(10.02, 9);
    // An army massing on the played nation's border: the call and a soft cue, and the music as it is.
    now = 20;
    ctx.currentTime = 30;
    const massing = row(1, EventKind.MassingSeen);
    sound.onTicker([massing], 1, [EventKind.MassingSeen], [massing]);
    expect([sound.called, sound.asked.at(-1)]).toEqual([1, 'town']);
    expect(downs().length).toBe(1);
    // A war on it: down when the war's cue begins, the call's notes over.
    now = 40;
    ctx.currentTime = 50;
    const mine = row(2, EventKind.WarDeclared);
    sound.onTicker([mine], 1, [EventKind.WarDeclared], [massing, mine]);
    expect([sound.called, sound.asked.at(-1)]).toEqual([2, 'war']);
    expect(downs().length).toBe(2);
    expect(downs()[1]).toBeCloseTo(50.02 + CALL_SECONDS, 9);
    // The call alone, its cue held (a second war within the first's length): the music as it is.
    now = 40.5;
    ctx.currentTime = 50.5;
    const second = row(3, EventKind.WarDeclared);
    sound.onTicker([second], 1, [EventKind.WarDeclared], [massing, mine, second]);
    expect([sound.called, sound.held]).toEqual([3, 1]);
    expect(downs().length).toBe(2);
  });

  it("with a nation played, its own: at peace half the world's, at war unfought the crisis, fought 0.75 to 1 by its men on the fronts (R298)", () => {
    const nations = [nation(1, 0.3, 1000), nation(2, 0.2), nation(3, 0.5)];
    // Watching, or the nation played not among the living: none of its own.
    expect(playerTension(0, nations, [], [], 0.8)).toBeNull();
    expect(playerTension(9, nations, [], [], 0.8)).toBeNull();
    // At peace: half the world's.
    expect(playerTension(3, nations, [war([1], [2])], [], 0.8)).toBeCloseTo(0.4);
    expect(playerTension(3, nations, [], [], 0)).toBe(0);
    // At war, no battle within ten days: 0.5 and half the world's (R304: the replay's wars seldom meet in battle; in a world
    // war it is the war, in a war of its own alone the crisis).
    expect(playerTension(1, nations, [war([1], [2], false)], [], 0)).toBe(0.5);
    expect(playerTension(1, nations, [war([1], [2], false)], [], 0.2)).toBeCloseTo(0.6);
    expect(playerTension(1, nations, [war([1], [2], false)], [], 1)).toBe(1);
    expect(playerTension(1, nations, [war([1], [2], false)], [], 1.4)).toBe(1);
    // Fought with few men on its fronts in a world war: the world war's (R304).
    expect(playerTension(1, nations, [war([1], [2])], [{ mine: 10 }], 1)).toBe(1);
    // Fought: 0.75 with nobody on a front, 1 with all its men there; a front's men counted twice are still all of them.
    expect(playerTension(1, nations, [war([1], [2], false), war([3], [1])], [], 0)).toBe(0.75);
    expect(playerTension(1, nations, [war([1], [2])], [{ mine: 500 }], 0)).toBeCloseTo(0.875);
    expect(playerTension(1, nations, [war([1], [2])], [{ mine: 800 }, { mine: 900 }], 0)).toBe(1);
    // A nation with no men at war and fought: 0.75.
    expect(playerTension(1, [nation(1, 0.3, 0), nation(2, 0.2)], [war([1], [2])], [{ mine: 10 }], 0)).toBe(0.75);
  });

  it('the sound hears the nation played; another nation played takes its tension at once, watching again the world (R298)', () => {
    const { ctx } = fakeContext();
    let clock = 0;
    const sound = new Sound(() => ctx, undefined, () => clock);
    sound.unlock();
    sound.musicOn = true;
    const nations = [nation(1, 0.4), nation(2, 0.4), nation(3, 0.2)];
    const wars = [war([1], [2])];
    // Watching: the world at war, 0.8 of the land over 0.6, full.
    sound.onStats(stats(nations, wars, 100, 1));
    expect(sound.tension).toBe(1);
    // Playing the neutral 3: at once its own, half the world's.
    sound.onStats(stats(nations, wars, 101, 1, 3));
    expect(sound.tension).toBeCloseTo(0.5);
    expect(sound.musicLevels!.crisis).toBe(1);
    // Playing 1, fought, all its men on its front: the war at once.
    sound.onStats(stats(nations, wars, 102, 1, 1, [{ mine: 1000 }]));
    expect(sound.tension).toBe(1);
    // Its war over: eased down to half the world's (now at peace: 0) over seconds of the clock (R319, ADR-1225 (4); a
    // month of the game before): a quarter of a second hardly, a minute all the way. The game's hours move nothing: a
    // year of them in no time leaves it where it was.
    sound.onStats(stats(nations, [], 126, 1, 1));
    clock = 0.25;
    expect(sound.tension).toBeGreaterThan(0.95);
    sound.onStats(stats(nations, [], 126 + 365 * 24, 1, 1));
    expect(sound.tension).toBeGreaterThan(0.95);
    clock = 60;
    expect(sound.tension).toBeLessThan(0.01);
  });

  // ROADMAP R319 (ADR-1225 (4), the user's "Music answers sooner"): with a nation played the tension eased over a month
  // of the game, so war coming to it led the music after 36 to 90 days: as many seconds at a day a second, 14 to 36
  // minutes at an hour a second. Played, it eases over seconds of the clock (`TENSION_SECONDS`), the same at every speed
  // and paused, when no statistics come; watching, over the game's month as before.
  it('played, the tension follows in seconds of the clock at every speed and paused; a message moves nothing by itself; watching as before (R319)', () => {
    expect(TENSION_SECONDS).toBe(6);
    expect(easePlayed(0.2, 0.8, 0)).toBe(0.2);
    expect(easePlayed(0.2, 0.8, -1)).toBe(0.2);
    expect(easePlayed(0.2, 0.8, TENSION_SECONDS)).toBeCloseTo(0.2 + 0.6 * (1 - Math.exp(-1)), 12);
    expect(easePlayed(0.2, 0.8, 600)).toBeCloseTo(0.8, 9);

    // A quiet world: a tenth of the tension (6 % of the land at war), the nation played out of it at 0.05.
    const nations = [nation(1, 0.15, 1000), nation(2, 0.15), nation(3, 0.03), nation(4, 0.03), nation(5, 0.64)];
    const far = war([3], [4]);
    expect(playerTension(1, nations, [far], [], tensionOf(nations, [far]))).toBeCloseTo(0.05, 12);
    // War comes to it, fought, with half its men on its fronts: 0.875 (the world's 0.6 gives 0.8, under it).
    const mine = war([2], [1]);
    const fronts = [{ mine: 500 }];
    expect(playerTension(1, nations, [far, mine], fronts, tensionOf(nations, [far, mine]))).toBeCloseTo(0.875, 12);
    const leads = (t: number): string => {
      const l = layerLevels(t);
      return l.war > l.crisis && l.war > l.peace ? 'war' : l.crisis > l.peace ? 'crisis' : 'peace';
    };
    // Max: about 600 hours of the game a second (a message a second at the most).
    const speeds: [string, number][] = [...SPEED_LEVELS.map((v): [string, number] => [String(v), v === 'max' ? 600 : v]), ['paused', 0]];
    expect(speeds.length).toBe(10);
    const rows: string[] = [];
    for (const [name, hours] of speeds) {
      const { ctx } = fakeContext();
      let clock = 100;
      const sound = new Sound(() => ctx, undefined, () => clock);
      sound.unlock();
      sound.musicOn = true;
      let tick = 1000;
      sound.onStats(stats(nations, [far], tick, 1, 1));
      expect(sound.tension, name).toBeCloseTo(0.05, 9);
      expect(leads(sound.tension), name).toBe('peace');
      // The message of the war: it moves nothing by itself.
      clock = 130;
      tick += hours * 30;
      sound.onStats(stats(nations, [far], tick, 1, 1));
      sound.onStats(stats(nations, [far, mine], tick + 1, 1, 1, fronts));
      expect(sound.tension, name).toBeCloseTo(0.05, 9);
      // A message a second while the game runs (none paused), the music stepped as its timer steps it.
      let crisisAt = NaN;
      let warAt = NaN;
      for (let k = 1; k <= 120; k++) {
        clock = 130 + k * 0.1;
        if (hours > 0 && k % 10 === 0) {
          tick += hours;
          const before = sound.tension;
          sound.onStats(stats(nations, [far, mine], tick, 1, 1, fronts));
          expect(sound.tension, `${name}, the message at ${k / 10} s`).toBe(before);
        }
        const lead = leads(sound.tension);
        if (Number.isNaN(crisisAt) && lead === 'crisis') crisisAt = k / 10;
        if (Number.isNaN(warAt) && lead === 'war') warAt = k / 10;
        if (k === 40 || k === 120) {
          // The music itself has it, paused too: its levels are the tension's after a step of its timer.
          sound.musicOn = true;
          const [got, want] = [sound.musicLevels!, layerLevels(sound.tension)];
          for (const l of MUSIC_LAYERS) expect(got[l], `${name}, ${l} at ${k / 10} s`).toBeCloseTo(want[l], 9);
          expect(lead, `${name} at ${k / 10} s`).toBe(k === 40 ? 'crisis' : 'war');
        }
      }
      rows.push(`${name}: the crisis leads after ${crisisAt.toFixed(1)} s, the war after ${warAt.toFixed(1)} s`);
      expect(crisisAt, name).toBeLessThanOrEqual(4);
      expect(warAt, name).toBeLessThanOrEqual(12);
      expect(sound.tension, name).toBeCloseTo(easePlayed(0.05, 0.875, 12), 9);
    }
    process.stderr.write(`R319 played, from 0.05 to 0.875: ${rows.join('; ')}\n`);

    // A war of two seconds of the clock at Max (fifty days of the game): a third of the way or less, and back.
    {
      const { ctx } = fakeContext();
      let clock = 0;
      const sound = new Sound(() => ctx, undefined, () => clock);
      sound.unlock();
      sound.musicOn = true;
      sound.onStats(stats(nations, [far], 0, 1, 1));
      sound.onStats(stats(nations, [far, mine], 1, 1, 1, fronts));
      clock = 1;
      sound.onStats(stats(nations, [far, mine], 600, 1, 1, fronts));
      clock = 2;
      sound.onStats(stats(nations, [far], 1200, 1, 1));
      const moved = (sound.tension - 0.05) / (0.875 - 0.05);
      expect(moved).toBeGreaterThan(0.2);
      expect(moved).toBeLessThanOrEqual(1 / 3);
      clock = 62;
      expect(sound.tension).toBeCloseTo(0.05, 4);
    }

    // Watching, the clock moves nothing: the world's tension is eased at a message over the game's hours, a month two
    // thirds of the way (63 %), whatever the seconds; and the music is told at the message alone.
    {
      const { ctx } = fakeContext();
      let clock = 0;
      const sound = new Sound(() => ctx, undefined, () => clock);
      sound.unlock();
      sound.musicOn = true;
      const world = [nation(1, 0.4), nation(2, 0.4), nation(3, 0.2)];
      sound.onStats(stats(world, [], 100, 1));
      expect(sound.tension).toBe(0);
      sound.onStats(stats(world, [war([1], [2])], 101, 1));
      const start = sound.tension;
      expect(start).toBeLessThan(0.01);
      clock = 60;
      sound.musicOn = true;
      expect(sound.tension).toBe(start);
      expect(sound.musicLevels).toEqual(layerLevels(start));
      sound.onStats(stats(world, [war([1], [2])], 101 + TENSION_HOURS, 1));
      expect(sound.tension).toBeCloseTo(start + (1 - start) * (1 - Math.exp(-1)), 9);
      expect((sound.tension - start) / (1 - start)).toBeGreaterThan(0.6);
      expect((sound.tension - start) / (1 - start)).toBeLessThan(0.7);
    }

    // The nation played dies (not among the living: the world's is heard, ADR-1221): its message moves nothing by
    // itself, whatever the hours since the last, and from there the world's rule holds: the game's hours, not the clock.
    {
      const { ctx } = fakeContext();
      let clock = 0;
      const sound = new Sound(() => ctx, undefined, () => clock);
      sound.unlock();
      sound.musicOn = true;
      const world = [nation(1, 0.4, 1000), nation(2, 0.4), nation(3, 0.2)];
      sound.onStats(stats(world, [], 0, 1, 1));
      sound.onStats(stats(world, [war([2], [1])], 1, 1, 1, [{ mine: 1000 }]));
      clock = 3;
      const before = sound.tension;
      expect(before).toBeCloseTo(easePlayed(0, 1, 3), 9);
      // Gone a month of the game later, the world at peace: where it was.
      const left = [nation(2, 0.8), nation(3, 0.2)];
      sound.onStats(stats(left, [], 1 + TENSION_HOURS, 1, 1));
      expect(sound.tension).toBe(before);
      clock = 63;
      expect(sound.tension).toBe(before);
      sound.onStats(stats(left, [], 1 + 2 * TENSION_HOURS, 1, 1));
      expect(sound.tension).toBeCloseTo(before * Math.exp(-1), 9);
    }
  });
});

// ROADMAP R314 (ADR-1225 and its addendum): the war's phrases vary. Phrase k + 2 was phrase k note for note, 98 notes: one
// loop of 20 s. Every choice is from the hash of the phrase's number (ADR-1220 (3)), and the tension's weight only adds.
describe("the war's phrases (ROADMAP R314)", () => {
  const WEIGHTS = [0, 0.5, 1] as const;
  const midi = (hz: number): number => 69 + 12 * Math.log2(hz / 440);
  const strings = (n: Note): boolean => n.wave === 'sawtooth' && n.dur < 0.3;
  const brass = (n: Note): boolean => n.wave === 'sawtooth' && n.lpTo === 3000;
  const snare = (n: Note): boolean => n.wave === 'noise';
  /** The basses' held D3 under the strings alone: nothing else of the war is that low and that long. */
  const pedal = (n: Note): boolean => n.dur > 5 && Math.abs(midi(n.hz) - 50) < 0.06;
  const held = (n: Note): boolean => n.wave === 'sawtooth' && n.dur > 5 && !pedal(n);

  it('no phrase is the phrase before and no pair of phrases the pair before, at any weight; of the first 64 phrases 24 or more are distinct', () => {
    for (const weight of WEIGHTS) {
      const phrases = Array.from({ length: 1200 }, (_, k) => JSON.stringify(musicPhrase('war', k, weight)));
      const pairs = Array.from({ length: 600 }, (_, p) => phrases[2 * p]! + phrases[2 * p + 1]!);
      for (let k = 1; k < phrases.length; k++) expect(phrases[k] === phrases[k - 1], `phrases ${k - 1} and ${k} at weight ${weight}`).toBe(false);
      for (let p = 1; p < pairs.length; p++) expect(pairs[p] === pairs[p - 1], `pairs ${p - 1} and ${p} at weight ${weight}`).toBe(false);
      expect(new Set(phrases.slice(0, 64)).size).toBeGreaterThanOrEqual(24);
      expect(new Set(pairs.slice(0, 32)).size).toBeGreaterThanOrEqual(24);
      // The loop that was: every phrase the one two before it. Now few are (a second phrase of a pair can be).
      let looped = 0;
      for (let k = 2; k < phrases.length; k++) if (phrases[k] === phrases[k - 2]) looped++;
      expect(looped).toBeLessThan(phrases.length / 50);
    }
  });

  it('a phrase is the same notes for the same number and weight; a heavier one is the lighter one and more notes; 140 notes at most', () => {
    const count = { light: 0, heavy: 0 };
    for (let k = 0; k < 300; k++) {
      let lighter: string[] | null = null;
      for (const weight of [0, 0.25, 0.5, 0.75, 1]) {
        const notes = musicPhrase('war', k, weight);
        expect(notes).toEqual(musicPhrase('war', k, weight));
        expect(notes.length).toBeLessThanOrEqual(140);
        for (const n of notes) {
          expect(n.at).toBeGreaterThanOrEqual(0);
          expect(n.at).toBeLessThan(PHRASE_SECONDS.war);
          expect(n.dur).toBeGreaterThan(0);
          expect(n.gain).toBeGreaterThan(0);
          if (n.release !== undefined) expect(n.release + (n.attack ?? 0)).toBeLessThanOrEqual(n.dur);
        }
        // Every note of the lighter phrase is in this one, as often.
        const now = notes.map((n) => JSON.stringify(n));
        if (lighter) {
          const left = new Map<string, number>();
          for (const n of now) left.set(n, (left.get(n) ?? 0) + 1);
          for (const n of lighter) {
            const has = left.get(n) ?? 0;
            expect(has, `phrase ${k} at weight ${weight}: ${n}`).toBeGreaterThan(0);
            left.set(n, has - 1);
          }
        }
        lighter = now;
      }
      const light = musicPhrase('war', k, 0).length;
      const heavy = musicPhrase('war', k, 1).length;
      // At the full weight a phrase has all the weight gives its section, 20 notes or more: the strings alone the
      // violas' accents (8) and the chords held an octave higher (12), a phrase in full those and more. A phrase with the
      // timpani has the brass and the snare, or it is as it was (two fifths of them: the test of the sections).
      if (warSection(k) === 'timpani') expect(heavy === light || heavy >= light + 20, `phrase ${k}: ${light} and ${heavy} notes`).toBe(true);
      else expect(heavy).toBeGreaterThanOrEqual(light + 20);
      count.light += light;
      count.heavy += heavy;
    }
    expect(count.heavy / 300).toBeGreaterThan(count.light / 300 + 20);
    // Unweighted a phrase is as it was at most (R297's 98 notes), and a call with no weight is the unweighted phrase.
    expect(musicPhrase('war', 5)).toEqual(musicPhrase('war', 5, 0));
    expect(musicPhrase('war', 5, 0.19)).toEqual(musicPhrase('war', 5, 0));
  });

  it('a phrase is a section: the strings alone over the held D, with the timpani, or in full with the brass and the snare; never the strings alone twice', () => {
    const count = { strings: 0, timpani: 0, full: 0 };
    // Of the phrases with the timpani, how many the weight plays in full.
    const filled = new Map<number, number>(WEIGHTS.map((w) => [w, 0]));
    let withTimpani = 0;
    for (let k = 0; k < 3000; k++) {
      const section = warSection(k);
      count[section]++;
      expect(warPlan(k).section).toBe(section);
      if (k > 0 && section === 'strings') expect(warSection(k - 1), `phrases ${k - 1} and ${k}`).not.toBe('strings');
      if (k >= 300) continue;
      for (const weight of WEIGHTS) {
        const notes = musicPhrase('war', k, weight);
        const what = `phrase ${k} (${section}) at weight ${weight}`;
        // The strings play every eighth in every section, the high strings hold every chord.
        expect(notes.filter(strings).length, what).toBeGreaterThanOrEqual(64);
        expect(notes.filter(held).length, what).toBeGreaterThanOrEqual(12);
        expect(notes.some(timpani), what).toBe(section !== 'strings');
        // The brass and the snare go together: the full section's, and with the weight a phrase with the timpani takes
        // them (below); the strings alone never.
        expect(notes.some(snare), what).toBe(notes.some(brass));
        if (section !== 'timpani') expect(notes.some(brass), what).toBe(section === 'full');
        else if (notes.some(brass)) filled.set(weight, filled.get(weight)! + 1);
        // The held D: two sawtooths and a sine at each of the phrase's two chords, begun with the chord.
        const low = notes.filter(pedal);
        expect(low.length, what).toBe(section === 'strings' ? 6 : 0);
        expect(new Set(low.map((n) => n.at)), what).toEqual(new Set(section === 'strings' ? [0, PHRASE_SECONDS.war / 2] : []));
      }
      if (section === 'timpani') withTimpani++;
    }
    // Unweighted no phrase with the timpani is in full; at the full weight three fifths of them, the rest as they were
    // (the war at its height keeps its three sections); at half the weight half as many.
    expect(withTimpani).toBeGreaterThan(100);
    expect(WAR_FILLED).toBe(0.6);
    expect(filled.get(0)).toBe(0);
    expect(filled.get(1)! / withTimpani).toBeGreaterThan(0.45);
    expect(filled.get(1)! / withTimpani).toBeLessThan(0.75);
    expect(filled.get(0.5)! / withTimpani).toBeGreaterThan(0.17);
    expect(filled.get(0.5)! / withTimpani).toBeLessThan(0.43);
    expect(filled.get(0.5)!).toBeLessThan(filled.get(1)!);
    // Each a real share of the phrases: the strings alone a sixth to a quarter, the other two a third or more each.
    expect(count.strings / 3000).toBeGreaterThan(1 / 6);
    expect(count.strings / 3000).toBeLessThan(1 / 4);
    expect(count.timpani / 3000).toBeGreaterThan(1 / 3);
    expect(count.full / 3000).toBeGreaterThan(1 / 3);
  });

  it('each two phrases are four chords that end on the dominant, begun at home and away by turns; every progression, figure and stroke pattern is heard', () => {
    const progressions = new Set<string>();
    const figures = new Set<string>();
    const strokes = new Set<string>();
    for (let p = 0; p < 300; p++) {
      const a = warPlan(2 * p);
      const b = warPlan(2 * p + 1);
      const roots = [...a.chords, ...b.chords].map((c) => c.root);
      // D minor's dominant (A) last; a pair of an even number begins on D, the next does not: no pair is the pair before.
      expect(roots[3]).toBe(33);
      expect(roots[0] === 38, `pair ${p}: ${roots.join(' ')}`).toBe(p % 2 === 0);
      expect(roots.slice(0, 3)).not.toContain(33);
      // The strings' figure is the pair's.
      expect(a.figure).toEqual(b.figure);
      expect(a.figure.every((x) => x === 0 || x === 7 || x === 12)).toBe(true);
      progressions.add(roots.join(' '));
      figures.add(a.figure.join(' '));
      strokes.add(a.timpani.join(''));
      strokes.add(b.timpani.join(''));
    }
    expect(progressions.size).toBe(8);
    expect(figures.size).toBe(4);
    // Four figures of the beats, and none (the strings alone).
    expect(strokes.size).toBe(5);
    expect(strokes).toContain('00000000');
    expect(strokes).toContain('11111111');
  });

  it("no written melody: every string plays its chord's root, fifth or octave, and what is held is of the chord or the tonic, at every weight", () => {
    for (let k = 0; k < 300; k++) {
      const plan = warPlan(k);
      for (const weight of WEIGHTS) {
        for (const n of musicPhrase('war', k, weight)) {
          if (n.wave === 'noise' || timpani(n)) continue;
          const chord = plan.chords[n.at < PHRASE_SECONDS.war / 2 ? 0 : 1];
          const what = `phrase ${k} at weight ${weight}: ${n.hz.toFixed(2)} Hz at ${n.at}`;
          if (strings(n)) {
            const over = midi(n.hz) - chord.root;
            expect(Math.abs(over - Math.round(over)), what).toBeLessThan(1e-6);
            expect([0, 7], what).toContain(Math.round(over) % 12);
            expect(Math.round(over), what).toBeGreaterThanOrEqual(0);
            expect(Math.round(over), what).toBeLessThanOrEqual(36);
          } else if (pedal(n)) {
            expect(n.hz, what).toBeLessThan(150);
          } else {
            // The brass and the high strings: a note of the chord's triad in some octave, a few cents off it (a pair detuned).
            const near = chord.triad.map((m) => {
              const d = (((midi(n.hz) - m) % 12) + 12) % 12;
              return Math.min(d, 12 - d);
            });
            expect(Math.min(...near), what).toBeLessThan(0.09);
          }
        }
      }
    }
    // The first phrase unweighted: 64 strings (the basses and their octave on every eighth), begun at home on D minor.
    const first = musicPhrase('war', 0).filter(strings);
    expect(first.length).toBe(64);
    expect(warPlan(0).chords.map((c) => c.root)[0]).toBe(38);
  });

  it('the sections fill from tension 0.75 to 1', () => {
    expect(WAR_FULL_FROM).toBe(0.75);
    expect(warWeight(0)).toBe(0);
    expect(warWeight(0.75)).toBe(0);
    expect(warWeight(0.875)).toBe(0.5);
    expect(warWeight(1)).toBe(1);
    expect(warWeight(1.5)).toBe(1);
    // The weight brings each thing in once: more notes at each step from 0 to 1, over many phrases.
    const notes = (weight: number): number => {
      let n = 0;
      for (let k = 0; k < 200; k++) n += musicPhrase('war', k, weight).length;
      return n;
    };
    const steps = [0, 0.2, 0.4, 0.6, 0.8, 1].map(notes);
    for (let i = 1; i < steps.length; i++) expect(steps[i]!, `weight ${i / 5}`).toBeGreaterThan(steps[i - 1]!);
  });

  it("as the game plays it a phrase has the weight of the tension it is made at; a fullness set is taken whatever the tension", () => {
    // 40 s of the music at one tension (a world's first statistics set it at once): how many notes reached the context.
    const played = (atWar: number, fullness: number | null = null): number => {
      const { ctx } = fakeContext();
      const sound = new Sound(() => ctx);
      sound.unlock();
      if (fullness !== null) sound.musicFullness = fullness;
      // Nations 1 and 2 at war hold `atWar` of the land: a tension of that over TENSION_FULL.
      sound.onStats(stats([nation(1, atWar / 2), nation(2, atWar / 2), nation(3, 1 - atWar)], [war([1], [2])], 100, 1));
      sound.musicOn = true;
      for (let t = 0; t < 40; t += 0.2) {
        ctx.currentTime += 0.2;
        sound.musicOn = true;
      }
      expect(sound.tension).toBeCloseTo(Math.min(1, atWar / TENSION_FULL), 9);
      sound.musicOn = false;
      return sound.musicNotes;
    };
    // All three layers are scheduled at every tension (their faders mix them): the notes differ by the war's weight alone.
    const light = played(0);
    expect(played(0.75 * TENSION_FULL)).toBe(light);
    const half = played(0.875 * TENSION_FULL);
    const full = played(TENSION_FULL);
    expect(half).toBeGreaterThan(light);
    expect(full).toBeGreaterThan(half);
    // The bench's: the fullest phrases in a world at peace; and none of the weight in a world at war.
    expect(played(0, 1)).toBe(full);
    expect(played(TENSION_FULL, 0)).toBe(light);
  });
});

import { describe, expect, it } from 'vitest';
import { MUSIC_DUCK } from '../../src/app/music';
import { Sound, type SoundContext } from '../../src/app/sound';
import { easeTension, layerLevels, MUSIC_BEAT, MUSIC_LAYERS, musicPhrase, PHRASE_SECONDS, playerTension, TENSION_FULL, TENSION_HOURS, tensionOf, type MusicLayer } from '../../src/shared/music';
import type { Note } from '../../src/shared/sound';

// ROADMAP R297 (ADR-1220): the music's notes, its mix by the world's tension, and its switch. No audio runs in Node: the
// context below counts the sources started on it, keeps each gain's last value, and each oscillator's pitch (and what it
// glides to) with when it starts.

function fakeContext() {
  const made = { sources: 0, gains: [] as { value: number; set: number[] }[], starts: [] as { hz: number; to: number | null; at: number }[] };
  const param = () => {
    const set: number[] = [];
    const to = (v: number): void => {
      p.value = v;
      set.push(v);
    };
    const p = {
      value: 0,
      set,
      setValueAtTime: to,
      linearRampToValueAtTime: to,
      exponentialRampToValueAtTime: to,
      setTargetAtTime: to,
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
  const heart = (n: { hz: number; to?: number | null }): boolean => n.hz === 90 && n.to === 45;
  const timpani = (n: { hz: number; to?: number | null }): boolean => n.to !== undefined && n.to !== null && Math.abs(n.hz / n.to - 1.06) < 1e-9;

  it("every heartbeat of the crisis and every timpani stroke of the war is on a beat of 1.25 s from the music's start (R313)", () => {
    expect(MUSIC_BEAT).toBe(1.25);
    // Twenty phrases of the crisis last as long as twenty-five of the war: 250 s, 200 beats.
    expect(PHRASE_SECONDS.crisis).toBe(12.5);
    expect(20 * PHRASE_SECONDS.crisis).toBe(25 * PHRASE_SECONDS.war);
    const beats = (layer: MusicLayer, phrases: number, is: (n: Note) => boolean): number[] => {
      const at: number[] = [];
      for (let k = 0; k < phrases; k++) for (const n of musicPhrase(layer, k)) if (is(n)) at.push((k * PHRASE_SECONDS[layer] + n.at) / MUSIC_BEAT);
      return at.sort((a, b) => a - b);
    };
    const every = Array.from({ length: 200 }, (_, i) => i);
    // Exactly: a beat, a phrase and an eighth are whole in binary.
    expect(beats('crisis', 20, heart)).toEqual(every);
    expect(beats('war', 25, timpani)).toEqual(every);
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
    const together = (from: number, seconds: number): number => {
      const { hearts, timpani: strokesOf } = strokes(from);
      const first = hearts[0]!;
      // Both from the same moment, a beat apart from then on, one of each on every beat.
      expect(strokesOf[0]).toBe(first);
      const whole = Math.floor((seconds - 1) / MUSIC_BEAT);
      expect(hearts.length).toBeGreaterThanOrEqual(whole);
      for (const [name, at] of [['heartbeat', hearts], ['timpani', strokesOf]] as const) {
        at.forEach((t, i) => expect((t - first) / MUSIC_BEAT, `${name} ${i}`).toBeCloseTo(i, 6));
      }
      expect(Math.abs(hearts.length - strokesOf.length)).toBeLessThanOrEqual(1);
      return first;
    };
    sound.musicOn = true;
    run(70);
    const first = together(0, 70);
    expect(first).toBeCloseTo(10.05, 9);
    // Off for an odd while and on again: each layer goes on from its next phrase, all from one moment.
    sound.musicOn = false;
    ctx.currentTime += 3.37;
    const from = made.starts.length;
    sound.musicOn = true;
    run(40);
    const again = together(from, 40);
    expect(again).toBeGreaterThan(first + 70);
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
    const sound = new Sound(() => ctx);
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
    // Its war over: eased down, a day hardly, a year all the way to half the world's (now at peace: 0).
    sound.onStats(stats(nations, [], 126, 1, 1));
    expect(sound.tension).toBeGreaterThan(0.95);
    sound.onStats(stats(nations, [], 126 + 365 * 24, 1, 1));
    expect(sound.tension).toBeLessThan(0.01);
  });
});

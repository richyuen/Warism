/**
 * The diorama's sound (ADR-1289): what is made of what is asked for, where it is heard from, how loud the game's
 * settings say, and that nothing sounds before a press, when switched off, or at a volume of 0.
 */
import { describe, expect, it } from 'vitest';
import { bedOf, DioramaSound, FAR_GAIN, GAP, gameVolume, hearAt, HERE, KEY_ON, NEAR, Pace, PAN_MOST, SOUND_KINDS, soundOn, VOICES_A_SECOND, type SoundContext } from '../../src/app/diorama/sound';
import { WEATHERS } from '../../src/app/diorama/rules';

interface Counts {
  oscillators: number;
  sources: number;
  started: number;
  stopped: number;
  resumed: number;
}

/** A context that counts what is made of it; every node takes any call. */
function fake(state: AudioContextState = 'running'): { ctx: SoundContext; n: Counts; set(s: AudioContextState): void } {
  const n: Counts = { oscillators: 0, sources: 0, started: 0, stopped: 0, resumed: 0 };
  const param = (): unknown => ({ value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined, setTargetAtTime: () => undefined });
  const node = (extra: Record<string, unknown> = {}): unknown => ({
    connect: () => undefined, gain: param(), frequency: param(), Q: param(), pan: param(), threshold: param(), ratio: param(), attack: param(), release: param(),
    start: (_at?: number, offset = 0) => {
      // A browser refuses a start before the buffer's beginning.
      if (offset < 0) throw new RangeError('offset');
      n.started++;
    },
    stop: () => void n.stopped++, ...extra,
  });
  let now: AudioContextState = state;
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    get state() {
      return now;
    },
    resume: () => {
      n.resumed++;
      now = 'running';
      return Promise.resolve();
    },
    createGain: () => node(),
    createOscillator: () => (n.oscillators++, node()),
    createBiquadFilter: () => node(),
    createBufferSource: () => (n.sources++, node()),
    createBuffer: (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    createDynamicsCompressor: () => node(),
    createStereoPanner: () => node(),
  } as unknown as SoundContext;
  return { ctx, n, set: (s) => (now = s) };
}

const store = (kept: Record<string, string>): Pick<Storage, 'getItem'> => ({ getItem: (k) => kept[k] ?? null });

describe("the diorama's sound", () => {
  it('nothing is made before a press, and every kind after it', () => {
    const f = fake();
    const sound = new DioramaSound(() => f.ctx);
    expect(sound.play('gun')).toBe(false);
    expect(sound.state).toBe('none');
    expect(f.n.oscillators + f.n.sources).toBe(0);
    sound.unlock();
    // The bed: the wind's and the rain's noise, begun once.
    expect(f.n.sources).toBe(2);
    expect(f.n.started).toBe(2);
    let t = 10;
    for (const kind of SOUND_KINDS) {
      const before = f.n.oscillators + f.n.sources;
      expect(sound.play(kind, HERE, (t += 2), 7)).toBe(true);
      expect(f.n.oscillators + f.n.sources).toBeGreaterThan(before);
      expect(sound.made[kind]).toBe(1);
    }
    // Every voice that began is told when to stop: none is left sounding.
    expect(f.n.stopped).toBe(f.n.started - 2);
    // A second press makes no second context: no second bed.
    const sources = f.n.sources;
    sound.unlock();
    expect(f.n.sources).toBe(sources);
  });

  it('is silent switched off, at a volume of 0, and while the context sleeps', () => {
    const f = fake();
    const off = new DioramaSound(() => f.ctx, store({ [KEY_ON]: '0' }));
    off.unlock();
    expect(off.isOn).toBe(false);
    expect(off.play('gun')).toBe(false);
    off.setOn(true);
    expect(off.play('gun')).toBe(true);
    // The page put away: nothing, until it is back.
    off.setHidden(true);
    expect(off.play('gun', HERE, 5)).toBe(false);
    off.setHidden(false);
    expect(off.play('gun', HERE, 6)).toBe(true);

    const mute = new DioramaSound(() => fake().ctx, store({ 'warsim.volume': '0' }));
    mute.unlock();
    expect(mute.play('gun')).toBe(false);

    const g = fake('suspended');
    const asleep = new DioramaSound(() => g.ctx);
    asleep.unlock();
    expect(g.n.resumed).toBe(1);
    g.set('suspended');
    expect(asleep.play('gun')).toBe(false);
    asleep.unlock();
    expect(asleep.play('gun')).toBe(true);

    // A page that cannot make a context is a silent one.
    const none = new DioramaSound(() => {
      throw new Error('no audio');
    });
    none.unlock();
    expect(none.play('gun')).toBe(false);
  });

  it('made ahead of the battle it sleeps, and wakes at the battle, also when still on its way to sleep (R396)', async () => {
    for (const settled of [true, false]) {
      const f = fake();
      let sleep = (): void => undefined;
      let made = 0;
      f.ctx.suspend = () => new Promise<void>((done) => (sleep = () => (f.set('suspended'), done())));
      const sound = new DioramaSound(() => (made++, f.ctx));
      sound.prepare();
      if (settled) {
        sleep();
        expect(sound.play('gun')).toBe(false);
      }
      sound.unlock();
      if (!settled) sleep();
      await new Promise((done) => setTimeout(done, 0));
      expect(sound.state).toBe('running');
      expect(sound.play('gun', HERE, 5)).toBe(true);
      expect(made).toBe(1);
    }
  });

  it("is as loud as the game's settings say", () => {
    expect(gameVolume(null)).toBeCloseTo(1, 6);
    expect(gameVolume(store({}))).toBeCloseTo(1, 6);
    expect(gameVolume(store({ 'warsim.volume': '0' }))).toBe(0);
    expect(gameVolume(store({ 'warsim.soundVolume': '0' }))).toBe(0);
    expect(gameVolume(store({ 'warsim.battleSounds': '0' }))).toBe(0);
    expect(gameVolume(store({ 'warsim.volume': '0.25' }))).toBeLessThan(gameVolume(store({})));
    expect(gameVolume(store({ 'warsim.volume': '1' }))).toBeGreaterThan(gameVolume(store({})));
    // What is not a volume is the default.
    expect(gameVolume(store({ 'warsim.volume': 'loud' }))).toBeCloseTo(1, 6);
    expect(soundOn(null)).toBe(true);
    expect(soundOn(store({ [KEY_ON]: '0' }))).toBe(false);
  });

  it('paces what is asked for: a kind no closer than its gap, a second no fuller than its share', () => {
    const pace = new Pace();
    expect(pace.allow('rifle', 1)).toBe(true);
    expect(pace.allow('rifle', 1 + GAP.rifle / 2)).toBe(false);
    expect(pace.allow('gun', 1 + GAP.rifle / 2)).toBe(true);
    expect(pace.allow('rifle', 1 + GAP.rifle * 1.01)).toBe(true);
    // A second filled: no more shots, but what tells something is heard.
    const full = new Pace();
    let made = 0;
    for (let i = 0; i < 200; i++) if (full.allow(i % 2 === 0 ? 'rifle' : 'heavy', 5 + i * 0.004)) made++;
    expect(made).toBeLessThanOrEqual(VOICES_A_SECOND);
    expect(made).toBeGreaterThan(VOICES_A_SECOND / 2);
    expect(full.allow('burst', 5.81)).toBe(false);
    expect(full.allow('out', 5.81)).toBe(true);
    // The next second is its own.
    expect(full.allow('burst', 7)).toBe(true);
    // A clock set back (a battle begun again) does not silence a kind.
    expect(full.allow('burst', 0.5)).toBe(true);
  });

  it('hears a thing from where it is on the screen', () => {
    expect(hearAt(0, 1)).toEqual({ pan: 0, gain: 1 });
    expect(hearAt(-1, NEAR).pan).toBe(-PAN_MOST);
    expect(hearAt(3, NEAR).pan).toBe(PAN_MOST);
    expect(hearAt(0.5, NEAR * 2).gain).toBeCloseTo(0.5, 6);
    expect(hearAt(0, 1e6).gain).toBe(FAR_GAIN);
    expect(hearAt(NaN, NaN)).toEqual({ pan: 0, gain: 1 });
  });

  it('has a bed for every weather: rain in the rain alone, the most wind in the snow', () => {
    for (const w of WEATHERS) {
      const bed = bedOf(w, false);
      expect(bed.wind).toBeGreaterThan(0);
      expect(bed.rain > 0).toBe(w === 'rain');
      expect(bedOf(w, true).wind).toBeLessThan(bed.wind);
      expect(bed.wind).toBeLessThanOrEqual(bedOf('snow', false).wind);
    }
  });
});

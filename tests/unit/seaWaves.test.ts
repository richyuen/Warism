/**
 * The diorama's waves (ROADMAP R450): one height of the water for the shader and for the ships that ride it.
 */
import { describe, expect, it } from 'vitest';
import { GONE_AT, lieOf, RIPPLES, waveAt, WAVES, WAVES_GLSL } from '../../src/app/diorama/seaWaves';

describe('the waves of the diorama\'s sea', () => {
  it('rise and fall about the flat water, within their heights, and run on with time', () => {
    const most = WAVES.reduce((n, w) => n + w.height, 0);
    let [lo, hi, sum, n, moved] = [0, 0, 0, 0, 0];
    for (let x = -36; x <= 36; x += 0.7) {
      for (let z = -23; z <= 23; z += 0.9) {
        const h = waveAt(x, z, 3);
        [lo, hi, sum, n] = [Math.min(lo, h), Math.max(hi, h), sum + h, n + 1];
        if (Math.abs(waveAt(x, z, 4) - h) > 0.02) moved++;
      }
    }
    expect(hi - lo, 'trough to crest').toBeGreaterThan(0.6);
    expect(Math.max(-lo, hi)).toBeLessThan(most);
    expect(Math.abs(sum / n), 'about the flat water').toBeLessThan(0.05);
    expect(hi, 'the crest higher than the trough is deep').toBeGreaterThan(-lo);
    expect(moved / n, 'a second on, most of it has moved').toBeGreaterThan(0.8);
  });

  it('are gone far from the field: the horizon is flat', () => {
    for (const [x, z] of [[GONE_AT, 0], [0, -GONE_AT - 40], [500, 500]] as const) expect(Math.abs(waveAt(x, z, 7))).toBe(0);
  });

  it('a hull lies as the water under it: its middle, its bow and its side', () => {
    let leaned = 0;
    for (let k = 0; k < 40; k++) {
      const [x, z, heading, t] = [k * 1.3 - 26, (k % 7) * 3 - 9, k * 0.4, k * 0.37];
      const lie = lieOf(x, z, heading, 3.3, t);
      const a = 3.3 * 0.36;
      const bow = waveAt(x + Math.cos(heading) * a, z + Math.sin(heading) * a, t);
      const stern = waveAt(x - Math.cos(heading) * a, z - Math.sin(heading) * a, t);
      expect(Math.sign(lie.bow)).toBe(Math.sign(bow - stern));
      expect(Math.abs(lie.y - waveAt(x, z, t))).toBeLessThan(0.35);
      if (Math.abs(lie.bow) > 0.03 || Math.abs(lie.starboard) > 0.03) leaned++;
    }
    expect(leaned, 'ships lean').toBeGreaterThan(20);
  });

  it('the shader is given the same figures', () => {
    expect(WAVES_GLSL).toContain('float waveAt( vec2 at, float t )');
    for (const w of WAVES) expect(WAVES_GLSL).toContain(((2 * Math.PI) / w.length).toFixed(6));
    expect(WAVES_GLSL).toContain(GONE_AT.toFixed(6));
  });

  it('the light carries the same rows to the horizon, and the ripples on them, each gone where a pixel is too wide for it (R452)', () => {
    const light = WAVES_GLSL.slice(WAVES_GLSL.indexOf('vec3 waveLight( vec2 at, float t, float px )'));
    expect(light.length, 'the light of the waves is given').toBeLessThan(WAVES_GLSL.length);
    expect(light, 'out to the horizon: no fall with distance').not.toContain('length( at )');
    for (const w of [...WAVES, ...RIPPLES]) {
      expect(light).toContain(((2 * Math.PI) / w.length).toFixed(6));
      expect(light, 'gone where too short for the pixel').toContain(`smoothstep( ${(w.length * 0.09).toFixed(6)}, ${(w.length * 0.22).toFixed(6)}, px )`);
    }
    expect(Math.max(...RIPPLES.map((r) => r.length)), 'the ripples are shorter than any row a ship rides').toBeLessThan(Math.min(...WAVES.map((w) => w.length)));
  });
});

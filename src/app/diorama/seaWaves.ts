/**
 * The waves of the diorama's sea (ROADMAP R450): the height of the water at a place and a time, once for the shader
 * that draws it and once for the ships that ride it, from one set of figures. Pure. Rows of waves with the crest
 * sharper than the trough, that run before one wind; each row bends a little and comes in heavier and lighter sets.
 * The picture's alone: the battle (`seaBattle.ts`) knows of no waves.
 */
import { SEA_W } from './seaRules';

interface Wave {
  /** Which way it runs, radians from east toward south. */
  toward: number;
  /** Crest to crest, and trough to crest at its heaviest, in the field's units. */
  length: number;
  height: number;
  /** Units a second. */
  pace: number;
}
export const WAVES: readonly Wave[] = [
  { toward: 1.35, length: 12, height: 0.85, pace: 2.2 },
  { toward: 0.75, length: 7, height: 0.24, pace: 1.6 },
  { toward: 2.1, length: 4.1, height: 0.1, pace: 1.2 },
];
/** They are whole over the field and gone this far from its middle: beyond, the drawn sea is flat. */
export const WHOLE_TO = SEA_W / 2 + 10;
export const GONE_AT = 170;

/** e^(sin − 1) runs from e⁻² to 1, its crest narrower than its trough; its mean. */
const LOW = Math.exp(-2);
const MEAN = 0.46576;
const bend = (across: number, t: number): number => 0.4 * Math.sin(across * 0.13 + t * 0.11) + 0.2 * Math.sin(across * 0.37 - t * 0.17);
const sets = (x: number, z: number, t: number): number => 0.72 + 0.28 * Math.sin(x * 0.061 - t * 0.21 + 1.7 * Math.sin(z * 0.047 + t * 0.05));

/** The water's height at a place (x east, z south) at a time. */
export function waveAt(x: number, z: number, t: number): number {
  let h = 0;
  for (const w of WAVES) {
    const [c, s] = [Math.cos(w.toward), Math.sin(w.toward)];
    const k = (2 * Math.PI) / w.length;
    h += (w.height / (1 - LOW)) * (Math.exp(Math.sin(k * (c * x + s * z - w.pace * t) + bend(c * z - s * x, t)) - 1) - MEAN);
  }
  const r = Math.min(1, Math.max(0, (Math.hypot(x, z) - WHOLE_TO) / (GONE_AT - WHOLE_TO)));
  return h * sets(x, z, t) * (1 - r * r * (3 - 2 * r));
}

/** How a hull lies on the water: its middle's height, its bow's lift and its starboard side's, radians. */
export interface Lie {
  y: number;
  bow: number;
  starboard: number;
}
/** A hull `length` long at a place, its bow at `heading`: borne by the water at its ends and sides. */
export function lieOf(x: number, z: number, heading: number, length: number, t: number): Lie {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const a = length * 0.36;
  const b = length * 0.16;
  const bow = waveAt(x + c * a, z + s * a, t);
  const stern = waveAt(x - c * a, z - s * a, t);
  const right = waveAt(x - s * b, z + c * b, t);
  const left = waveAt(x + s * b, z - c * b, t);
  return { y: (bow + stern + right + left) / 4, bow: Math.atan2(bow - stern, 2 * a), starboard: Math.atan2(right - left, 2 * b) };
}

const f = (v: number): string => v.toFixed(6);
/** `float waveAt( vec2 at, float t )` for a shader, from the same figures. */
export const WAVES_GLSL = /* glsl */ `
float waveBend( float across, float t ) {
	return 0.4 * sin( across * 0.13 + t * 0.11 ) + 0.2 * sin( across * 0.37 - t * 0.17 );
}
float waveAt( vec2 at, float t ) {
	float h = 0.0;
${WAVES.map((w) => {
  const [c, s] = [Math.cos(w.toward), Math.sin(w.toward)];
  return `	h += ${f(w.height / (1 - LOW))} * ( exp( sin( ${f((2 * Math.PI) / w.length)} * ( ${f(c)} * at.x + ${f(s)} * at.y - ${f(w.pace)} * t ) + waveBend( ${f(c)} * at.y - ${f(s)} * at.x, t ) ) - 1.0 ) - ${f(MEAN)} );`;
}).join('\n')}
	float sets = 0.72 + 0.28 * sin( at.x * 0.061 - t * 0.21 + 1.7 * sin( at.y * 0.047 + t * 0.05 ) );
	return h * sets * ( 1.0 - smoothstep( ${f(WHOLE_TO)}, ${f(GONE_AT)}, length( at ) ) );
}
`;

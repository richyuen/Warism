/**
 * The weather as it is seen (ADR-1270): the light and the sky of each kind, the haze it lays over the field, the
 * rain and the snow that fall about what is looked at. What it does to the battle is `rules.ts`'s (`WEATHER`).
 * The rain is one draw of streaks and the snow one of flakes, each a pattern in a box that is kept about the
 * place looked at and repeats past its sides.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, LineSegments, NormalBlending, Points, ShaderMaterial, Vector3 } from 'three';
import { isNight, type Weather } from './rules';

export interface Look {
  /** What the sun's strength and the sky's are multiplied by, and the sun's colour. */
  sun: number;
  sky: number;
  sunColour: number;
  /** The sky's dome: overhead, between, at the horizon (the haze's colour too), about the sun. */
  zenith: string;
  mid: string;
  horizon: string;
  glow: string;
  /** The haze: its density, and the most of it times the distance the place looked at is seen from. */
  haze: number;
  hazeAtField: number;
  /** How white the country lies, 0 to 1. */
  snow: number;
  falls: 'rain' | 'snow' | null;
}

const CLEAR: Look = { sun: 1, sky: 1, sunColour: 0xfff0d0, zenith: '#3f86d6', mid: '#86bdea', horizon: '#dbe9f1', glow: '#fff3d6', haze: 0.0105, hazeAtField: 0.55, snow: 0, falls: null };

export const LOOKS: Readonly<Record<Weather, Look>> = {
  clear: CLEAR,
  // A grey light with no sun in it, and the far side of the field gone.
  fog: { sun: 0.42, sky: 1.42, sunColour: 0xf2f1ea, zenith: '#aab4ba', mid: '#bcc5ca', horizon: '#cbd2d6', glow: '#d8dcdc', haze: 0.034, hazeAtField: 1.15, snow: 0, falls: null },
  // Low cloud: a dull sun, a slate sky.
  rain: { sun: 0.5, sky: 1.25, sunColour: 0xdfe6ee, zenith: '#5d6f80', mid: '#8496a4', horizon: '#aebac3', glow: '#b9c2c8', haze: 0.017, hazeAtField: 0.8, snow: 0, falls: 'rain' },
  // A white-hot sun in a bleached sky, dust in the air.
  heat: { sun: 1.16, sky: 1.05, sunColour: 0xffe2a8, zenith: '#5d9fe3', mid: '#a9cdea', horizon: '#f0e4c4', glow: '#fff0c0', haze: 0.0135, hazeAtField: 0.65, snow: 0, falls: null },
  // A white ground under a white sky.
  snow: { sun: 0.78, sky: 1.12, sunColour: 0xf3f4f8, zenith: '#a9b6c4', mid: '#c4ced8', horizon: '#dfe5ea', glow: '#e8ecef', haze: 0.015, hazeAtField: 0.6, snow: 1, falls: 'snow' },
};

const blend = (hex: string, to: string, share: number): string => `#${new Color(hex).lerp(new Color(to), share).getHexString()}`;

/**
 * A weather's look at an hour of the day (ADR-1271; a battle is minutes long, so it is the hour it begins at):
 * by night a blue moon's light under a dark sky, about dawn and dusk a low red sun.
 */
export function lookAt(weather: Weather, hourOfDay: number): Look {
  const look = LOOKS[weather];
  if (isNight(hourOfDay)) {
    const dark = '#0a1024';
    return {
      ...look, sun: look.sun * 0.3, sky: look.sky * 0.5, sunColour: 0x9fb6ff,
      zenith: blend(look.zenith, dark, 0.9), mid: blend(look.mid, dark, 0.84), horizon: blend(look.horizon, '#1b2744', 0.84), glow: blend(look.glow, '#44558a', 0.8),
    };
  }
  if (hourOfDay < 7 || hourOfDay >= 19) {
    return {
      ...look, sun: look.sun * 0.78, sky: look.sky * 0.86, sunColour: new Color(look.sunColour).lerp(new Color(0xff9a55), 0.6).getHex(),
      zenith: blend(look.zenith, '#34508f', 0.4), mid: blend(look.mid, '#c79aa8', 0.4), horizon: blend(look.horizon, '#f2b48a', 0.5), glow: blend(look.glow, '#ffd08a', 0.6),
    };
  }
  return look;
}

/** The most that fall at once, and the share of them at the least detail. */
const DROPS = 2600;
const FLAKES = 2400;
const LEAST = 0.45;
/** The box they fall in: as many times the distance the place is seen from across, and high; between these. */
const ACROSS = 1.7;
const ACROSS_MIN = 22;
const ACROSS_MAX = 80;
const HIGH = 0.75;
const STEP = 1.25;

const WRAP = /* glsl */ `
uniform vec3 uCentre;
uniform vec3 uBox;
uniform float uTime;
uniform vec3 uFall;
// A place of the pattern, fallen for the time, in the box about what is looked at.
vec3 fallen( vec3 at ) {
	vec3 p = at * uBox + uFall * uTime;
	p.xz = mod( p.xz - uCentre.xz, uBox.xz ) - 0.5 * uBox.xz + uCentre.xz;
	p.y = mod( p.y, uBox.y ) + uCentre.y - 0.12 * uBox.y;
	return p;
}
`;

function pattern(count: number, ends: boolean): BufferGeometry {
  const per = ends ? 2 : 1;
  const position = new Float32Array(count * per * 3);
  const end = new Float32Array(count * per);
  // A fixed pattern: the same picture for the same page.
  let seed = 0x2f6e2b1;
  const draw = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = 0; i < count; i++) {
    const x = draw();
    const y = draw();
    const z = draw();
    for (let k = 0; k < per; k++) {
      position.set([x, y, z], (i * per + k) * 3);
      end[i * per + k] = k;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('aEnd', new BufferAttribute(end, 1));
  return g;
}

export class WeatherView {
  readonly group = new Group();
  private readonly rain: LineSegments;
  private readonly snow: Points;
  private readonly uniforms = {
    uCentre: { value: new Vector3() },
    uBox: { value: new Vector3(30, 20, 30) },
    uTime: { value: 0 },
    uFall: { value: new Vector3() },
    uPixels: { value: 1 },
  };
  private falls: Look['falls'] = null;
  private share = 1;

  constructor() {
    const rain = new ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      vertexShader: /* glsl */ `
${WRAP}
attribute float aEnd;
varying float vEnd;
void main() {
	vec3 p = fallen( position ) + aEnd * normalize( uFall ) * ( 0.012 * uBox.y + 0.35 );
	vEnd = aEnd;
	gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}
`,
      fragmentShader: /* glsl */ `
varying float vEnd;
void main() {
	gl_FragColor = vec4( 0.86, 0.9, 0.95, 0.34 * ( 0.35 + 0.65 * vEnd ) );
}
`,
    });
    this.rain = new LineSegments(pattern(DROPS, true), rain);
    const snow = new ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
${WRAP}
uniform float uPixels;
void main() {
	vec3 p = fallen( position );
	// It drifts as it falls, each flake by its own beat.
	p.xz += 0.35 * vec2( sin( uTime * 0.9 + position.x * 61.0 ), cos( uTime * 0.7 + position.z * 47.0 ) );
	vec4 mv = viewMatrix * vec4( p, 1.0 );
	gl_Position = projectionMatrix * mv;
	gl_PointSize = clamp( uPixels * ( 0.6 + 0.8 * position.y ) / max( 0.5, - mv.z ), 1.5, 14.0 );
}
`,
      fragmentShader: /* glsl */ `
void main() {
	float d = length( gl_PointCoord - 0.5 );
	gl_FragColor = vec4( vec3( 1.0 ), 0.7 * ( 1.0 - smoothstep( 0.2, 0.5, d ) ) );
}
`,
    });
    this.snow = new Points(pattern(FLAKES, false), snow);
    for (const o of [this.rain, this.snow]) {
      o.frustumCulled = false;
      o.renderOrder = 15;
      o.visible = false;
      this.group.add(o);
    }
  }

  /** What falls, and how much of it is drawn (a share, 0 to 1, of the most). */
  set(falls: Look['falls'], share = this.share): void {
    this.falls = falls;
    this.share = share;
    const part = LEAST + (1 - LEAST) * Math.min(1, Math.max(0, share));
    this.rain.visible = falls === 'rain';
    this.snow.visible = falls === 'snow';
    this.rain.geometry.setDrawRange(0, Math.floor(DROPS * part) * 2);
    this.snow.geometry.setDrawRange(0, Math.floor(FLAKES * part));
    // Rain comes down fast and aslant, snow slowly.
    this.uniforms.uFall.value.set(falls === 'rain' ? 3.2 : 0.5, falls === 'rain' ? -19 : -1.5, falls === 'rain' ? 1.4 : 0.3);
  }

  /** About the place looked at, seen from `distance`; `pixels`: those a length of 1 takes at a distance of 1. */
  update(seconds: number, target: readonly [number, number, number], distance: number, pixels: number): void {
    if (!this.falls) return;
    const want = Math.min(ACROSS_MAX, Math.max(ACROSS_MIN, distance * ACROSS));
    const across = STEP ** Math.round(Math.log(want) / Math.log(STEP));
    this.uniforms.uBox.value.set(across, Math.max(12, across * HIGH), across);
    this.uniforms.uCentre.value.set(target[0], target[1], target[2]);
    this.uniforms.uTime.value = seconds;
    this.uniforms.uPixels.value = pixels * 0.11;
  }

  /** How many are drawn now. */
  get count(): number {
    return this.falls === 'rain' ? this.rain.geometry.drawRange.count / 2 : this.falls === 'snow' ? this.snow.geometry.drawRange.count : 0;
  }
}

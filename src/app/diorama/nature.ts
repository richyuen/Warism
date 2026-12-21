/**
 * The diorama's country as it is lit (ADR-1266): the materials of the ground, the grass, the trees, the water
 * and the sky. Each but the sky is one of three's own (lit by the scene's sun and sky, under its fog and its
 * shadows) with what a country needs put into its shader:
 *   - the ground's colour from what the map paints on it (bare earth, crop, woodland floor, wet), its height
 *     (shingle by the water, the bed under it, snow far up) and its steepness (rock), broken by a noise;
 *   - grass that takes the colour of the ground under it, leans with the wind in gusts that cross the field,
 *     and lies flat where a ball stands: it is set about where the camera looks and nowhere else (its tufts
 *     are a pattern that repeats, each put on the ground by the land's pictures), so that it costs the same
 *     on a field of any size;
 *   - trees that sway, and that open in a round window between the eye and a ball behind them;
 *   - water coloured by its depth, with foam at its edge and over a ford;
 *   - the shadows of clouds, drifting over all of it.
 */
import {
  BackSide, Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, RepeatWrapping, RGBAFormat, ShaderMaterial, UnsignedByteType,
  Vector2, Vector3, Vector4, type IUniform, type Material, type Texture,
} from 'three';
import { PRINTED_DEEP, PRINTED_SEA } from '../../shared/printedSea';

/** The map's open sea as a CSS colour (sRGB): `PRINTED_SEA` at its basins' shade. */
export function printedOpen(): string {
  const ch = (k: number): number => Math.round(((PRINTED_SEA >> k) & 255) * PRINTED_DEEP);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}
import { stream } from './land';

/** Balls the trees open before at once: the nearest the eye, however many a battle has. */
export const WINDOWS = 12;
/** Grass grows this far past the field's edge, thinner the farther. */
export const GRASS_PAST = 3.7;

interface Shader {
  uniforms: Record<string, IUniform>;
  vertexShader: string;
  fragmentShader: string;
}

/** A noise that repeats: three layers (broad, lumpy, fine) in its three channels. */
function noiseTexture(): DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4).fill(255);
  const next = stream(0x5eed);
  const layers: readonly (readonly (readonly [number, number])[])[] = [
    [[4, 1], [8, 0.5], [16, 0.25], [32, 0.125]],
    [[8, 1], [16, 0.5], [32, 0.25], [64, 0.125]],
    [[32, 1], [64, 0.5], [128, 0.25]],
  ];
  layers.forEach((octaves, channel) => {
    const sum = new Float32Array(size * size);
    for (const [period, amp] of octaves) {
      const lattice = Float32Array.from({ length: period * period }, next);
      const at = (i: number, j: number): number => lattice[(j % period) * period + (i % period)]!;
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * period;
        const iy = Math.floor(fy);
        const ty = (fy - iy) * (fy - iy) * (3 - 2 * (fy - iy));
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * period;
          const ix = Math.floor(fx);
          const tx = (fx - ix) * (fx - ix) * (3 - 2 * (fx - ix));
          const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
          sum[y * size + x] = sum[y * size + x]! + amp * v;
        }
      }
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of sum) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = Math.round(((sum[i]! - lo) / (hi - lo)) * 255);
  });
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const far = (): Vector4[] => Array.from({ length: WINDOWS }, () => new Vector4(1e6, 1e6, 1, 1e-3));

/** What every material of the country reads: one of each, shared. */
export const ENV = {
  time: { value: 0 },
  /**
   * How much the water is the map's printed sea (R456, ADR-1383): 1 where the camera took over from the map and under
   * the clouds of the hand-over, 0 at the battle, between on the way down: the zoom from the map changes no colour.
   */
  print: { value: 0 },
  printed: { value: ((c: Color): Vector3 => new Vector3(c.r, c.g, c.b))(new Color(printedOpen())) },
  noise: { value: noiseTexture() as Texture },
  /** The way the wind blows, on the ground. */
  wind: { value: new Vector2(0.86, 0.5) },
  /** Where the balls are in the view: x and y from -1 to 1, how far from the eye, and the radius of the window kept open on each (in half-heights of the view). */
  seen: { value: far() },
  /** The view: its size in pixels and its width to its height. */
  view: { value: new Vector2(1, 1) },
  aspect: { value: 1 },
  /** The fine ground's corner and size on the plane (half a cell out, as a texture lies), and its heights. */
  landMin: { value: new Vector2(-1, -1) },
  landSize: { value: new Vector2(2, 2) },
  heights: { value: null as Texture | null },
  /** Over the same ground: what is painted on it (bare earth, crop, woodland floor, wet), and how flat the grass is trodden. */
  paint: { value: null as Texture | null },
  tread: { value: null as Texture | null },
  /** Half the field, across and deep; and the place the grass is set about. */
  field: { value: new Vector2(1, 1) },
  grassAt: { value: new Vector2(0, 0) },
  /** To the sun. */
  sun: { value: new Vector3(0, 1, 0) },
  /** How white the country lies under snow, 0 to 1 (`weather.ts`). */
  snow: { value: 0 },
};

const COMMON = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform vec2 uWind;
uniform float uSnowfall;
varying vec3 vWorld;
// The shadow of clouds on the land: two layers of the noise, drifting with the wind. 1 in the sun.
float cloudShade( vec2 xz ) {
	float a = texture2D( uNoise, xz * 0.0115 - uTime * uWind * 0.0075 ).r;
	float b = texture2D( uNoise, xz * 0.031 - uTime * uWind * 0.011 + 0.4 ).g;
	return 1.0 - 0.34 * smoothstep( 0.5, 0.7, a * 0.72 + b * 0.28 );
}
`;

/** Snow lies on what the country is made of: whiter in drifts, a little of its own colour left through it. */
const SNOW = /* glsl */ `
	if ( uSnowfall > 0.0 ) {
		float drift = texture2D( uNoise, vWorld.xz * 0.09 ).b;
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.95, 0.99 ), uSnowfall * ( 0.48 + 0.32 * drift ) );
	}
`;

const SEEN_PARS = /* glsl */ `
uniform vec4 uSeen[ ${WINDOWS} ];
uniform vec2 uView;
uniform float uAspect;
const float SCREEN[ 16 ] = float[ 16 ]( 0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0 );
`;

/**
 * What stands between the eye and a ball opens: a round window on the ball, clean but for a rim of dots (a
 * screen of dots over a whole crown reads as noise, and from afar as a halo); what stands right before the
 * eye thins out as a screen of dots.
 */
const SEEN = /* glsl */ `
{
	vec2 at = gl_FragCoord.xy / uView * 2.0 - 1.0;
	float open = 1.0 - smoothstep( 2.2, 4.0, vViewPosition.z );
	for ( int i = 0; i < ${WINDOWS}; i ++ ) {
		vec4 b = uSeen[ i ];
		float d = length( ( at - b.xy ) * vec2( uAspect, 1.0 ) );
		open = max( open, ( 1.0 - smoothstep( b.w * 0.8, b.w, d ) ) * step( vViewPosition.z, b.z - 0.3 ) );
	}
	if ( open > 0.0 ) {
		ivec2 cell = ivec2( mod( gl_FragCoord.xy, 4.0 ) );
		if ( ( SCREEN[ cell.y * 4 + cell.x ] + 0.5 ) / 16.0 < open * 1.04 ) discard;
	}
}
`;

interface Patch {
  /** A name of its own: three keeps one program a name. */
  key: string;
  /** Declarations for both shaders, for the vertex shader, and what moves `wpos` (the vertex in the world) before it is projected. */
  pars?: string;
  vertexPars?: string;
  move?: string;
  /** Declarations for the fragment shader, and what takes the place of the vertex colour's part in it. */
  fragmentPars?: string;
  colour?: string;
  /** Opens before a ball behind it. */
  seen?: boolean;
  /** No snow lies on it (water). */
  dry?: boolean;
  /** Lit the same from both sides: a blade's back is no darker than its front. */
  bothLit?: boolean;
  uniforms?: Record<string, IUniform>;
}

/** One of three's shader chunks, replaced: a chunk three no longer has is an error, not a shader left as it was. */
function swap(source: string, chunk: string, put: string, key: string): string {
  const include = `#include <${chunk}>`;
  if (!source.includes(include)) throw new Error(`diorama: three's shader for ${key} has no ${include}`);
  return source.replace(include, put);
}

/** Puts a patch into one of three's lit materials: the vertex in the world, the clouds' shadows, and the patch's own. */
export function patch<M extends Material>(material: M, p: Patch): M {
  material.onBeforeCompile = (shader: Shader): void => {
    Object.assign(shader.uniforms, { uNoise: ENV.noise, uTime: ENV.time, uWind: ENV.wind, uSeen: ENV.seen, uView: ENV.view, uAspect: ENV.aspect, uSnowfall: ENV.snow }, p.uniforms ?? {});
    let vertex = swap(shader.vertexShader, 'common', `#include <common>\n${COMMON}\n${p.pars ?? ''}\n${p.vertexPars ?? ''}`, p.key);
    vertex = swap(
      vertex,
      'project_vertex',
      /* glsl */ `
	vec4 wpos = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		wpos = instanceMatrix * wpos;
	#endif
	wpos = modelMatrix * wpos;
	${p.move ?? ''}
	vWorld = wpos.xyz;
	vec4 mvPosition = viewMatrix * wpos;
	gl_Position = projectionMatrix * mvPosition;
`,
      p.key,
    );
    shader.vertexShader = swap(vertex, 'worldpos_vertex', 'vec4 worldPosition = wpos;', p.key);
    let fragment = swap(shader.fragmentShader, 'common', `#include <common>\n${COMMON}\n${p.pars ?? ''}\n${p.seen ? SEEN_PARS : ''}\n${p.fragmentPars ?? ''}`, p.key);
    fragment = swap(fragment, 'lights_fragment_end', '#include <lights_fragment_end>\n\treflectedLight.directDiffuse *= cloudShade( vWorld.xz );', p.key);
    fragment = swap(fragment, 'color_fragment', `${p.colour ?? '#include <color_fragment>'}${p.dry ? '' : SNOW}`, p.key);
    if (p.seen) fragment = swap(fragment, 'clipping_planes_fragment', `#include <clipping_planes_fragment>\n${SEEN}`, p.key);
    if (p.bothLit) fragment = swap(fragment, 'normal_fragment_begin', 'float faceDirection = 1.0;\n\tvec3 normal = normalize( vNormal );\n\tvec3 nonPerturbedNormal = normal;', p.key);
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = (): string => `diorama:${p.key}`;
  return material;
}

const linear = (hex: string): Vector3 => {
  const c = new Color(hex);
  return new Vector3(c.r, c.g, c.b);
};

/** The ground's colours, as the page shows them. */
const LAND_COLOURS = {
  uGrass: '#5f8f2e',
  uGrassLight: '#86b23c',
  uGrassDry: '#b3ab55',
  uEarth: '#b29469',
  uEarthDark: '#866a49',
  uCrop: '#dcbc58',
  uCropDark: '#b89446',
  uWood: '#46682b',
  uLitter: '#6b5a35',
  uWet: '#4c6a3a',
  uMud: '#5e543a',
  uRock: '#959089',
  uRockDark: '#716d68',
  uSand: '#cfc198',
  uBed: '#6c7c62',
  uSnow: '#f4f7fb',
} as const;

/** A country's climate (ADR-1274): what its ground's colours are, and whether snow lies on it in any weather. */
export type { Climate } from './terrain';
import type { Climate } from './terrain';
/** The colours a climate changes: sand and scrub for the dry, a dull heath for the cold. */
const CLIMATE_COLOURS: Readonly<Record<Climate, Partial<Record<keyof typeof LAND_COLOURS, string>>>> = {
  temperate: {},
  dry: { uGrass: '#d6be84', uGrassLight: '#e4d19a', uGrassDry: '#c4a66c', uEarth: '#c9a779', uEarthDark: '#a88658', uWood: '#9c9456', uLitter: '#a08a58', uCrop: '#c9b060', uCropDark: '#a8904e' },
  cold: { uGrass: '#7f8f62', uGrassLight: '#9aa474', uGrassDry: '#b0a67e', uWood: '#4f6040', uWet: '#566860' },
};
/** How white a cold country lies whatever the weather. */
const COLD_SNOW = 0.72;
/** The ground's colours as every material of the land reads them: one of each, shared, set by the climate. */
const LAND: Record<string, IUniform> = Object.fromEntries(Object.entries(LAND_COLOURS).map(([k, hex]) => [k, { value: linear(hex) }]));
const landUniforms = (): Record<string, IUniform> => ({ ...LAND });
let lying = 0;

/** The climate of the country that is shown: its ground's colours, and the snow that lies on it. */
export function setClimate(climate: Climate): void {
  for (const [k, hex] of Object.entries(LAND_COLOURS)) (LAND[k]!.value as Vector3).copy(linear(CLIMATE_COLOURS[climate][k as keyof typeof LAND_COLOURS] ?? hex));
  lying = climate === 'cold' ? COLD_SNOW : 0;
}

/** How white the country lies: the weather's snow, and no less than its climate's. */
export const snowLying = (weather: number): number => Math.max(weather, lying);

/**
 * The ground's colour at a place: `paint` is what the map paints there (bare earth, crop, woodland floor, wet),
 * `steep` 0 on the level and 1 on a wall. The land's shader asks it of each fragment, a tuft of grass of its root.
 */
const LAND_GLSL = /* glsl */ `
${Object.keys(LAND_COLOURS).map((k) => `uniform vec3 ${k};`).join('\n')}
vec3 landColour( vec4 paint, vec3 at, float steep ) {
	vec2 xz = at.xz;
	float broad = texture2D( uNoise, xz * 0.043 ).r;
	float lumps = texture2D( uNoise, xz * 0.19 + 0.37 ).g;
	float grain = texture2D( uNoise, xz * 0.83 ).b;
	// Meadow: two greens in broad patches, bleached where the noise lumps.
	vec3 col = mix( uGrass, uGrassLight, smoothstep( 0.3, 0.7, broad ) );
	col = mix( col, uGrassDry, smoothstep( 0.6, 0.9, lumps ) * 0.4 );
	col = mix( col, mix( uWood, uLitter, smoothstep( 0.55, 0.8, lumps ) * 0.6 ), paint.b * 0.85 );
	col = mix( col, mix( uWet, uMud, smoothstep( 0.45, 0.7, lumps ) ), paint.a );
	float crop = smoothstep( 0.35, 0.6, paint.g + ( grain - 0.5 ) * 0.25 );
	float furrow = 0.5 + 0.5 * sin( dot( xz, vec2( 0.34, 0.94 ) ) * 30.0 );
	col = mix( col, mix( uCropDark, uCrop, smoothstep( 0.15, 0.85, furrow ) ), crop );
	float earth = smoothstep( 0.36, 0.62, paint.r + ( lumps - 0.5 ) * 0.36 );
	col = mix( col, mix( uEarthDark, uEarth, grain ), earth );
	// Shingle by the water and the bed under it; rock where it is steep; snow far up.
	float shore = 1.0 - smoothstep( 0.0, 0.1, at.y + ( lumps - 0.5 ) * 0.06 );
	col = mix( col, uSand, shore * 0.9 );
	col = mix( col, uBed, 1.0 - smoothstep( -0.3, -0.02, at.y ) );
	float rock = smoothstep( 0.16, 0.32, steep + ( lumps - 0.5 ) * 0.1 );
	col = mix( col, mix( uRockDark, uRock, grain ), rock );
	float snow = smoothstep( 8.0, 11.0, at.y + broad * 3.0 ) * ( 1.0 - smoothstep( 0.3, 0.55, steep ) );
	col = mix( col, uSnow, snow );
	return col * ( 0.9 + 0.2 * grain );
}
`;

/** The ground: its mesh has `paint`, four weights a vertex (the GLB's vertex colour). */
export function landMaterial(): MeshLambertMaterial {
  const m = patch(new MeshLambertMaterial(), {
    key: 'land',
    pars: `${LAND_GLSL}\nvarying vec4 vPaint;\nvarying float vSteep;`,
    vertexPars: 'attribute vec4 paint;',
    move: 'vPaint = paint;\n\tvSteep = 1.0 - normalize( mat3( modelMatrix ) * objectNormal ).y;',
    colour: 'diffuseColor.rgb = landColour( vPaint, vWorld, vSteep );',
    uniforms: landUniforms(),
  });
  m.name = 'Land';
  return m;
}

const BLADE_PARS = /* glsl */ `
varying float vBlade;
varying float vGust;
varying vec3 vGround;
varying vec3 vTint;
`;

/**
 * What a tuft or a flower of the pattern reads: the land's pictures, the ring it is of (how far its pattern
 * repeats, how much wider and taller its pieces are than they were made, and how far from its middle it begins:
 * a finer ring fills it within), and four draws of its own.
 */
const RING_VERTEX_PARS = /* glsl */ `
attribute vec4 aRand;
uniform sampler2D uHeights;
uniform sampler2D uPaint;
uniform sampler2D uTread;
uniform vec2 uLandMin;
uniform vec2 uLandSize;
uniform vec2 uField;
uniform vec2 uGrassAt;
uniform vec4 uRing;
uniform float uTuft;
`;

/**
 * Where a piece of the pattern stands: its place in the pattern, taken to the copy of the pattern nearest
 * where the camera looks; the ground there, what is painted on it, how trodden it is; `rim`, 0 at the middle of
 * the ring and 1 at its edge, where a piece is drawn no more (so that it is not seen to jump as the ring moves).
 */
const RING_AT = /* glsl */ `
	vec3 base = ( instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
	vec2 at = base.xz + floor( ( uGrassAt - base.xz ) / uRing.x + 0.5 ) * uRing.x;
	vec2 uv = ( at - uLandMin ) / uLandSize;
	float inside = step( 0.0, uv.x ) * step( uv.x, 1.0 ) * step( 0.0, uv.y ) * step( uv.y, 1.0 );
	float ground = texture2D( uHeights, uv ).r;
	vec4 paint = texture2D( uPaint, uv );
	float flatten = texture2D( uTread, uv ).r;
	float off = length( at - uGrassAt );
	float rim = off / ( 0.5 * uRing.x );
	// To the ring's edge, and from where the finer ring within it gives out.
	float shown = inside * step( 0.04, ground ) * ( 1.0 - smoothstep( 0.72, 0.97, rim ) ) * smoothstep( uRing.w * 0.62, uRing.w * 0.95, off );
	vec3 root = vec3( at.x, ground - 0.01, at.y );
	float up = clamp( position.y / uTuft, 0.0, 1.0 );
	float gust = smoothstep( 0.35, 0.8, texture2D( uNoise, root.xz * 0.03 - uTime * uWind * 0.055 ).r );
	float beat = sin( uTime * 2.1 + root.x * 1.3 + root.z * 1.7 );
	vec2 lean = uWind * ( 0.015 + 0.13 * gust ) + vec2( uWind.y, - uWind.x ) * beat * 0.012;
`;

/**
 * A tuft: thin on bare earth and under trees, thinner the farther past the field; corn stands tall and close,
 * sedge taller than grass, the woodland floor short; its blades lean with the wind, more in a gust, and lie
 * flat where a ball stands.
 */
const BLADE_MOVE = /* glsl */ `
	${RING_AT}
	vec2 over = max( abs( at ) - uField, 0.0 ) / ${GRASS_PAST.toFixed(2)};
	float past = max( over.x, over.y );
	float share = ( 1.0 - min( 1.0, paint.r * 1.6 ) ) * ( 1.0 - 0.5 * paint.b ) * ( 1.0 - 0.7 * past * past );
	shown *= step( aRand.y, share );
	float high = ( 0.8 + 0.6 * aRand.x ) * ( 1.0 + 1.25 * paint.g + 0.6 * paint.a - 0.2 * paint.b ) * uRing.z;
	float wide = ( 0.9 + 0.35 * aRand.x ) * ( 1.0 - 0.15 * paint.g ) * uRing.y;
	vec3 blade = ( wpos.xyz - base ) * vec3( wide, high * ( 1.0 - 0.84 * flatten ), wide );
	blade.xz += lean * ( 1.0 - flatten ) * up * up * uRing.z;
	wpos.xyz = root + blade * shown;
	vBlade = up;
	vGust = gust * ( 1.0 - flatten );
	vGround = landColour( paint, root, 0.0 );
	// Each tuft a little its own: lighter or darker, yellower or bluer.
	float light = 0.9 + 0.2 * aRand.z;
	vTint = light * vec3( 1.0 + 0.08 * ( aRand.w - 0.5 ), 1.0, 1.0 - 0.1 * ( aRand.w - 0.5 ) );
`;

/** A blade is the ground's colour under its tuft: darker at the root, lighter to the tip, and lighter still as a gust bends it to the sky. */
const BLADE_COLOUR = /* glsl */ `
	diffuseColor.rgb = ( vGround * mix( 0.56, 1.1, vBlade ) + vec3( 0.03, 0.045, 0.0 ) * vBlade * vBlade ) * ( 1.0 + 0.16 * vGust * vBlade ) * vTint;
`;

/** A ring of the pattern: how far it repeats, how much wider and taller its pieces are drawn, how far from its middle it begins. */
export type Ring = readonly [span: number, wide: number, high: number, from: number];

/** What the pattern's materials read of the land, and of their ring. */
const ringUniforms = (height: number, ring: Ring): Record<string, IUniform> => ({
  uHeights: ENV.heights,
  uPaint: ENV.paint,
  uTread: ENV.tread,
  uLandMin: ENV.landMin,
  uLandSize: ENV.landSize,
  uField: ENV.field,
  uGrassAt: ENV.grassAt,
  uRing: { value: new Vector4(...ring) },
  uTuft: { value: height },
});

/**
 * Grass: `height` is the tuft's as it was made; `ring`, how far its pattern repeats and how much wider and
 * taller its tufts are drawn. Its mesh has `aRand`, four draws a tuft: how tall, where in the thinning it
 * falls, how light, how warm.
 */
export function grassMaterial(height: number, ring: Ring): MeshLambertMaterial {
  const m = patch(new MeshLambertMaterial({ side: DoubleSide }), {
    key: 'grass',
    pars: `${LAND_GLSL}\n${BLADE_PARS}`,
    vertexPars: RING_VERTEX_PARS,
    move: BLADE_MOVE,
    colour: BLADE_COLOUR,
    bothLit: true,
    uniforms: { ...landUniforms(), ...ringUniforms(height, ring) },
  });
  m.name = 'Blade';
  return m;
}

/** The colours of the meadow's flowers. */
const PETALS = ['#fbf8ee', '#fbf8ee', '#f7df6e', '#f7df6e', '#e6553f', '#b79be8'] as const;

/**
 * A flower: they stand in drifts over the open meadow (where a broad noise is high; none on bare earth, in the
 * corn, under trees or in the wet), a drift of one colour; it nods with the grass about it.
 */
const NOD = /* glsl */ `
	${RING_AT}
	float drift = texture2D( uNoise, at * 0.037 + 0.13 ).g;
	shown *= step( 0.6, drift ) * step( paint.r, 0.15 ) * step( paint.g, 0.1 ) * step( paint.b, 0.4 ) * step( paint.a, 0.4 ) * step( aRand.y, 0.55 );
	float size = ( 0.9 + 0.5 * aRand.x ) * uRing.y;
	vec3 bloom = ( wpos.xyz - base ) * vec3( size, size * 1.25 * ( 1.0 - 0.84 * flatten ), size );
	bloom.xz += lean * ( 1.0 - flatten ) * up * up;
	wpos.xyz = root + bloom * shown;
	vec2 patchOf = floor( at / 4.5 );
	vPetal = uPetals[ int( fract( sin( dot( patchOf, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * ${PETALS.length}.0 ) ];
`;

/** A flower's stalk (`petal` false: of the colour given) or its head (of its drift's colour). */
export function flowerMaterial(height: number, color: Color, name: string, ring: Ring, petal: boolean): MeshLambertMaterial {
  const m = patch(new MeshLambertMaterial({ color: petal ? new Color(1, 1, 1) : color }), {
    key: petal ? 'petal' : 'stalk',
    pars: 'varying vec3 vPetal;',
    vertexPars: `${RING_VERTEX_PARS}\nuniform vec3 uPetals[ ${PETALS.length} ];`,
    move: NOD,
    colour: petal ? '#include <color_fragment>\n\tdiffuseColor.rgb *= vPetal;' : '#include <color_fragment>',
    uniforms: { ...ringUniforms(height, ring), uPetals: { value: PETALS.map((c) => linear(c)) } },
  });
  m.name = name;
  return m;
}

const TREE_MOVE = /* glsl */ `
	vec3 root = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
	float up = clamp( position.y / 3.0, 0.0, 1.0 );
	float gust = texture2D( uNoise, root.xz * 0.03 - uTime * uWind * 0.055 ).r;
	float beat = sin( uTime * 1.3 + root.x * 0.7 + root.z * 0.9 );
	wpos.xz += uWind * ( 0.02 + 0.09 * gust ) * ( 0.6 + 0.4 * beat ) * up * up;
	wpos.xz += 0.012 * up * vec2( sin( uTime * 3.7 + position.x * 9.0 + root.x ), cos( uTime * 3.1 + position.z * 8.0 + root.z ) );
`;

/** A tree's wood or leaves: it sways, and opens before a ball behind it. Leaves have a shade a vertex. */
/**
 * What is painted on a thing by the shader (ADR-1271): no picture is loaded, and no triangle more is drawn. Each
 * is given up where its marks would be finer than the screen's dots (`fwidth`), so that nothing far off glitters.
 */
const PAINT_PARS = /* glsl */ `
float paintHash( vec2 p ) {
	return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
}
`;

/** `along`: how far along a wall or a roof's slope, on the level, a fragment is: the way its courses run. */
const ALONG = /* glsl */ `
	vec3 paintN = inverseTransformDirection( normalize( vNormal ), viewMatrix );
	float along = dot( vWorld.xz, abs( paintN.x ) + abs( paintN.z ) > 0.05 ? normalize( vec2( - paintN.z, paintN.x ) ) : vec2( 1.0, 0.0 ) );
`;

/** A crown: clumps of leaves in the light, hollows between them, a few gone yellow. */
const LEAF_COLOUR = /* glsl */ `
#include <color_fragment>
{
	vec2 at = vWorld.xz + vWorld.y * vec2( 0.37, 0.61 );
	float n = texture2D( uNoise, at * 0.62 ).g * 0.62 + texture2D( uNoise, at * 0.47 + 0.31 ).b * 0.38;
	float keep = 1.0 - smoothstep( 0.02, 0.07, fwidth( n ) );
	float clump = smoothstep( 0.53, 0.57, n );
	float hollow = 1.0 - smoothstep( 0.4, 0.44, n );
	vec3 col = diffuseColor.rgb * ( 1.0 + 0.2 * clump - 0.2 * hollow );
	col = mix( col, col * vec3( 1.16, 1.1, 0.74 ), 0.6 * smoothstep( 0.63, 0.68, n ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, col, keep );
}
`;

/** Bark: furrows that run up the bole. */
const BARK_COLOUR = /* glsl */ `
#include <color_fragment>
{
	float n = texture2D( uNoise, vec2( ( vWorld.x + vWorld.z ) * 1.7, vWorld.y * 0.16 ) ).b;
	float keep = 1.0 - smoothstep( 0.03, 0.1, fwidth( n ) );
	diffuseColor.rgb *= 1.0 + keep * ( 0.14 * smoothstep( 0.52, 0.58, n ) - 0.24 * ( 1.0 - smoothstep( 0.38, 0.44, n ) ) );
}
`;

/** `?paint=0`: nothing is painted (for measuring what it costs: nothing that the frame's time shows, ADR-1271). */
const PAINT = typeof location === 'undefined' || new URLSearchParams(location.search).get('paint') !== '0';

export function treeMaterial(color: Color, leaves: boolean, name: string): MeshLambertMaterial {
  const m = patch(new MeshLambertMaterial({ color, vertexColors: leaves }), PAINT ? { key: leaves ? 'leaves' : 'trunk', move: TREE_MOVE, seen: true, colour: leaves ? LEAF_COLOUR : BARK_COLOUR } : { key: leaves ? 'leaves0' : 'trunk0', move: TREE_MOVE, seen: true });
  m.name = name;
  return m;
}

/** Courses laid in rows, each of pieces set over the joints of the row below: `ROWS` and `PIECES` a unit, `DARK` how dark a joint is, `VARY` how much one piece differs from the next. */
const coursed = (rows: number, pieces: number, lip: number, dark: number, vary: number): string => /* glsl */ `
#include <color_fragment>
{
	${ALONG}
	float v = vWorld.y * ${rows.toFixed(1)};
	float row = floor( v );
	float u = along * ${pieces.toFixed(1)} + 0.5 * mod( row, 2.0 );
	float keep = 1.0 - smoothstep( 0.25, 0.6, max( fwidth( v ), fwidth( u ) ) );
	float joint = max( 1.0 - smoothstep( 0.0, ${lip.toFixed(2)}, fract( v ) ), 1.0 - smoothstep( 0.0, 0.1, fract( u ) ) );
	float piece = paintHash( vec2( floor( u ), row ) );
	diffuseColor.rgb *= 1.0 + keep * ( ${vary.toFixed(2)} * ( piece - 0.5 ) - ${dark.toFixed(2)} * joint );
}
`;

/** Plaster: patches of weather, and a darker foot where the rain splashes. */
const PLASTER_COLOUR = /* glsl */ `
#include <color_fragment>
{
	${ALONG}
	vec2 at = vec2( along, vWorld.y );
	float n = texture2D( uNoise, at * 0.55 ).g;
	float keep = 1.0 - smoothstep( 0.03, 0.1, fwidth( n ) );
	diffuseColor.rgb *= 1.0 + keep * ( 0.07 * smoothstep( 0.5, 0.56, n ) - 0.1 * ( 1.0 - smoothstep( 0.36, 0.4, n ) ) );
}
`;

/** Boards: one beside the next along the wall, each its own shade, a grain down it. */
const BOARD_COLOUR = /* glsl */ `
#include <color_fragment>
{
	${ALONG}
	float u = along * 16.0 + vWorld.y * 0.6;
	float keep = 1.0 - smoothstep( 0.25, 0.6, fwidth( u ) );
	float gap = 1.0 - smoothstep( 0.0, 0.14, fract( u ) );
	diffuseColor.rgb *= 1.0 + keep * ( 0.16 * ( paintHash( vec2( floor( u ), 3.0 ) ) - 0.5 ) - 0.22 * gap );
}
`;

/** A boulder: lichen and shade in blotches. */
const ROCK_COLOUR = /* glsl */ `
#include <color_fragment>
{
	float n = texture2D( uNoise, ( vWorld.xz + vWorld.y * vec2( 0.4, 0.7 ) ) * 0.5 ).g;
	float keep = 1.0 - smoothstep( 0.03, 0.1, fwidth( n ) );
	diffuseColor.rgb *= 1.0 + keep * ( 0.1 * smoothstep( 0.52, 0.56, n ) - 0.14 * ( 1.0 - smoothstep( 0.38, 0.42, n ) ) );
}
`;

/** What is painted on what: by the material's name in the GLB. */
const PAINTED: Readonly<Record<string, readonly [string, string]>> = {
  Roof: ['tiles', coursed(10, 9, 0.2, 0.26, 0.2)],
  RoofDark: ['tiles', coursed(10, 9, 0.2, 0.26, 0.2)],
  RoofSlate: ['slates', coursed(12, 8, 0.14, 0.2, 0.26)],
  Thatch: ['thatch', coursed(5, 34, 0.3, 0.16, 0.22)],
  Stone: ['masonry', coursed(7, 4, 0.12, 0.2, 0.18)],
  StoneDark: ['masonry', coursed(7, 4, 0.12, 0.2, 0.18)],
  Paving: ['masonry', coursed(7, 4, 0.12, 0.2, 0.18)],
  Wall: ['plaster', PLASTER_COLOUR],
  WallWarm: ['plaster', PLASTER_COLOUR],
  Timber: ['boards', BOARD_COLOUR],
  Wood: ['boards', BOARD_COLOUR],
  WoodDark: ['boards', BOARD_COLOUR],
  Rock: ['rock', ROCK_COLOUR],
  RockDark: ['rock', ROCK_COLOUR],
};

/** What stands on the land (a wall, a roof, a rock): lit as the land is, painted by its kind, and open before a ball behind it. */
export function sceneryMaterial(color: Color, name: string): MeshLambertMaterial {
  const painted = PAINT ? PAINTED[name] : undefined;
  const m = patch(new MeshLambertMaterial({ color }), painted ? { key: `scenery:${painted[0]}`, seen: true, fragmentPars: PAINT_PARS, colour: painted[1] } : { key: 'scenery', seen: true });
  m.name = name;
  return m;
}

/** One of three's lit materials under the clouds' shadows, as the land is. */
export function underClouds<M extends Material>(material: M, key: string): M {
  return patch(material, { key });
}

const WATER_PARS = /* glsl */ `
uniform float uPrint;
uniform vec3 uPrinted;
uniform sampler2D uHeights;
uniform vec2 uLandMin;
uniform vec2 uLandSize;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSkyTint;
`;

/** Water: its colour by its depth (the ground's height under it), glints that run with the stream, foam at its edge and over a ford. */
const WATER_COLOUR = /* glsl */ `
{
	vec2 uv = ( vWorld.xz - uLandMin ) / uLandSize;
	float inside = step( 0.0, uv.x ) * step( uv.x, 1.0 ) * step( 0.0, uv.y ) * step( uv.y, 1.0 );
	float depth = mix( 0.5, - texture2D( uHeights, uv ).r, inside );
	float r1 = texture2D( uNoise, vWorld.xz * vec2( 0.9, 0.33 ) + uTime * vec2( 0.012, -0.07 ) ).g;
	float r2 = texture2D( uNoise, vWorld.xz * vec2( 1.9, 0.7 ) + uTime * vec2( -0.02, -0.11 ) ).b;
	float ripple = r1 * 0.6 + r2 * 0.4;
	vec3 col = mix( uShallow, uDeep, smoothstep( 0.02, 0.4, depth ) );
	vec3 eye = normalize( cameraPosition - vWorld );
	col = mix( col, uSkyTint, 0.42 * pow( 1.0 - clamp( eye.y, 0.0, 1.0 ), 3.0 ) );
	col += vec3( 0.16, 0.18, 0.17 ) * smoothstep( 0.63, 0.8, ripple ) * smoothstep( 0.04, 0.3, depth );
	float edge = 1.0 - smoothstep( 0.0, 0.03 + 0.03 * ripple, depth );
	float broken = smoothstep( 0.6, 0.78, r2 + 0.25 * r1 ) * ( 1.0 - smoothstep( 0.05, 0.16, depth ) );
	float foam = clamp( max( edge, broken ), 0.0, 1.0 );
	col = mix( col, uFoam, foam * 0.85 );
	// The map's printed sea, as much as the camera is still the map's (R456).
	col = mix( col, uPrinted, uPrint );
	diffuseColor.rgb = col;
	diffuseColor.a = max( mix( 0.55, 0.9, smoothstep( 0.03, 0.4, depth ) ), foam * 0.9 ) * smoothstep( -0.012, 0.004, depth );
}
`;

export function waterMaterial(): MeshLambertMaterial {
  const m = patch(new MeshLambertMaterial({ transparent: true, depthWrite: false }), {
    key: 'water',
    dry: true,
    fragmentPars: WATER_PARS,
    colour: WATER_COLOUR,
    uniforms: {
      uPrint: ENV.print,
      uPrinted: ENV.printed,
      uHeights: ENV.heights,
      uLandMin: ENV.landMin,
      uLandSize: ENV.landSize,
      uShallow: { value: linear('#7ec9c0') },
      uDeep: { value: linear('#2f7fb0') },
      uFoam: { value: linear('#f3fbff') },
      uSkyTint: { value: linear('#cfe6f7') },
    },
  });
  m.name = 'Water';
  return m;
}

/** The sky's colours: overhead, between, at the horizon (the haze's), and the sun's glow. */
export const SKY = { zenith: '#3f86d6', mid: '#86bdea', horizon: '#dbe9f1', glow: '#fff3d6' } as const;

/** The sky: a dome about the eye, bluer overhead, pale at the horizon, bright about the sun. */
/** Sets a sky's colours (`weather.ts`'s looks). */
export function paintSky(material: ShaderMaterial, sky: { zenith: string; mid: string; horizon: string; glow: string }): void {
  material.uniforms['uZenith']!.value = linear(sky.zenith);
  material.uniforms['uMid']!.value = linear(sky.mid);
  material.uniforms['uHorizon']!.value = linear(sky.horizon);
  material.uniforms['uGlow']!.value = linear(sky.glow);
}

export function skyMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: linear(SKY.zenith) },
      uMid: { value: linear(SKY.mid) },
      uHorizon: { value: linear(SKY.horizon) },
      uGlow: { value: linear(SKY.glow) },
      uSun: ENV.sun,
    },
    vertexShader: /* glsl */ `
varying vec3 vDir;
void main() {
	vDir = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`,
    fragmentShader: /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uSun;
varying vec3 vDir;
void main() {
	vec3 dir = normalize( vDir );
	float up = clamp( dir.y, 0.0, 1.0 );
	vec3 col = mix( uHorizon, uMid, smoothstep( 0.0, 0.16, up ) );
	col = mix( col, uZenith, smoothstep( 0.1, 0.75, up ) );
	float sun = max( dot( dir, normalize( uSun ) ), 0.0 );
	col += uGlow * ( 0.22 * pow( sun, 12.0 ) + 0.9 * pow( sun, 900.0 ) );
	gl_FragColor = vec4( col, 1.0 );
	#include <colorspace_fragment>
}
`,
  });
}

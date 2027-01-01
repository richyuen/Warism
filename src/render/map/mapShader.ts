/**
 * T0 map shader (SPEC §8 "Rendering techniques").
 *
 * Ownership is classified per fragment from the 4×4 cell neighbourhood with cubic
 * B-spline weights: each distinct controller id accumulates its weight (a smoothed
 * indicator field) and the largest wins. Iso-contours of B-spline-smoothed indicators are
 * C2-smooth curves, so borders stay smooth at any zoom instead of showing cell stairs.
 * A small value-noise domain warp (≤ uWarp cells, < 0.5) makes borders organic; it is
 * bounded so the drawn owner never differs from the sim's by more than half a cell.
 *
 * Borders are drawn where the best and second-best weights meet, with a width that is
 * constant in screen pixels (d / |∇d| from the analytic B-spline derivatives; PLAN 1.28). Occupied land (controller ≠ owner, smoothed
 * the same way) gets screen-space diagonal hatching.
 */

import { SHORE_NOISE } from '../../shared/landMask';
import { Terrain } from '../../shared/terrain';

/** The shore's wash and foam at their fullest, shares of the mix (ROADMAP R439). */
export const SHORE_WASH = 0.6;
export const SHORE_FOAM = 0.7;

/**
 * The fields of the plains (ROADMAP R440b): blocks to a cell's side (6.7 km each on the 1938 map, one to three strips);
 * from how many CSS px to a cell they come in, and are there in full; how dark a hedge's line is.
 */
export const FIELD_BLOCKS = 3;
export const FIELDS_FROM_PX = 50;
export const FIELDS_FULL_PX = 120;
export const FIELD_HEDGE = 0.12;
import { MAP_INK_RGB } from '../../shared/printedSea';
import { FADED_LAND as FADED_LAND_HEX } from '../../shared/mapModes';
import { AIR_CONTESTED_COLOR, AIR_HELD_TINT, FALLOUT_COLOR, FALLOUT_FADE, FALLOUT_TINT, SEA_HELD_TINT, SEA_LAND_FADE } from '../../shared/mapModes';

const AIR_CONTESTED_RGB = [16, 8, 0].map((s) => (((AIR_CONTESTED_COLOR >> s) & 255) / 255).toFixed(3)).join(', ');
const FALLOUT_RGB = [16, 8, 0].map((s) => (((FALLOUT_COLOR >> s) & 255) / 255).toFixed(3)).join(', ');
import { BORDER_BAND, BORDER_CAST, EDGE_FADE_CELLS, FAR_EDGE, FAR_EDGE_BAND, FAR_RELIEF, FAR_SEA_DEEP, FAR_SEA_SHALLOW, FRONT_BAND_PX, FRONT_BAND_RGB, FRONT_CASE, FRONT_CASE_PX, FRONT_CASE_RGB, FRONT_CORE_PX, FRONT_CORE_RGB, FRONT_GLOW, FRONT_GLOW_PX, FRONT_GLOW_RGB, FRONT_NATIONS, GROUND_CAST, GROUND_WARP, HATCH_AT_GROUND, OCCUPIED_BAND_CAST, OCCUPIED_BAND_DUTY, OCCUPIED_BAND_PX, OCCUPIED_CAST, OCCUPIED_GAP_CAST, OLD_BORDER, OLD_BORDER_DASH_PX, OLD_BORDER_PX, SEA_DEEP, SEA_DEPTH_FULL, SEA_DEPTH_KNEE, SEA_SHALLOW } from './ground';

export const MAP_VS = `#version 300 es
precision highp float;
// Full-screen triangle; no attributes.
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const MAP_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
precision highp usampler2DArray;

uniform usampler2D uOwner;
uniform usampler2D uController;
uniform sampler2D uPalette;
uniform ivec2 uMapSize;
uniform ivec2 uCenterCell;
uniform vec2 uCenterFrac;
uniform float uScale;      // screen px per cell
uniform vec2 uViewport;    // drawing-buffer px
uniform float uDpr;        // device px per CSS px (border width is in CSS px)
uniform int uWrapX;
uniform float uBorderPx;   // border width (CSS px)
uniform float uBorderShare; // how much of a border is there at this zoom (borderShare)
uniform float uWarp;       // domain-warp amplitude (cells), must stay < 0.5
uniform sampler2D uLand;   // fine land coverage, 0..1, bilinear (PLAN 1.28b)
uniform int uHasLand;
uniform int uHasTerrain;           // a real terrain layer is loaded (water from terrain, PLAN 1.37a)
uniform highp usampler2D uTerrain;  // terrain class per cell
uniform int uMode;         // 0 = palette fills, 1 = terrain colours, 2 = province unrest, 3 = sea control, 4 = air superiority, 5 = fallout
uniform highp usampler2D uProvince; // admin-1 province per cell
uniform sampler2D uUnrest;          // unrest per province id, 128 wide, 0..1
uniform sampler2D uFallout;         // fallout per cell, 0..1 (PLAN 6.3c); 1×1 of none
uniform ivec2 uFalloutSize;         // its size: the map's, or 1×1
uniform highp usampler2D uSeaZone;  // sea zone per cell (0 = none; PLAN 4.7a)
uniform highp usampler2D uSeaHolder; // the nation that holds each zone, 128 wide (0 = none)
uniform highp usampler2D uAirZone;  // air zone per cell (0 = none; PLAN 5.7c)
uniform highp usampler2D uAirHolder; // who holds each air zone's air, 128 wide (0 = none, 65535 = contested)
uniform highp usampler2D uWar;      // 1 where two nations are at war, by their ids (ROADMAP R90a; warTable in ground.ts)
uniform sampler2D uShade;           // the shades of T0 and T1: the land's light and the sea's depth share (ROADMAP R91; farShade in ground.ts)
uniform float uFar;                 // how much of them shows, 0..1 (0: flat fills)
uniform vec3 uTerrainCol[12];
#ifdef GROUND
uniform highp isampler2D uElevation; // the land's height in metres, one texel a cell (PLAN 2.8a)
uniform float uDetail;     // how much of the ground of T2 and T3 shows, 0..1; 0: the map of T0 and T1
uniform float uCellM;      // metres to a cell
uniform float uRelief;     // how much steeper than it is the ground is shaded
uniform vec3 uGround[12];  // the ground of each terrain class: (bump, grain, shade) (PLAN 2.8b, ground.ts)
uniform float uBump;       // the slope the small relief of mountains is shaded with
uniform float uFields;     // 1: the plains close in are fields (ROADMAP R440b); 0: the ground without them
#endif
uniform highp usampler2DArray uMask;  // the fine land mask, 32 of its pixels to a texel, the lowest bit first (PLAN 2.9b); below its rows the coast's finer bits (R515)
uniform int uHasMask;
uniform ivec2 uMaskSize;   // the mask's size in its pixels
uniform int uMaskAcross;   // texels to a row of uMask
uniform int uMaskBand;     // its rows to a layer (PLAN 7.1l9)
uniform int uShoreRow;     // the row of uMask at which the coast's finer bits begin (\`setLandMask\`)
uniform float uShore;      // how much of the coast's curve is theirs, 0..1 (ROADMAP R515)
uniform int uMaskPerCell;  // mask pixels to a cell
uniform float uFine;       // how much of the coast is the fine mask's at T1 (PLAN 4.7g), 0..1; at T2 and T3 uDetail's
uniform int uFour;         // four, as a number the compiler does not know: a loop it knows the rounds of it writes out, a copy to each, and takes seconds over the coast's (R515)

out vec4 outColor;

ivec2 wrapCell(ivec2 c) {
  if (uWrapX == 1) c.x = ((c.x % uMapSize.x) + uMapSize.x) % uMapSize.x;
  return c;
}

bool inMap(ivec2 c) {
  return c.x >= 0 && c.y >= 0 && c.x < uMapSize.x && c.y < uMapSize.y;
}

// A layer's ids in four cells in a row, from c eastward; 0 beyond the map.
uvec4 idsAt(usampler2D layer, ivec2 c) {
  if (c.y < 0 || c.y >= uMapSize.y) return uvec4(0u);
  ivec4 x = c.x + ivec4(0, 1, 2, 3);
  if (uWrapX == 1) x = (x % uMapSize.x + uMapSize.x) % uMapSize.x;
  uvec4 r = uvec4(texelFetch(layer, ivec2(x.x, c.y), 0).r, texelFetch(layer, ivec2(x.y, c.y), 0).r, texelFetch(layer, ivec2(x.z, c.y), 0).r, texelFetch(layer, ivec2(x.w, c.y), 0).r);
  return r * uvec4(greaterThanEqual(x, ivec4(0))) * uvec4(lessThan(x, ivec4(uMapSize.x)));
}

// Which of four ids are this one: 1, or 0.
vec4 same(uvec4 ids, uint id) {
  return vec4(equal(ids, uvec4(id)));
}

// The first of four that is marked; the last where none is.
uint firstOf(uvec4 ids, vec4 marked) {
  return marked.x > 0.0 ? ids.x : marked.y > 0.0 ? ids.y : marked.z > 0.0 ? ids.z : ids.w;
}

uint terrainAt(ivec2 c) {
  c = wrapCell(c);
  return inMap(c) ? texelFetch(uTerrain, c, 0).r : 0u;
}

vec3 terrainCol(uint t) {
  return uTerrainCol[min(int(t), 11)];
}

// A texel of the mask's texture: 32 bits of a row, the westernmost the lowest.
uint maskWord(int x, int row) {
  return texelFetch(uMask, ivec3(x, row % uMaskBand, row / uMaskBand), 0).r;
}

// Four of the fine mask's pixels from p on, eastward, the first the lowest bit (PLAN 2.9b): 1 land, 0 water; none beyond its rows.
uint maskBits(ivec2 p) {
  if (p.y < 0 || p.y >= uMaskSize.y) return 0u;
  int x = (p.x + 4 * uMaskSize.x) % uMaskSize.x;
  uint r = maskWord(x >> 5, p.y) >> uint(x & 31);
  if ((x & 31) > 28) r |= maskWord(((x >> 5) + 1) % uMaskAcross, p.y) << uint(32 - (x & 31));
  return r;
}

// Row y (0 to 31) of the finer bits of tile t, eight by eight of the mask's pixels, the westernmost bit the lowest (R515,
// \`fineShore.ts\`): the file's where the tile has a coast, else the mask's own pixels, each of them four times.
uint shoreRow(ivec2 t, int y) {
  ivec2 n = uMaskSize >> 3;
  if (t.y < 0 || t.y >= n.y) return 0u;
  t.x = (t.x + 4 * n.x) % n.x;
  int perTiles = (n.x + uMaskAcross - 1) / uMaskAcross;
  int k = int(maskWord(t.x % uMaskAcross, uShoreRow + t.y * perTiles + t.x / uMaskAcross)) - 1;
  if (k >= 0) return maskWord(k % uMaskAcross, uShoreRow + n.y * perTiles + (k / uMaskAcross) * 32 + y);
  uint b = (maskWord(t.x >> 2, t.y * 8 + (y >> 2)) >> uint((t.x & 3) * 8)) & 255u;
  b = (b | (b << 12)) & 0x000F000Fu;
  b = (b | (b << 6)) & 0x03030303u;
  b = (b | (b << 3)) & 0x11111111u;
  return b * 15u;
}

// The lowest four bits as four numbers.
vec4 fourOf(uint r) {
  return vec4((uvec4(r) >> uvec4(0u, 1u, 2u, 3u)) & 1u);
}

// What the four pixels round a place say surely, kept (ROADMAP R438): with their blend \`bil\` 0.845 or more the field
// is over a half whatever \`f\` (\`SURE_LAND\` is 0.85: where a formation, a town and a tree stand is drawn as land), and
// with it 0.155 or less under a half. Between, \`f\` as it is.
float sureClamp(float f, float bil) {
  return clamp(f, (bil - 0.845) * 3.0 + 0.5, (bil - 0.155) * 3.0 + 0.5);
}

// The cubic B-spline's weights of four in a row, at t of the way from the second to the third; and how they change with t.
vec4 cubicOf(float t) {
  float s = 1.0 - t;
  return vec4(s * s * s, 4.0 + t * t * (3.0 * t - 6.0), 4.0 + s * s * (3.0 * s - 6.0), t * t * t) / 6.0;
}
// The weights by which the finer bits are read: Mitchell and Netravali's cubic, between the B-spline (1, 0), which rounds a cape off, and one through the bits.
vec4 finerOf(float t) {
  const float FB = 0.7;
  const float FC = 0.15;
  vec2 a = vec2(t, 1.0 - t);
  vec2 b = vec2(1.0 + t, 2.0 - t);
  vec2 near = (a * a * ((12.0 - 9.0 * FB - 6.0 * FC) * a - 18.0 + 12.0 * FB + 6.0 * FC) + 6.0 - 2.0 * FB) / 6.0;
  vec2 far = (b * (b * ((-FB - 6.0 * FC) * b + 6.0 * FB + 30.0 * FC) - 12.0 * FB - 48.0 * FC) + 8.0 * FB + 24.0 * FC) / 6.0;
  return vec4(far.x, near.x, near.y, far.y);
}
vec4 cubicSlope(float t) {
  float s = 1.0 - t;
  return vec4(-s * s, t * (3.0 * t - 4.0), -s * (3.0 * s - 4.0), t * t) * 0.5;
}

#ifdef GROUND
// Height of a cell for the shading: the sea is level, and past the map's top and bottom the edge row goes on.
float heightAt(ivec2 c) {
  c = wrapCell(c);
  if (c.x < 0 || c.x >= uMapSize.x) return 0.0;
  c.y = clamp(c.y, 0, uMapSize.y - 1);
  return max(float(texelFetch(uElevation, c, 0).r), 0.0);
}

// Depth of the sea in a cell, m (PLAN 4.7f): the elevation below 0; past the top and bottom rows, the edge row's going
// over to the deep's within EDGE_FADE_CELLS (ROADMAP R214: the edge row alone drew its depths out into stripes).
float depthAt(ivec2 c) {
  c = wrapCell(c);
  if (c.x < 0 || c.x >= uMapSize.x) return 0.0;
  int past = max(-c.y, c.y - (uMapSize.y - 1));
  c.y = clamp(c.y, 0, uMapSize.y - 1);
  float d = max(-float(texelFetch(uElevation, c, 0).r), 0.0);
  return past > 0 ? mix(d, ${SEA_DEPTH_FULL.toFixed(1)}, min(1.0, float(past) / ${EDGE_FADE_CELLS.toFixed(1)})) : d;
}

// The sea's brightness by its depth at a point, bilinear over the four cells about it (\`seaShade\`).
float seaShadeAt(vec2 p) {
  vec2 q = p - 0.5;
  ivec2 c = ivec2(floor(q));
  vec2 f = q - floor(q);
  float d = mix(mix(depthAt(c), depthAt(c + ivec2(1, 0)), f.x), mix(depthAt(c + ivec2(0, 1)), depthAt(c + ivec2(1, 1)), f.x), f.y);
  float t = min(1.0, log(1.0 + d / ${SEA_DEPTH_KNEE.toFixed(1)}) / ${Math.log(1 + SEA_DEPTH_FULL / SEA_DEPTH_KNEE).toFixed(6)});
  return mix(${SEA_SHALLOW.toFixed(3)}, ${SEA_DEEP.toFixed(3)}, t);
}

// The ground's noise (PLAN 2.8b). Octave k has 2^k lattice points to a cell. A lattice point is
// named by integers and hashed as integers: at 1 m/px a pixel is 5e-5 of a cell, and a float that
// carried the cell and the place in it would be too coarse by then (streaks). Only the place
// between two lattice points is a float, and that is small.
vec2 latticeGrad(ivec2 p, int k) {
  uint h = uint(p.x) * 0x9E3779B1u ^ uint(p.y) * 0x85EBCA6Bu ^ uint(k) * 0xC2B2AE35u;
  h ^= h >> 15;
  h *= 0x2C1B3C6Du;
  h ^= h >> 12;
  h *= 0x297A2D39u;
  h ^= h >> 15;
  // Two numbers in [-1, 1) from the two halves of the hash.
  return vec2(float(h & 0xFFFFu), float(h >> 16)) * (1.0 / 32768.0) - 1.0;
}

// Gradient noise of octave k at local (cells from the centre cell): xy its slope to a lattice
// step, z its value (about -0.7 to 0.7). Gradient noise and not value noise: the slope of value
// noise is nought along every lattice line, and the shading showed the lattice as a grid.
// Its period along x is the map's width, so the seam of a looping map has no line.
vec3 groundOctave(int k, vec2 local) {
  int f = 1 << k;
  vec2 p = local * float(f);
  vec2 ip = floor(p);
  vec2 t = p - ip;
  // (Rows above the map are sea and never come here; the bias keeps both numbers positive.)
  ivec2 i0 = uCenterCell * f + ivec2(ip) + ivec2(0, 1 << 20);
  ivec2 i1 = i0 + 1;
  if (uWrapX == 1) {
    int period = uMapSize.x * f;
    i0.x = (i0.x + 4 * period) % period;
    i1.x = (i1.x + 4 * period) % period;
  } else {
    i0.x += 1 << 20;
    i1.x += 1 << 20;
  }
  vec2 ga = latticeGrad(i0, k);
  vec2 gb = latticeGrad(ivec2(i1.x, i0.y), k);
  vec2 gc = latticeGrad(ivec2(i0.x, i1.y), k);
  vec2 gd = latticeGrad(i1, k);
  float va = dot(ga, t);
  float vb = dot(gb, t - vec2(1.0, 0.0));
  float vc = dot(gc, t - vec2(0.0, 1.0));
  float vd = dot(gd, t - vec2(1.0, 1.0));
  vec2 u = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * t * t * (t * (t - 2.0) + 1.0);
  float kxy = va - vb - vc + vd;
  vec2 slope = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * kxy + vec2(vb, vc) - va);
  return vec3(slope, va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * kxy);
}

// The ground of T2 and T3 at a place on land (ROADMAP R533): its colour, its texture (\`uGround\`: bump, grain, shade) and how much of it
// is farmed (the plains, and the grassland less).
struct Ground {
  vec3 colour;
  vec3 look;
  float farm;
};

// By the kinds of ground of the nine cells about the place (\`at\`: cells from the cell \`base\`): each kind's share by the quadratic
// B-spline, and of them the stronger the more by far, its share cubed. So a wood has a round outline, soft at its edge and wholly a wood
// inside. (The four nearest cells blended in straight lines creased along the lines through the cells' middles, and a wood was a stack of
// squares; the shares alone paled a small wood, and one beyond a border greyed the nation's colour at it.) Of the land cells alone: the
// fine coast draws land where a cell is more water than land, and with the sea's colour in the blend the islets were navy blue and the
// capes dark. With no land about it: plains. The place is first moved a little by the ground's two broadest octaves (\`groundWarp\` of
// \`ground.ts\` is the same sum): the edge of a wood along a line of cells was a straight one with round corners.
Ground groundAt(ivec2 base, vec2 at) {
  at += ${GROUND_WARP[0].toFixed(3)} * groundOctave(0, at).xy + ${GROUND_WARP[1].toFixed(3)} * groundOctave(1, at).xy;
  ivec2 t0 = base + ivec2(floor(at)) - 1;
  vec2 f = at - floor(at) - 0.5;
  vec2 lo = 0.5 - f;
  vec2 hi = 0.5 + f;
  vec4 wx = vec4(0.5 * lo.x * lo.x, 0.75 - f.x * f.x, 0.5 * hi.x * hi.x, 0.0);
  vec3 wy = vec3(0.5 * lo.y * lo.y, 0.75 - f.y * f.y, 0.5 * hi.y * hi.y);
  // The nine cells' kinds, a row to each (of four, the fourth of no weight); each kind weighed once, as \`main\` weighs the holders.
  uvec4 k0 = min(idsAt(uTerrain, t0), 11u);
  uvec4 k1 = min(idsAt(uTerrain, t0 + ivec2(0, 1)), 11u);
  uvec4 k2 = min(idsAt(uTerrain, t0 + ivec2(0, 2)), 11u);
  const vec4 three = vec4(1.0, 1.0, 1.0, 0.0);
  mat3x4 left = mat3x4(three, three, three);
  Ground g = Ground(vec3(0.0), vec3(0.0), 0.0);
  float sum = 0.0;
  for (int n = 0; n < 3 * uFour; n++) {
    uint t = dot(left[0], three) > 0.0 ? firstOf(k0, left[0]) : dot(left[1], three) > 0.0 ? firstOf(k1, left[1]) : firstOf(k2, left[2]);
    mat3x4 its = mat3x4(same(k0, t), same(k1, t), same(k2, t));
    if (t >= ${Terrain.Plains}u) {
      float k = dot(wx * its, wy);
      k *= k * k;
      g.colour += uTerrainCol[t] * k;
      g.look += uGround[t] * k;
      g.farm += (t == ${Terrain.Plains}u ? 1.0 : t == ${Terrain.Grassland}u ? 0.6 : 0.0) * k;
      sum += k;
    }
    left[0] *= 1.0 - its[0];
    left[1] *= 1.0 - its[1];
    left[2] *= 1.0 - its[2];
    if (dot(left[0] + left[1] + left[2], three) <= 0.0) break;
  }
  if (sum <= 0.0) return Ground(uTerrainCol[${Terrain.Plains}], uGround[${Terrain.Plains}], 0.0);
  return Ground(g.colour / sum, g.look / sum, g.farm / sum);
}

// The fields of the plains (ROADMAP R440b). The land is in blocks, ${FIELD_BLOCKS} to a cell's side, their lines bent by
// the ground's broadest noise; a block is one to three strips, across or down, by its hash, and a strip is a field.
// Named by integers and hashed as the lattice is (\`latticeGrad\`). x: the field's crop, 0..1; y: its own shade,
// -1..1; z: how far its nearest edge is, CSS px.
vec3 fieldAt(vec2 local, float pxPerCell) {
  const int F = ${FIELD_BLOCKS};
  vec2 p = local * float(F) + 0.45 * vec2(groundOctave(1, local).z, groundOctave(1, local + vec2(0.37, 0.61)).z);
  vec2 ip = floor(p);
  vec2 fp = p - ip;
  ivec2 id = uCenterCell * F + ivec2(ip) + ivec2(0, 1 << 20);
  if (uWrapX == 1) {
    int period = uMapSize.x * F;
    id.x = (id.x + 4 * period) % period;
  } else {
    id.x += 1 << 20;
  }
  vec2 h = latticeGrad(id, 21);
  float n = 1.0 + floor((h.y * 0.5 + 0.5) * 2.999);
  bool across = h.x > 0.0;
  float s = (across ? fp.x : fp.y) * n;
  float si = floor(s);
  float sf = s - si;
  vec2 hs = latticeGrad(id * 7 + ivec2(int(si), 3), 22);
  float along = across ? fp.y : fp.x;
  float d = min(min(sf, 1.0 - sf) / n, min(along, 1.0 - along)) * pxPerCell / float(F);
  return vec3(hs.x * 0.5 + 0.5, hs.y, d);
}

#endif

// The fine coast at local (cells from the centre cell): how much land there is by the fine mask, 0..1, the coast at a half (ROADMAP R438); \`own\`, the same by the
// mask's own pixels alone; and \`up\`, the slope of those (the way to the land).
//
// The four pixels round the place blended in straight lines put the coast along chamfered steps a mask pixel long, which close in
// read as a staircase. Here the sixteen about the place are weighed by the cubic B-spline, whose half is a curve
// that runs straight through a staircase of single steps; along a straight shore it is where the blend's was, the
// pixels' edge. The cubic alone would drown a lone pixel of land (0.44 at its middle) and fill a lone pixel of
// water: \`sureClamp\` keeps the middle of each.
//
// Close in the curve is that of the coast's finer bits (\`uShore\` of it, ROADMAP R515), four to a mask pixel's side, held by the mask's own four all the same. And
// the ground's noise moves the shore inside them; where the four agree the field is 0 or 1 and nothing moves it: the drawn coast never leaves the squares between a
// land pixel's middle and a water pixel's.
//
// (Asked for in one place, \`main\`'s loop: Direct3D's compiler writes a function out wherever it is called.)
float coastAt(vec2 local, out float own, out vec2 up) {
  vec2 m = local * float(uMaskPerCell) - 0.5;
  vec2 fm = floor(m);
  vec2 t = m - fm;
  ivec2 p = uCenterCell * uMaskPerCell + ivec2(fm) - 1;
  vec4 wx = cubicOf(t.x);
  vec4 wy = cubicOf(t.y);
  vec4 sx = cubicSlope(t.x);
  vec4 sy = cubicSlope(t.y);
  // The four round the place, blended: where they say land or water surely, so does this.
  vec4 nx = vec4(0.0, 1.0 - t.x, t.x, 0.0);
  vec4 ny = vec4(0.0, 1.0 - t.y, t.y, 0.0);
  float f = 0.0;
  float bil = 0.0;
  float four = 0.0;
  up = vec2(0.0);
  for (int j = 0; j < uFour; j++) {
    vec4 b = fourOf(maskBits(p + ivec2(0, j)));
    float row = dot(wx, b);
    f += wy[j] * row;
    up += vec2(wy[j] * dot(sx, b), sy[j] * row);
    bil += ny[j] * dot(nx, b);
    if (j == 1 || j == 2) four += b.y + b.z;
  }
  own = four <= 0.0 ? 0.0 : four >= 4.0 ? 1.0 : sureClamp(f, bil);
  if (four <= 0.0 || four >= 4.0) return own;
  if (uShore > 0.0) {
    vec2 s = local * float(uMaskPerCell * 4) - 0.5;
    vec2 fs = floor(s);
    ivec2 q = uCenterCell * uMaskPerCell * 4 + ivec2(fs) - 1;
    vec4 qx = finerOf(s.x - fs.x);
    vec4 qy = finerOf(s.y - fs.y);
    int x = q.x & 31;
    float finer = 0.0;
    // Four rows of four, each of one tile or of two.
    for (int i = 0; i < 2 * uFour; i++) {
      if ((i & 1) == 1 && x <= 28) continue;
      int y = q.y + (i >> 1);
      uint r = shoreRow(ivec2((q.x >> 5) + (i & 1), y >> 5), y & 31);
      finer += qy[i >> 1] * dot(qx, fourOf((i & 1) == 0 ? r >> uint(x) : r << uint(32 - x)));
    }
    f = mix(f, finer, uShore);
  }
  f = sureClamp(f, bil);
#ifdef GROUND
  if (f <= 0.0 || f >= 1.0) return f;
  // A shore, not a ruler's edge: octaves from a mask pixel's width down to 4 px on screen. (Eight of them to a cell's side at the
  // default size, and half as many at each finer one: from an eighth of a cell at every size, the finest map's coast was frayed.)
  float pxPerCell = uScale / uDpr;
  float n = 0.0;
  float amp = 1.0;
  float sum = 0.0;
  // (By the finer bits the field is as steep as makes the same noise move the line a quarter as far.)
  int widest = uMaskPerCell >= 16 ? 4 : uMaskPerCell >= 8 ? 3 : uMaskPerCell >= 4 ? 2 : uMaskPerCell >= 2 ? 1 : 0;
  for (int k = widest; k < 14; k++) {
    if (pxPerCell / float(1 << k) < 4.0) break;
    n += groundOctave(k, local).z * amp;
    sum += amp;
    amp *= 0.6;
  }
  // (As much of it as there is of the ground: an octave's first showing moved the line at once where that only begins.)
  if (sum > 0.0) f = sureClamp(f + ${SHORE_NOISE.toFixed(3)} * uDetail * clamp(n / (0.7 * sum), -1.0, 1.0) * 4.0 * f * (1.0 - f), bil);
#endif
  return f;
}

uint provinceAt(ivec2 c) {
  c = wrapCell(c);
  return inMap(c) ? texelFetch(uProvince, c, 0).r : 0u;
}

// Unrest ramp: calm (pale) → may revolt at 0.5 (orange) → 1 (dark red).
vec3 unrestCol(float u) {
  vec3 calm = vec3(0.91, 0.89, 0.81);
  vec3 warm = vec3(0.94, 0.63, 0.31);
  vec3 hot = vec3(0.56, 0.11, 0.06);
  return u < 0.5 ? mix(calm, warm, u * 2.0) : mix(warm, hot, (u - 0.5) * 2.0);
}

vec3 pal(uint id) {
  return texelFetch(uPalette, ivec2(int(id & 255u), int(id >> 8u)), 0).rgb;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(mod(i, 256.0));
  float b = hash12(mod(i + vec2(1.0, 0.0), 256.0));
  float c = hash12(mod(i + vec2(0.0, 1.0), 256.0));
  float d = hash12(mod(i + vec2(1.0, 1.0), 256.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec2 px = gl_FragCoord.xy - 0.5 * uViewport;
  // World y grows downwards (row index); screen y grows upwards in gl_FragCoord.
  vec2 local = uCenterFrac + vec2(px.x, -px.y) / uScale;

  // Periodic noise coordinates stay small, so f32 precision holds anywhere on the map.
  vec2 np = vec2(uCenterCell % 256) + local;
  vec2 warp = (vec2(vnoise(np * 0.45), vnoise(np * 0.45 + 17.31)) - 0.5) * 2.0 * uWarp;

  // Cubic B-spline weights over the 4×4 cell neighbourhood (C2-smooth indicator fields).
  vec2 q = local + warp - 0.5;           // relative to cell centres
  vec2 fq = floor(q);
  vec2 t = q - fq;                        // [0, 1)
  ivec2 base = uCenterCell + ivec2(fq) - 1;
  vec2 t2 = t * t;
  vec2 t3 = t2 * t;
  vec2 omt = 1.0 - t;
  vec4 wx = vec4(omt.x * omt.x * omt.x, 3.0 * t3.x - 6.0 * t2.x + 4.0, -3.0 * t3.x + 3.0 * t2.x + 3.0 * t.x + 1.0, t3.x) / 6.0;
  vec4 wy = vec4(omt.y * omt.y * omt.y, 3.0 * t3.y - 6.0 * t2.y + 4.0, -3.0 * t3.y + 3.0 * t2.y + 3.0 * t.y + 1.0, t3.y) / 6.0;
  // Analytic derivatives of the weights (per cell): the border distance uses the exact gradient
  // of the indicator fields instead of fwidth, which spiked where the second-strongest id changed
  // between neighbouring pixels and was undefined inside the n > 1 branch (dashed stair lines
  // inside nations, PLAN 1.28).
  vec4 dwx = vec4(-0.5 * omt.x * omt.x, 1.5 * t2.x - 2.0 * t.x, -1.5 * t2.x + t.x + 0.5, 0.5 * t2.x);
  vec4 dwy = vec4(-0.5 * omt.y * omt.y, 1.5 * t2.y - 2.0 * t.y, -1.5 * t2.y + t.y + 0.5, 0.5 * t2.y);

  // Who holds the sixteen cells, a row of four to each; and the two that hold most of them, by the cells' weights. Each holder is weighed once, in the order the rows
  // meet it: nearly everywhere there is one, and two or three at a border. (Not by a table of sixteen: a GPU built into a processor took half as long again over a frame for it, R515.)
  uvec4 h0 = idsAt(uController, base);
  uvec4 h1 = idsAt(uController, base + ivec2(0, 1));
  uvec4 h2 = idsAt(uController, base + ivec2(0, 2));
  uvec4 h3 = idsAt(uController, base + ivec2(0, 3));
  uint best = h0.x;
  uint secondId = h0.x;
  float most = 0.0;
  float second = 0.0;
  mat4 left = mat4(vec4(1.0), vec4(1.0), vec4(1.0), vec4(1.0)); // the cells whose holder is still to be weighed
  int n = 0;
  for (int k = 0; k < 4 * uFour; k++) {
    uint id = dot(left[0], vec4(1.0)) > 0.0 ? firstOf(h0, left[0]) : dot(left[1], vec4(1.0)) > 0.0 ? firstOf(h1, left[1]) : dot(left[2], vec4(1.0)) > 0.0 ? firstOf(h2, left[2]) : firstOf(h3, left[3]);
    mat4 its = mat4(same(h0, id), same(h1, id), same(h2, id), same(h3, id));
    float w = dot(wx * its, wy);
    if (w > most) {
      second = most;
      secondId = best;
      most = w;
      best = id;
    } else if (w > second) {
      second = w;
      secondId = id;
    }
    n++;
    left -= its;
    if (dot(left[0] + left[1] + left[2] + left[3], vec4(1.0)) <= 0.0) break;
  }

  // Fine coastline (PLAN 1.28b): land/water from the bilinear coverage of the 16k land mask.
  // Computed in uniform control flow so its screen derivatives are defined.
  vec2 cellPos = vec2(uCenterCell) + local;
  vec2 luv = vec2(fract(cellPos.x / float(uMapSize.x)), cellPos.y / float(uMapSize.y));
  float cov = texture(uLand, luv).r;
  float covW = max(fwidth(cov), 1e-6);
  // How far the coverage's coast is, device px (R456). By the screen's derivative, which is taken over a square of four
  // pixels: a coast between two squares is not in it, and at the far zooms (a cell a pixel or less) one coast pixel in
  // three printed no ink. There the four pixels about this one are read: where one is sea, the coast is between.
  float coastPx = (cov - 0.5) / covW;
  vec2 luvX = dFdx(luv);
  vec2 luvY = dFdy(luv);
  if (cov > 0.5 && uScale < 3.0 * uDpr) {
    float n = min(min(textureLod(uLand, luv + luvX, 0.0).r, textureLod(uLand, luv - luvX, 0.0).r), min(textureLod(uLand, luv + luvY, 0.0).r, textureLod(uLand, luv - luvY, 0.0).r));
    if (n <= 0.5) coastPx = min(coastPx, (cov - 0.5) / max(cov - n, 1e-6));
  }
  // The coast of T2 and T3 is the fine mask's (PLAN 2.9b, ADR-79), the mask the sim stands its
  // formations on; the coverage is a quarter as fine. The two coasts cross-fade by the
  // handover's share, as every tier change does: a place that is sea by the one and land by
  // the other fades. (A blend of the two fields moved the shore across such places instead,
  // and each pixel it passed went from sea to land in one frame.)
  float fine = cov;
  float own = cov;
  float fineShare = 0.0;
  // The coast's half width: a pixel wide at the least, whatever the zoom and the screen (R456).
  float halfW = max(0.5 * uBorderPx * uDpr, 0.5);
  // Its ink a whole pixel deep at the least (R456): a line of the border's width fell between two pixels at the farthest zoom and printed faint.
  float cw = max(halfW, 1.0);
  float depth = cw + 1.0;
  // At T1 too, from where a mask pixel is a pixel on screen (PLAN 4.7g): a lake the coverage is
  // too coarse for is drawn at T1 as at T2 and T3, and does not come in with the ground.
  // (The pass of T0 and T1 has no ground's noise: the shore there is the mask's pixels blended.)
#ifdef GROUND
  float share = max(uDetail, uFine);
#else
  float share = uFine;
#endif
  if (share > 0.0 && uHasMask == 1 && uHasLand == 1) {
    // Where the coverage is 1 every mask pixel about is land, where 0 none: the mask is read only
    // between (the coast, and a lake the coverage averaged away), and is the coverage elsewhere.
    // For the coast's ink, how deep a place on land lies behind it is looked for, a step at a time the way down to the water by the mask's own slope: the finer
    // bits' field is level within a pixel of it (R515), and the mask's is steep in one more place, inside the coast, where \`sureClamp\` lifts it to surely land (R533).
    if (cov > 0.0 && cov < 1.0) {
      vec2 down = vec2(0.0);
      float last = 0.0;
      float before = 0.0;
      for (int k = 0; k < uFour; k++) {
        float at = (cw + 0.5) * float(k) / 3.0;
        float o;
        vec2 up;
        float f = coastAt(local + down * at, o, up);
        if (k == 0) {
          fine = f;
          own = o;
          float l = length(up);
          if (f <= 0.5 || l < 1e-3) break;
          down = -up / (l * uScale);
        } else if (f <= 0.5) {
          depth = mix(last, at, (before - 0.5) / max(before - f, 1e-6));
          break;
        }
        last = at;
        before = f;
      }
    }
    fineShare = share;
  }
  // Off-map rows (above the top, below the bottom) are sea: clamped coverage would otherwise
  // stretch the polar rows into grey stripes when fully zoomed out (review after PLAN 1.31).
  bool offMap = cellPos.y < 0.0 || cellPos.y >= float(uMapSize.y);
  // Water: fine coverage when loaded; else the terrain layer (unowned land stays land); else the
  // cell rule (toy map: unowned = sea).
  bool water = offMap || (uHasLand == 1 ? cov <= 0.5 : uHasTerrain == 1 ? terrainAt(ivec2(floor(cellPos))) == 0u : best == 0u);
  // How much of this pixel is land: by the coverage's coast and the mask's, each by its share.
  // What follows draws it as land when any of it is.
  bool coarseLand = !water;
  bool fineLand = !offMap && fine > 0.5;
  float landShare = fineShare > 0.0 ? mix(coarseLand ? 1.0 : 0.0, fineLand ? 1.0 : 0.0, fineShare) : (coarseLand ? 1.0 : 0.0);
  water = landShare <= 0.0;
  // Land the cell rule called water takes the strongest land id around it.
  uint fid = best != 0u ? best : secondId;

  // The shades of T0 and T1 (ROADMAP R91), by what the ground of T2 and T3 leaves them.
  float far = uFar;
#ifdef GROUND
  far *= 1.0 - uDetail;
#endif
  vec2 shade = far > 0.0 ? texture(uShade, luv).rg : vec2(0.502, 0.0);
  // Past the map's top and bottom the sea is the deep's shade (ROADMAP R214): the texture's edge row would go on there.
  shade.g = mix(shade.g, 1.0, clamp(max(-cellPos.y, cellPos.y - float(uMapSize.y)) / ${EDGE_FADE_CELLS.toFixed(1)}, 0.0, 1.0));
  vec3 seaFill = pal(0u) * mix(1.0, mix(${FAR_SEA_SHALLOW.toFixed(3)}, ${FAR_SEA_DEEP.toFixed(3)}, shade.g), far);

  vec3 col;
  // What a mode fades the land toward: the table's paper (R456, ADR-1383; a grey of 0.78 until then, which is the
  // printed sea's own lightness).
  const vec3 FADED_LAND = vec3(${[16, 8, 0].map((k) => (((FADED_LAND_HEX >> k) & 255) / 255).toFixed(4)).join(', ')});
  if (uMode == 5) {
    // Fallout (PLAN 6.3c): the political colours faded, and over them the fallout's colour by its
    // level's square root (light fallout, the plume's wide fringe, still seen), at sea too (a plume
    // falls where the wind takes it).
    col = water ? pal(0u) : mix(fid == 0u ? vec3(0.62, 0.62, 0.58) : pal(fid), FADED_LAND, ${FALLOUT_FADE.toFixed(3)});
    ivec2 fc = wrapCell(ivec2(floor(cellPos)));
    float fo = uFalloutSize.x > 1 && inMap(fc) ? texelFetch(uFallout, fc, 0).r : 0.0;
    col = mix(col, vec3(${FALLOUT_RGB}), ${FALLOUT_TINT.toFixed(3)} * sqrt(fo));
  } else if (uMode == 4) {
    // Air superiority (PLAN 5.7c): an air zone held hatched in its holder's colour, one contested
    // striped the other way. On a ground of no nation's colour (PLAN 5.10, the critic's R5-B1:
    // over the political colours faded, a nation's air over its own land was its colour on its
    // colour, Germany's grey on grey): the land a light neutral, the sea faded.
    // (On the printed sea, R456, the land a paper and the sea its own: the grey it was is the printed sea's lightness.)
    col = water ? pal(0u) : FADED_LAND;
    ivec2 ac = wrapCell(ivec2(floor(cellPos)));
    uint azone = inMap(ac) ? texelFetch(uAirZone, ac, 0).r : 0u;
    uint aholder = azone == 0u ? 0u : texelFetch(uAirHolder, ivec2(int(azone % 128u), int(azone / 128u)), 0).r;
    if (aholder == 65535u) {
      float band = step(0.5, fract((gl_FragCoord.x - gl_FragCoord.y) / (10.0 * uDpr)));
      col = mix(col, vec3(${AIR_CONTESTED_RGB}), ${AIR_HELD_TINT.toFixed(3)} * band);
    } else if (aholder != 0u) {
      float hatch = step(0.45, fract((gl_FragCoord.x + gl_FragCoord.y) / (8.0 * uDpr)));
      col = mix(col, pal(aholder), mix(${AIR_HELD_TINT.toFixed(3)}, 1.0, hatch));
    }
  } else if (water && uMode == 3) {
    // Sea control (PLAN 4.7a): a zone held is tinted with its holder's colour.
    ivec2 sc = wrapCell(ivec2(floor(cellPos)));
    uint zone = inMap(sc) ? texelFetch(uSeaZone, sc, 0).r : 0u;
    uint holder = zone == 0u ? 0u : texelFetch(uSeaHolder, ivec2(int(zone % 128u), int(zone / 128u)), 0).r;
    col = holder == 0u ? pal(0u) : mix(pal(0u), pal(holder), ${SEA_HELD_TINT.toFixed(3)});
  } else if (water) {
    col = uMode == 0 ? seaFill : pal(0u);
#ifdef GROUND
    // The sea floor at T2 and T3 (PLAN 4.7f): shallows lighter, the deep darker, by the ground's share.
    col *= mix(1.0, seaShadeAt(cellPos), uDetail);
    // The shore (ROADMAP R439): against the land the water pales to a wash, and a broken line of foam lies on the
    // beach. By the coast's own field, which is over nought only within a mask pixel of land (\`sureClamp\`): water
    // the mask says surely is the sea's colour, as it was. In the political mode alone: a mode's sea tells something.
    // (Close in, ROADMAP R515: the coast of the finer bits is a quarter as wide. The wash keeps to the mask's own, and the foam is as wide by theirs.)
    float soft = uShore > 0.0 ? own : fine;
    if (uMode == 0 && fineShare > 0.0 && max(fine, soft) > 0.02) {
      float wash = smoothstep(0.02, 0.42, max(fine, soft));
      // (On the printed sea, R456: a pale wash of its own colour; the navy's lighter colour by 1.25 went white on it.)
      col = mix(col, vec3(0.86, 0.92, 0.90), ${SHORE_WASH.toFixed(3)} * wash * uDetail);
      float broken = smoothstep(-0.15, 0.2, groundOctave(4, local).z + 0.5 * groundOctave(6, local).z);
      float foam = smoothstep(mix(0.3, 0.02, uShore), mix(0.44, 0.25, uShore), fine) * broken;
      col = mix(col, vec3(0.97, 0.98, 0.97), ${SHORE_FOAM.toFixed(3)} * foam * uDetail);
    }
#endif
  } else if (uMode == 3) {
    // The land faded, the sea told.
    col = mix(fid == 0u ? vec3(0.62, 0.62, 0.58) : pal(fid), FADED_LAND, ${SEA_LAND_FADE.toFixed(3)});
  } else if (uMode == 1) {
    // Terrain mode (ROADMAP R444): the colours of the sixteen cells about the place by the cubic B-spline the
    // borders use. The four nearest blended in straight lines creased along the lines through the cells' middles,
    // and a wood of a few cells was a stack of squares.
    vec2 tq = cellPos - 0.5;
    ivec2 t0 = ivec2(floor(tq)) - 1;
    vec2 tf = tq - floor(tq);
    vec2 tf2 = tf * tf;
    vec2 tf3 = tf2 * tf;
    vec2 tm = 1.0 - tf;
    vec4 wx = vec4(tm.x * tm.x * tm.x, 3.0 * tf3.x - 6.0 * tf2.x + 4.0, -3.0 * tf3.x + 3.0 * tf2.x + 3.0 * tf.x + 1.0, tf3.x) / 6.0;
    vec4 wy = vec4(tm.y * tm.y * tm.y, 3.0 * tf3.y - 6.0 * tf2.y + 4.0, -3.0 * tf3.y + 3.0 * tf2.y + 3.0 * tf.y + 1.0, tf3.y) / 6.0;
    col = vec3(0.0);
    for (int j = 0; j < 4; j++) {
      for (int i = 0; i < 4; i++) col += terrainCol(terrainAt(t0 + ivec2(i, j))) * (wx[i] * wy[j]);
    }
  } else if (uMode == 2) {
    uint pid = provinceAt(ivec2(floor(cellPos)));
    float u = texelFetch(uUnrest, ivec2(int(pid % 128u), int(pid / 128u)), 0).r;
    col = unrestCol(u);
  } else {
    col = fid == 0u ? vec3(0.62, 0.62, 0.58) : pal(fid);
    if (uMode == 0 && far > 0.0) {
      // The land's light, and the fill darker toward its border and its coast.
      float inland = n > 1 ? most - second : 1.0;
      float lit = 1.0 + ${FAR_RELIEF.toFixed(3)} * (shade.r * 2.0 - 1.004);
      col *= mix(1.0, lit * mix(${FAR_EDGE.toFixed(3)}, 1.0, smoothstep(0.0, ${FAR_EDGE_BAND.toFixed(3)}, inland)), far);
    }
  }

  // How much of the strongest's cells it occupies, by their weights, and whose the last of these is.
  float held = 0.0;
  uint heldOf = 0u;
  if (uMode == 0 && best != 0u) {
    for (int j = 0; j < uFour; j++) {
      uvec4 own = idsAt(uOwner, base + ivec2(0, j));
      vec4 o = same(j == 0 ? h0 : j == 1 ? h1 : j == 2 ? h2 : h3, best) * vec4(notEqual(own, uvec4(0u))) * (1.0 - same(own, best));
      held += wy[j] * dot(wx, o);
      if (dot(o, vec4(1.0)) > 0.0) heldOf = firstOf(own.wzyx, o.wzyx);
    }
  }

  // Occupation (controller ≠ rightful owner), smoothed with the same weights so the
  // hatched region has smooth edges and never leaks across the controller border.
  if (!water && uMode == 0 && held > 0.5 * most) {
    float stripe = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) / (7.0 * uDpr)));
#ifdef GROUND
    // With the ground of T2 and T3 the hatching gives way to it (PLAN 2.11f): the two stripes
    // close on the tint between them, by the ground's share, and a little of each is left.
    // (Of the fill, of which the ground keeps OCCUPIED_CAST on occupied land, PLAN 2.14d: so
    // that HATCH_AT_GROUND of the hatching is what is left in the picture.)
    stripe = mix(stripe, 0.5, uDetail * ${(1 - HATCH_AT_GROUND / OCCUPIED_CAST).toFixed(3)});
#endif
    col = mix(col * 0.72, mix(col, pal(heldOf), 0.35), stripe);
  }

  // The ground of T2 and T3 is the terrain's (PLAN 2.14d, ADR-90). Until then the ground was
  // the fill, lit and grained: Berlin was grey noise for being German, the Alps salmon pink for
  // being Swiss, Chad sky blue for being French. With the ground's share the fill gives way to
  // the colour of the terrain (the blend of the terrain mode), and stays as a cast on it: a
  // little everywhere, so that a view with no border in it still says whose the land is by
  // more than its tags; more towards a border, where the two fills meet as they always did;
  // and more on occupied land, which the tint tells apart (ADR-82). In the modes that colour
  // the land by something else (terrain, unrest) nothing changes.
#ifdef GROUND
  Ground here = Ground(vec3(0.0), vec3(0.0), 0.0);
  if (uDetail > 0.0 && !water) here = groundAt(uCenterCell, local);
  if (uDetail > 0.0 && !water && uMode == 0) {
    // How far inland: 0 on a border, 1 where no other id is within two cells.
    float inland = n > 1 ? most - second : 1.0;
    float fillShare = mix(${BORDER_CAST.toFixed(3)}, ${GROUND_CAST.toFixed(3)}, smoothstep(0.0, ${BORDER_BAND.toFixed(3)}, inland));
    float oshare = held / max(most, 1e-4);
    if (oshare > 0.5) {
      // Broad bands of the occupier's cast (ROADMAP R107), soft at their edges; between two, less of it.
      float along = fract((gl_FragCoord.x + gl_FragCoord.y) / (${OCCUPIED_BAND_PX.toFixed(1)} * uDpr));
      float soft = 1.5 / ${OCCUPIED_BAND_PX.toFixed(1)};
      float band = smoothstep(0.0, soft, along) * (1.0 - smoothstep(${OCCUPIED_BAND_DUTY.toFixed(3)}, ${OCCUPIED_BAND_DUTY.toFixed(3)} + soft, along));
      fillShare = max(fillShare, mix(${OCCUPIED_GAP_CAST.toFixed(3)}, ${OCCUPIED_BAND_CAST.toFixed(3)}, band));
    }
    col = mix(col, mix(here.colour, col, fillShare), uDetail);
    // Fields (ROADMAP R440b): from where a strip is some px wide, on the plains; four crops (the ground's green,
    // corn, a darker green, ploughed earth), each field a little of its own shade, a hedge's dark line between two.
    float fieldShare = uFields * uDetail * smoothstep(${FIELDS_FROM_PX.toFixed(1)}, ${FIELDS_FULL_PX.toFixed(1)}, uScale / uDpr);
    if (fieldShare > 0.0) {
      float farm = smoothstep(0.35, 0.75, here.farm) * fieldShare;
      if (farm > 0.0) {
        vec3 fd = fieldAt(local, uScale / uDpr);
        vec3 crop = fd.x < 0.34 ? col * (1.0 + 0.06 * fd.y)
          : fd.x < 0.6 ? mix(col, vec3(0.86, 0.80, 0.50), 0.24 + 0.08 * fd.y)
          : fd.x < 0.82 ? mix(col, vec3(0.36, 0.47, 0.25), 0.26 + 0.08 * fd.y)
          : mix(col, vec3(0.52, 0.41, 0.29), 0.22 + 0.06 * fd.y);
        crop *= 1.0 - ${FIELD_HEDGE.toFixed(2)} * (1.0 - smoothstep(0.4, 1.4, fd.z));
        col = mix(col, crop, farm);
      }
    }
    // The border as it was (ROADMAP R107): where the holder's own land ends and what it occupies begins, a dashed
    // dark line. Not at a front (the two strongest ids are then two holders, and the front has its own line).
    float ow = fwidth(oshare);
    if (ow > 0.0 && oshare > 0.02 && oshare < 0.98 && inland > 0.5) {
      float edge = 1.0 - smoothstep(${OLD_BORDER_PX.toFixed(2)} * uDpr - 0.5, ${OLD_BORDER_PX.toFixed(2)} * uDpr + 0.5, abs(oshare - 0.5) / ow);
      float dash = step(0.5, fract((gl_FragCoord.x - gl_FragCoord.y) / (2.0 * ${OLD_BORDER_DASH_PX.toFixed(1)} * uDpr)));
      col = mix(col, vec3(0.06, 0.06, 0.08), edge * dash * ${OLD_BORDER.toFixed(2)} * uDetail);
    }
  }
#endif

  // Hillshade (PLAN 2.8a, ADR-78): the fill is lit by the slope of the ground, the light from
  // the north-west. The height is smoothed over the 4×4 cells around by the cubic B-spline the
  // borders use, and its slope taken from the spline's own derivative: one sample a cell would
  // otherwise show every cell as a facet. Not warped: the ground is where it is.
  // Only in the program that draws the ground (GROUND): the pass of T0 and T1 is compiled
  // without it. (A branch on the share was not enough: with the texture's loop inside it, the
  // pass cost half as much again at T0, where the branch is never taken.)
#ifdef GROUND
  if (uDetail > 0.0 && !water) {
    vec2 e = local - 0.5;
    vec2 fe = floor(e);
    vec2 s = e - fe;
    vec2 s2 = s * s;
    vec2 s3 = s2 * s;
    vec2 oms = 1.0 - s;
    vec4 hx = vec4(oms.x * oms.x * oms.x, 3.0 * s3.x - 6.0 * s2.x + 4.0, -3.0 * s3.x + 3.0 * s2.x + 3.0 * s.x + 1.0, s3.x) / 6.0;
    vec4 hy = vec4(oms.y * oms.y * oms.y, 3.0 * s3.y - 6.0 * s2.y + 4.0, -3.0 * s3.y + 3.0 * s2.y + 3.0 * s.y + 1.0, s3.y) / 6.0;
    vec4 dhx = vec4(-0.5 * oms.x * oms.x, 1.5 * s2.x - 2.0 * s.x, -1.5 * s2.x + s.x + 0.5, 0.5 * s2.x);
    vec4 dhy = vec4(-0.5 * oms.y * oms.y, 1.5 * s2.y - 2.0 * s.y, -1.5 * s2.y + s.y + 0.5, 0.5 * s2.y);
    ivec2 hb = uCenterCell + ivec2(fe) - 1;
    vec2 rise = vec2(0.0); // metres to a cell, east and south
    for (int j = 0; j < 4; j++) {
      for (int i = 0; i < 4; i++) {
        rise += heightAt(hb + ivec2(i, j)) * vec2(dhx[i] * hy[j], hx[i] * dhy[j]);
      }
    }
    vec2 slope = rise * (uRelief / uCellM);

    // Ground texture (PLAN 2.8b). The data has one height in 20 km: the small relief and the
    // grain of the ground are noise, by the kind of ground of the cells around.
    vec3 ground = here.look;
    // Octaves by their wavelength on screen (CSS px): from 256 px down to the finest that is
    // drawn, 16 px at the far end of T2 and 2.5 px from 20 m/px in. So the nearer the camera,
    // the finer the ground; and an octave comes and goes by its weight, a function of the zoom.
    float sc = uScale / uDpr;
    float nearness = 1.0 - smoothstep(4.32, 8.23, log2(uCellM / sc)); // log2 of 20 and of 300 m/px
    float lmin = mix(16.0, 2.5, nearness);
    int k0 = max(0, int(floor(log2(sc / 256.0))));
    vec2 bump = vec2(0.0);
    float grain = 0.0;
    for (int n = 0; n < 10; n++) {
      int k = k0 + n;
      float lambda = sc / float(1 << k);
      if (lambda < lmin * 0.5) break;
      float w = smoothstep(lmin * 0.5, lmin, lambda) * (1.0 - smoothstep(128.0, 256.0, lambda));
      if (w <= 0.0) continue;
      vec3 o = groundOctave(k, local);
      // The broader a rise, the higher it stands: its slope counts for more, by the fourth root of its width.
      bump += o.xy * (w * pow(lambda / 16.0, 0.25));
      grain += o.z * w;
    }
    slope += bump * (uBump * ground.x);

    // The light: from the north-west (x grows east, y south), 41° above the horizon.
    const vec3 light = vec3(-0.5206, -0.5206, 0.6768);
    float lit = dot(normalize(vec3(-slope, 1.0)), light) / light.z - 1.0; // 0 on level ground
    // A soft limit, not a hard one: a slope is from 0.58 to 1.28 of its fill, and the steepest
    // run into the limit gently (a hard one made two tones of a mountainside).
    float shade = 1.0 + (lit > 0.0 ? 0.28 : 0.42) * tanh(lit * (lit > 0.0 ? 2.2 : 1.5));
    col *= mix(1.0, shade * (1.0 + ground.y * grain) * ground.z, uDetail);
  }
#endif

  float d = most - second;
  const vec3 INK = vec3(${MAP_INK_RGB.map((c) => c.toFixed(4)).join(', ')});
  bool cellCoast = best == 0u || secondId == 0u;
  // Borders between the two strongest ids (land–land only when the fine coast is drawn), constant
  // width in screen px. |∇d| ≤ 2√2 per cell (each axis' derivative weights sum to ≤ 1), so
  // pixels with d·uScale beyond (halfW + 1)·2√2 are surely off the border and skip the pass.
  // A front (ROADMAP R90a): the two are at war. Its glow reaches further than the line, so it is looked for further.
  float glowW = ${FRONT_GLOW_PX.toFixed(1)} * uDpr;
  bool front = false;
  if (uMode == 0 && !water && n > 1 && !cellCoast && best < ${FRONT_NATIONS}u && secondId < ${FRONT_NATIONS}u && d * uScale < (glowW + 1.0) * 2.83) {
    front = texelFetch(uWar, ivec2(int(secondId), int(best)), 0).r != 0u;
  }
  if (!water && n > 1 && !(uHasLand == 1 && cellCoast) && (front || d * uScale < (halfW + 1.0) * 2.83)) {
    // Distance to the iso-line d = 0 in device px: d / |∇d|, with ∇ per cell → per px (÷ uScale).
    mat4 s = mat4(same(h0, best) - same(h0, secondId), same(h1, best) - same(h1, secondId), same(h2, best) - same(h2, secondId), same(h3, best) - same(h3, secondId));
    vec2 gd = vec2(dot(dwx * s, wy), dot(wx * s, dwy));
    float pxDist = d * uScale / max(length(gd), 1e-6);
    // The printed map (R456, ADR-1383): a nation's border a fine ink line, finer than the coast's; a coast of the
    // cells' rule (a world with no land mask) the coast's ink line.
    float lineW = cellCoast ? halfW : max(0.38 * uDpr, halfW * 0.6);
    float a = (1.0 - smoothstep(lineW - 0.5, lineW + 0.5, pxDist)) * uBorderShare;
    col = mix(col, INK, a * (cellCoast ? 0.9 : 0.8));
    if (front) {
      // From the outside in (ROADMAP R99): the glow, the dark casing, the orange band, the core near white.
      float g = exp(-pxDist * pxDist / (glowW * glowW * 0.3));
      col = mix(col, vec3(${FRONT_GLOW_RGB.map((c) => c.toFixed(3)).join(', ')}), g * ${FRONT_GLOW.toFixed(2)});
      float caseW = ${FRONT_CASE_PX.toFixed(2)} * uDpr;
      col = mix(col, vec3(${FRONT_CASE_RGB.map((c) => c.toFixed(3)).join(', ')}), (1.0 - smoothstep(caseW - 0.5, caseW + 0.5, pxDist)) * ${FRONT_CASE.toFixed(2)});
      float bandW = ${FRONT_BAND_PX.toFixed(2)} * uDpr;
      col = mix(col, vec3(${FRONT_BAND_RGB.map((c) => c.toFixed(3)).join(', ')}), 1.0 - smoothstep(bandW - 0.5, bandW + 0.5, pxDist));
      float coreW = max(halfW, ${FRONT_CORE_PX.toFixed(2)} * uDpr);
      col = mix(col, vec3(${FRONT_CORE_RGB.map((c) => c.toFixed(3)).join(', ')}), 1.0 - smoothstep(coreW - 0.5, coreW + 0.5, pxDist));
    }
  }
  // Fine coast line on the land side.
  if (uHasLand == 1 && !water) {
    // Each coast has its line, by its share; then the pixel is land by as much as the two say.
    float a = coarseLand ? (1.0 - smoothstep(cw - 0.5, cw + 0.5, coastPx)) * (1.0 - fineShare) : 0.0;
    if (fineLand) a += (1.0 - smoothstep(cw - 0.5, cw + 0.5, depth)) * fineShare;
    col = mix(col, INK, min(1.0, a) * 0.9);
    if (fineShare > 0.0) col = mix(uMode == 0 ? seaFill : pal(0u), col, landShare);
  }
  outColor = vec4(col, 1.0);
}
`;

/** The pass with the ground of T2 and T3 in it (PLAN 2.8): the same source, compiled with GROUND. */
export const MAP_FS_GROUND = MAP_FS.replace('#version 300 es\n', '#version 300 es\n#define GROUND\n');

/**
 * The diorama's models and materials (ADR-1265, ADR-1266): the GLBs `tools/diorama/build_assets.py` writes, loaded
 * once, and the nations' flags drawn for the balls' skins. A GLB's materials are flat colours with names; the
 * page gives each piece its own by its kind: a ball and the flagpole are drawn as a cartoon (a toon ramp, a
 * dark line round each part), the country as country (`nature.ts`).
 */
import {
  CanvasTexture, ClampToEdgeWrapping, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial, MeshToonMaterial, NearestFilter,
  RedFormat, SRGBColorSpace, type AnimationClip, type Group, type Material, type Mesh, type MeshStandardMaterial, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import presetsJson from '../../../data/flags/presets.json' with { type: 'json' };
import flagsJson from '../../../data/scenarios/1938/flags.json' with { type: 'json' };
import nationsJson from '../../../data/scenarios/1938/nations.json' with { type: 'json' };
import { rasterizeFlag, type FlagPresets, type FlagSpec } from '../../shared/flags';
import manifestJson from './models/manifest.json' with { type: 'json' };
import { sceneryMaterial, treeMaterial } from './nature';
import type { BallModel } from './rules';

// One literal URL a file: the bundler takes each for an asset of the page.
const URLS = {
  infantry: new URL('./models/infantry.glb', import.meta.url).href,
  grenadier: new URL('./models/grenadier.glb', import.meta.url).href,
  armour: new URL('./models/armour.glb', import.meta.url).href,
  artillery: new URL('./models/artillery.glb', import.meta.url).href,
  flak: new URL('./models/flak.glb', import.meta.url).href,
  plane: new URL('./models/plane.glb', import.meta.url).href,
  oak: new URL('./models/oak.glb', import.meta.url).href,
  pine: new URL('./models/pine.glb', import.meta.url).href,
  birch: new URL('./models/birch.glb', import.meta.url).href,
  bush: new URL('./models/bush.glb', import.meta.url).href,
  palm: new URL('./models/palm.glb', import.meta.url).href,
  tuft: new URL('./models/tuft.glb', import.meta.url).href,
  flower: new URL('./models/flower.glb', import.meta.url).href,
  flagpole: new URL('./models/flagpole.glb', import.meta.url).href,
  cloud: new URL('./models/cloud.glb', import.meta.url).href,
  'house-red': new URL('./models/house-red.glb', import.meta.url).href,
  'house-dark': new URL('./models/house-dark.glb', import.meta.url).href,
  'house-thatch': new URL('./models/house-thatch.glb', import.meta.url).href,
  'town-red': new URL('./models/town-red.glb', import.meta.url).href,
  'town-slate': new URL('./models/town-slate.glb', import.meta.url).href,
  church: new URL('./models/church.glb', import.meta.url).href,
  mill: new URL('./models/mill.glb', import.meta.url).href,
  bridge: new URL('./models/bridge.glb', import.meta.url).href,
  barge: new URL('./models/barge.glb', import.meta.url).href,
  destroyer: new URL('./models/destroyer.glb', import.meta.url).href,
  'cruiser-light': new URL('./models/cruiser-light.glb', import.meta.url).href,
  'cruiser-heavy': new URL('./models/cruiser-heavy.glb', import.meta.url).href,
  battleship: new URL('./models/battleship.glb', import.meta.url).href,
  carrier: new URL('./models/carrier.glb', import.meta.url).href,
  submarine: new URL('./models/submarine.glb', import.meta.url).href,
  transport: new URL('./models/transport.glb', import.meta.url).href,
  rock: new URL('./models/rock.glb', import.meta.url).href,
  stook: new URL('./models/stook.glb', import.meta.url).href,
} as const;
export type ModelName = keyof typeof URLS;

/** The heroes' own models (ADR-1336): each fetched only for a battle that has its hero. */
const HERO_URLS: Readonly<Record<string, string>> = {
  'hero-maus': new URL('./models/hero-maus.glb', import.meta.url).href,
  'hero-o-i': new URL('./models/hero-o-i.glb', import.meta.url).href,
  'hero-t28': new URL('./models/hero-t28.glb', import.meta.url).href,
  'hero-t42': new URL('./models/hero-t42.glb', import.meta.url).href,
  'hero-tog2': new URL('./models/hero-tog2.glb', import.meta.url).href,
  'hero-char2c': new URL('./models/hero-char2c.glb', import.meta.url).href,
  'hero-p100': new URL('./models/hero-p100.glb', import.meta.url).href,
  'hero-bismarck': new URL('./models/hero-bismarck.glb', import.meta.url).href,
  'hero-yamato': new URL('./models/hero-yamato.glb', import.meta.url).href,
  'hero-iowa': new URL('./models/hero-iowa.glb', import.meta.url).href,
  'hero-sovetsky-soyuz': new URL('./models/hero-sovetsky-soyuz.glb', import.meta.url).href,
  'hero-hood': new URL('./models/hero-hood.glb', import.meta.url).href,
  'hero-richelieu': new URL('./models/hero-richelieu.glb', import.meta.url).href,
  'hero-roma': new URL('./models/hero-roma.glb', import.meta.url).href,
};
export const HERO_MODELS: readonly string[] = Object.keys(HERO_URLS);

/** The arms of 1805 and 1848 (ROADMAP R560): fetched only for a battle of that time. */
const POWDER_URLS: Readonly<Record<string, string>> = {
  'line-foot': new URL('./models/line-foot.glb', import.meta.url).href,
  'line-foot-bicorne': new URL('./models/line-foot-bicorne.glb', import.meta.url).href,
  'line-foot-spiked': new URL('./models/line-foot-spiked.glb', import.meta.url).href,
  'line-foot-crested': new URL('./models/line-foot-crested.glb', import.meta.url).href,
  'line-foot-fez': new URL('./models/line-foot-fez.glb', import.meta.url).href,
  'line-foot-cap': new URL('./models/line-foot-cap.glb', import.meta.url).href,
  militia: new URL('./models/militia.glb', import.meta.url).href,
  mountaineer: new URL('./models/mountaineer.glb', import.meta.url).href,
  cavalry: new URL('./models/cavalry.glb', import.meta.url).href,
  'field-gun': new URL('./models/field-gun.glb', import.meta.url).href,
};
export const POWDER_MODELS: readonly string[] = Object.keys(POWDER_URLS);

/** The ships of 1805 and 1848 (ROADMAP R560): fetched only for a battle at sea of that time. */
const SAIL_URLS: Readonly<Record<string, string>> = {
  'ship-of-the-line': new URL('./models/ship-of-the-line.glb', import.meta.url).href,
  frigate: new URL('./models/frigate.glb', import.meta.url).href,
  'steam-frigate': new URL('./models/steam-frigate.glb', import.meta.url).href,
  corvette: new URL('./models/corvette.glb', import.meta.url).href,
  troopship: new URL('./models/troopship.glb', import.meta.url).href,
  ironclad: new URL('./models/ironclad.glb', import.meta.url).href,
};
export const SAIL_MODELS: readonly string[] = Object.keys(SAIL_URLS);

/** What `manifest.json` tells of a piece. */
export interface ModelInfo {
  kind: 'ball' | 'prop' | 'tree' | 'tuft' | 'scenery' | 'ship';
  /** Seconds a clip, by name. */
  clips: Readonly<Record<string, number>>;
  /** A ball: its radius, the height of its middle and of its top, the band of its height the flag is laid over, the most its face tips up (degrees). */
  radius?: number;
  centre?: number;
  top?: number;
  flag?: readonly [number, number];
  faceMax?: number;
  /** A tree, a tuft of grass, a flower: how high it stands. */
  height?: number;
  /** A ship (ADR-1293): how long it is, and how many gun houses the page lays on a target (`Turret1`…). Its ball's radius, middle, top and flag are a ball's. */
  length?: number;
  turrets?: number;
  /** The flagpole's cloth: across and high. */
  cloth?: readonly [number, number];
}

export interface Model {
  name: ModelName;
  scene: Group;
  clips: AnimationClip[];
  info: ModelInfo;
}

export type Models = Readonly<Record<ModelName, Model>>;

/** What stands for a ball of the time of powder whose own model was not asked for at the load. */
const INSTEAD: Readonly<Record<string, ModelName>> = { foot: 'infantry', horse: 'infantry', fieldGun: 'artillery' };

/** The model named `look`: one of the page's own, or a hero's or an old arm's that was asked for at the load; that of its kind where it was not. */
export function lookOf(models: Models, look: string, kind: BallModel | ModelName): Model {
  return (models as Readonly<Record<string, Model | undefined>>)[look] ?? models[INSTEAD[kind] ?? (kind as ModelName)];
}

const MANIFEST = manifestJson as unknown as { fps: number; models: Record<string, ModelInfo> };

/**
 * The toon ramp: what of the sun a face takes by how it is turned to it. Sixteen steps from turned away (left)
 * to full on: nothing, a half tone on the turn, all of it. The sky's light is added to each.
 */
const RAMP = new DataTexture(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 100, 150, 150, 150, 255, 255, 255, 255]), 16, 1, RedFormat);
RAMP.minFilter = NearestFilter;
RAMP.magFilter = NearestFilter;
RAMP.generateMipmaps = false;
RAMP.needsUpdate = true;

/** Materials drawn as they are, with no light: the dark line round a part, the white of an eye. */
const UNLIT: ReadonlySet<string> = new Set(['Outline']);
/** Lit, and bright in the shade too; canvas lets the light through. */
const GLOW: Readonly<Record<string, number>> = { Eye: 0.35, Sail: 0.25, Furled: 0.15 };

const made = new Map<string, Material>();

/** The page's material for a GLB's: one a name, shared by every piece. */
export function toon(src: Material): Material {
  const had = made.get(src.name);
  if (had) return had;
  const color = (src as MeshStandardMaterial).color ?? new Color(1, 1, 1);
  let m: Material;
  if (UNLIT.has(src.name)) m = new MeshBasicMaterial({ color });
  else {
    const t = new MeshToonMaterial({ color, gradientMap: RAMP, side: src.side });
    const glow = GLOW[src.name];
    if (glow !== undefined) {
      t.emissive = color.clone();
      t.emissiveIntensity = glow;
    }
    m = t;
  }
  m.name = src.name;
  made.set(src.name, m);
  return m;
}

export const isMesh = (o: Object3D): o is Mesh => (o as Mesh).isMesh === true;

/** The country's material for a GLB's, by the piece's kind: one a name, shared. */
function country(kind: ModelInfo['kind'], src: MeshStandardMaterial, shaded: boolean): Material {
  const key = `${kind}:${src.name}`;
  const had = made.get(key);
  if (had) return had;
  let m: Material;
  if (kind === 'tree') m = treeMaterial(src.color, shaded, src.name);
  else if (kind === 'scenery') m = sceneryMaterial(src.color, src.name);
  else m = new MeshLambertMaterial({ color: src.color, vertexColors: shaded });
  m.name = src.name;
  made.set(key, m);
  return m;
}

/** Gives each mesh of a piece the page's material for it, and says what casts a shadow and what takes one. */
function dress(name: string, scene: Group, info: ModelInfo): void {
  const cartoon = info.kind === 'ball' || info.kind === 'ship' || name === 'flagpole';
  scene.traverse((o) => {
    if (!isMesh(o)) return;
    const src = o.material as MeshStandardMaterial;
    if (cartoon) {
      o.material = toon(src);
      const line = src.name === 'Outline';
      o.castShadow = !line;
      o.receiveShadow = !line && src.name !== 'Eye';
      return;
    }
    // A tuft of grass and a flower keep the GLB's own: the land gives each ring of them its material (`landView.ts`).
    if (info.kind === 'tuft') return;
    o.material = country(info.kind, src, o.geometry.hasAttribute('color'));
    // The ground takes shadows and casts none (a hill's own would crawl on it); grass and a cloud cast none.
    o.castShadow = name !== 'cloud';
    o.receiveShadow = name !== 'cloud';
  });
}

/** The page's models, and of the heroes' own and the old arms' those named in `more` (others are not fetched). */
export async function loadModels(more: readonly string[] = []): Promise<Models> {
  const loader = new GLTFLoader();
  const own = { ...HERO_URLS, ...POWDER_URLS, ...SAIL_URLS };
  const urls: Readonly<Record<string, string>> = { ...URLS, ...Object.fromEntries(more.filter((h) => h in own).map((h) => [h, own[h]!])) };
  const names = Object.keys(urls) as ModelName[];
  const loaded = await Promise.all(names.map((n) => loader.loadAsync(urls[n]!)));
  const out = {} as Record<ModelName, Model>;
  names.forEach((name, i) => {
    const gltf = loaded[i]!;
    const info = MANIFEST.models[name];
    if (!info) throw new Error(`no ${name} in the models' manifest`);
    dress(name, gltf.scene, info);
    out[name] = { name, scene: gltf.scene, clips: gltf.animations, info };
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Flags: the game's own (`data/scenarios/1938/flags.json`), drawn by its rasteriser
// ---------------------------------------------------------------------------------------------------

const FLAGS = flagsJson.flags as unknown as Readonly<Record<string, FlagSpec>>;
const PRESETS = presetsJson.presets as unknown as FlagPresets;
const FLAG_W = 384;
const FLAG_H = 256;

interface NationRow {
  tag: string;
  color: string;
  capital?: { name: string };
}
const NATIONS = nationsJson.nations as unknown as readonly NationRow[];

/** The flags a battle of the game brought with it: of nations founded there, by the tag the game gave them. */
const BROUGHT: Record<string, FlagSpec> = {};
/** A flag the game gave for `tag`. One of 1938's own stays, but in a battle of another world (`over`): what flies there is the game's to say. */
export function bringFlag(tag: string, flag: FlagSpec, over = false): void {
  if (over || FLAGS[tag] === undefined) BROUGHT[tag] = flag;
}
/** A flag drawn in the game for `tag` (`w` by `h` pixels, 0xRRGGBB): it flies in place of any other, each pixel a block. */
export function bringPixels(tag: string, pixels: Uint32Array, w: number, h: number): void {
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const image = new ImageData(w, h);
  for (let i = 0; i < pixels.length; i++) image.data.set([(pixels[i]! >> 16) & 255, (pixels[i]! >> 8) & 255, pixels[i]! & 255, 255], i * 4);
  small.getContext('2d')!.putImageData(image, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = FLAG_W;
  canvas.height = FLAG_H;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, FLAG_W, FLAG_H);
  canvases.set(tag, canvas);
  DRAWN.add(tag);
}
/** `tag` flies the flag of `as` (an identity taken in the game), where there is one here. */
export function bringIdentity(tag: string, as: string): void {
  const spec = FLAGS[as];
  if (spec) BROUGHT[tag] = spec;
}
const DRAWN = new Set<string>();
export const hasFlag = (tag: string): boolean => DRAWN.has(tag) || (BROUGHT[tag] ?? FLAGS[tag]) !== undefined;
/** The capitals of another time's nations, once a battle brought them. */
const CAPITALS = new Map<string, string>();
/**
 * The nations of another time than 1938, for a battle of the page's own in it (ROADMAP R560): their flags (a tag has one in all the
 * game's tables) and their capitals, fetched only here. Their tags.
 */
export async function bringNations(world: '1805' | '1848'): Promise<string[]> {
  const [older, latest, nations] = await Promise.all([
    import('../../../data/scenarios/1848/flags.json'),
    import('../../../data/scenarios/1805/flags.json'),
    world === '1805' ? import('../../../data/scenarios/1805/nations.json') : import('../../../data/scenarios/1848/nations.json'),
  ]);
  for (const file of [older, latest]) for (const [tag, flag] of Object.entries(file.default.flags)) bringFlag(tag, flag as unknown as FlagSpec, true);
  const rows = nations.default.nations as unknown as readonly NationRow[];
  for (const n of rows) if (n.capital) CAPITALS.set(n.tag, n.capital.name);
  return rows.map((n) => n.tag);
}
export const capitalOf = (tag: string): string => CAPITALS.get(tag) ?? NATIONS.find((n) => n.tag === tag)?.capital?.name ?? tag;
export const colourOf = (tag: string): string => NATIONS.find((n) => n.tag === tag)?.color ?? '#888888';

const canvases = new Map<string, HTMLCanvasElement>();

/** The flag of `tag`, 384 by 256, filled edge to edge. */
export function flagCanvas(tag: string): HTMLCanvasElement {
  const had = canvases.get(tag);
  if (had) return had;
  const spec = BROUGHT[tag] ?? FLAGS[tag];
  if (!spec) throw new Error(`no flag for ${tag}`);
  const rgba = new Uint8Array(FLAG_W * FLAG_H * 4);
  rasterizeFlag({ ...spec, aspect: FLAG_W / FLAG_H }, PRESETS, rgba, FLAG_W, 0, 0, FLAG_W, FLAG_H);
  const canvas = document.createElement('canvas');
  canvas.width = FLAG_W;
  canvas.height = FLAG_H;
  const image = new ImageData(FLAG_W, FLAG_H);
  image.data.set(rgba);
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  canvases.set(tag, canvas);
  return canvas;
}

/** A texture of a canvas as a GLB's are laid: its first row at v = 0. */
export function canvasTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.flipY = false;
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  return t;
}

const skins = new Map<string, MeshToonMaterial>();

/**
 * The skin of a ball of `tag`: its flag over the band `[v0, v1]` of the ball's height that shows (from the
 * ball's foot at 0 to its crown at 1), so that the flag is whole below a helmet's brim, as the game draws it.
 */
export function flagSkin(tag: string, band: readonly [number, number]): MeshToonMaterial {
  const key = `${tag}:${band[0]}:${band[1]}`;
  const had = skins.get(key);
  if (had) return had;
  const map = canvasTexture(flagCanvas(tag));
  // A GLB's v runs down from the crown: the band's top is at 1 − v1.
  const span = band[1] - band[0];
  map.repeat.set(1, 1 / span);
  map.offset.set(0, -(1 - band[1]) / span);
  const m = new MeshToonMaterial({ map, gradientMap: RAMP });
  m.name = 'Flag';
  skins.set(key, m);
  return m;
}

/** A flat cloth's material of `tag`'s flag, seen from both sides. */
export function clothOf(tag: string, side: MeshToonMaterial['side']): MeshToonMaterial {
  const m = new MeshToonMaterial({ map: canvasTexture(flagCanvas(tag)), gradientMap: RAMP, side });
  m.name = 'Cloth';
  return m;
}

/** A toon material of one colour, for what the page makes itself. */
export function toonOf(color: number | string, glow = 0): MeshToonMaterial {
  const m = new MeshToonMaterial({ color, gradientMap: RAMP });
  if (glow > 0) {
    m.emissive = new Color(color);
    m.emissiveIntensity = glow;
  }
  return m;
}

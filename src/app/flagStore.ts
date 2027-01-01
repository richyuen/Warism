/**
 * Nation flags in the app (PLAN 1.37b): a nation's custom pixel flag if it has one, else the
 * flag of its tag in its scenario's nation table (data/scenarios/1938/flags.json, rasterized to
 * 36×24), else a flag made from its id and colour (`foundedFlag`: the nations founded in a game,
 * PLAN 2.15c, and those of a scenario without a table, PLAN 2.16b). Cached as canvases (map
 * overlay) and data URLs (panels).
 */
import presetsJson from '../../data/flags/presets.json' with { type: 'json' };
import flagsJson from '../../data/scenarios/1938/flags.json' with { type: 'json' };
import flags1938h from '../../data/scenarios/1938h/flags.json' with { type: 'json' };
import flags1848 from '../../data/scenarios/1848/flags.json' with { type: 'json' };
import flags1805 from '../../data/scenarios/1805/flags.json' with { type: 'json' };
import type { FlagPresets, FlagSpec } from '../shared/flags';
import { FLAG_H, FLAG_W, foundedFlag, specToPixels } from '../shared/flagPixels';
import { decodeRunsU32 } from '../shared/mapImport';
import { drawBall2d } from '../render/units/ball2d';

// 1938's flags, the historical track's (R62i4: its own nations' and the identities it gives), 1848's and 1805's, by tag: a tag has one flag in all of them.
const SPECS = { ...flagsJson.flags, ...flags1938h.flags, ...flags1848.flags, ...flags1805.flags } as unknown as Record<string, FlagSpec>;
const PRESETS = presetsJson.presets as unknown as FlagPresets;
/** What a cached flag was made from: a painted flag, the scenario's, or (0 and up) a colour. */
const CUSTOM = -1;
const SCENARIO = -2;
/** The side of a photograph's ball, px: shown at half and less (R461). */
const PHOTO_PX = 128;
/** The colour of a nation the view has no row of yet. */
const UNKNOWN = 0x888888;

function canvasOfPixels(px: Uint32Array): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FLAG_W;
  c.height = FLAG_H;
  const img = new ImageData(FLAG_W, FLAG_H);
  for (let i = 0; i < px.length; i++) img.data.set([(px[i]! >> 16) & 255, (px[i]! >> 8) & 255, px[i]! & 255, 255], i * 4);
  c.getContext('2d')!.putImageData(img, 0, 0);
  return c;
}

/** The flag of `tag` in the scenarios' tables as its layers: for the diorama's page, which has 1938's alone (ROADMAP R560). */
export const flagSpecOf = (tag: string): FlagSpec | undefined => SPECS[tag];

/** The flag of `tag` in the scenarios' tables, with no game running (the title's countryballs, R287); null for a tag with none. */
export function tagFlagCanvas(tag: string): HTMLCanvasElement | null {
  const spec = SPECS[tag];
  return spec ? canvasOfPixels(specToPixels(spec, PRESETS)) : null;
}

export class FlagStore {
  private custom = new Map<number, Uint32Array>();
  /** The identities taken on the historical track (R62i4): the tag whose flag a nation flies instead of its table's. */
  private identities = new Map<number, string>();
  private pixels = new Map<number, Uint32Array>();
  private madeFrom = new Map<number, number>();
  private canvases = new Map<number, HTMLCanvasElement>();
  private urls = new Map<number, string>();
  private photos = new Map<number, string>();
  /** Bumped when custom flags change (UI re-renders). */
  version = 0;

  /**
   * `colorOf`: the nation's colour, once known. `foundedOf`: whether the nation was founded in
   * the game, so that one on the id of a scenario nation does not fly that nation's flag.
   * `tagOf`: the nation's tag in its scenario's table (`ScenarioInfo.nationTags`), if it has one.
   */
  constructor(
    private readonly colorOf: (id: number) => number | undefined,
    private readonly foundedOf: (id: number) => boolean,
    private readonly tagOf: (id: number) => string | undefined,
  ) {}

  setCustom(custom: [number, number[]][], identities: [number, string][] = []): void {
    this.identities = new Map(identities);
    this.custom = new Map();
    for (const [n, runs] of custom) {
      const px = decodeRunsU32(runs, FLAG_W * FLAG_H);
      if (px) this.custom.set(n, px);
    }
    this.pixels.clear();
    this.madeFrom.clear();
    this.canvases.clear();
    this.urls.clear();
    this.photos.clear();
    this.version++;
  }

  /** The 36×24 pixels of nation `id`'s flag (a copy is safe to edit). */
  pixelsOf(id: number): Uint32Array {
    const custom = this.custom.get(id);
    const tag = this.foundedOf(id) ? undefined : (this.identities.get(id) ?? this.tagOf(id));
    const spec = tag ? SPECS[tag] : undefined;
    const colour = (this.colorOf(id) ?? UNKNOWN) & 0xffffff;
    // A made flag follows the nation's colour and whether it was founded: a flag asked for
    // before the first snapshot was kept in grey for the rest of the game (PLAN 2.15c).
    const from = custom ? CUSTOM : spec ? SCENARIO : colour;
    let px = this.pixels.get(id);
    if (!px || this.madeFrom.get(id) !== from) {
      px = custom ?? specToPixels(spec ?? foundedFlag(id, colour), PRESETS);
      this.pixels.set(id, px);
      this.madeFrom.set(id, from);
      this.canvases.delete(id);
      this.urls.delete(id);
      this.photos.delete(id);
    }
    return px;
  }

  canvasOf(id: number): HTMLCanvasElement {
    const px = this.pixelsOf(id); // first: it drops the canvas of a flag that has changed
    let c = this.canvases.get(id);
    if (!c) {
      c = canvasOfPixels(px);
      this.canvases.set(id, c);
    }
    return c;
  }

  /**
   * The nation's countryball as it sits for its photograph (ROADMAP R461, ADR-1388): the ball the map draws
   * (`drawBall2d`), of the flag it flies now, on nothing, `PHOTO_PX` square.
   */
  photoOf(id: number): string {
    const flag = this.canvasOf(id);
    let u = this.photos.get(id);
    if (!u) {
      const c = document.createElement('canvas');
      c.width = c.height = PHOTO_PX;
      const [r, g, b] = flag.getContext('2d')!.getImageData(0, 0, 1, 1).data;
      drawBall2d(c.getContext('2d')!, PHOTO_PX / 2, PHOTO_PX / 2, PHOTO_PX * 0.44, { flag, tint: `rgb(${r}, ${g}, ${b})`, look: -1, prop: 'none' });
      u = c.toDataURL();
      this.photos.set(id, u);
    }
    return u;
  }

  urlOf(id: number): string {
    const c = this.canvasOf(id);
    let u = this.urls.get(id);
    if (!u) {
      u = c.toDataURL();
      this.urls.set(id, u);
    }
    return u;
  }
}

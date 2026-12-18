/**
 * The heroes' own models (ROADMAP R412, R413; ADR-1336): each hero that names a model has its GLB beside the
 * page's, with what the page reads of a ball (its nodes, its six clips) or of a ship, and is fetched by name.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import heroesJson from '../../data/units/heroes.json' with { type: 'json' };
import { formationOf } from '../../src/app/diorama/forces';
import manifestJson from '../../src/app/diorama/models/manifest.json' with { type: 'json' };
import { FOOTPRINT, HERO_FOOTPRINT, HERO_LOOK, HERO_UNITS, unitRule } from '../../src/app/diorama/rules';

const MODELS = resolve(import.meta.dirname, '../../src/app/diorama/models');
const manifest = manifestJson as unknown as { models: Record<string, { kind: string; radius?: number; centre?: number; top?: number; clips: Record<string, number>; hull?: [number, number] }> };

/** What a GLB says of itself: its nodes by name (with each one's parent) and its clips. */
function glbOf(name: string): { parent: Map<string, string>; clips: string[] } {
  const file = readFileSync(resolve(MODELS, `${name}.glb`));
  expect(file.readUInt32LE(0), `${name}.glb is a GLB`).toBe(0x46546c67);
  const length = file.readUInt32LE(12);
  const j = JSON.parse(file.subarray(20, 20 + length).toString('utf8')) as { nodes: { name?: string; children?: number[] }[]; animations?: { name: string }[] };
  const parent = new Map<string, string>();
  for (const n of j.nodes) parent.set(n.name ?? '', parent.get(n.name ?? '') ?? '');
  for (const n of j.nodes) for (const c of n.children ?? []) parent.set(j.nodes[c]!.name ?? '', n.name ?? '');
  return { parent, clips: (j.animations ?? []).map((a) => a.name).sort() };
}

describe('the land heroes\' own models (ROADMAP R412)', () => {
  it('the heroes that fight on land are the data\'s, and a hero by itself is a formation of one', () => {
    expect(HERO_UNITS).toEqual(heroesJson.types.filter((u) => u.domain === 'land').map((u) => u.id));
    for (const id of HERO_UNITS) {
      const f = formationOf(id, 1);
      expect(f.elements).toEqual([{ unit: id, strength: 1 }]);
    }
    for (const id of Object.keys(HERO_LOOK)) expect(HERO_UNITS).toContain(id);
  });

  for (const [unit, look] of Object.entries(HERO_LOOK)) {
    it(`${unit} is drawn as ${look}: a ball's nodes and clips in a hull of its own`, () => {
      const rule = unitRule(unit);
      expect(rule.look).toBe(look);
      expect(rule.model).toBe('armour');
      expect(rule.radius).toBe(HERO_FOOTPRINT);
      expect(HERO_FOOTPRINT).toBeGreaterThan(FOOTPRINT.armour);
      const info = manifest.models[look]!;
      expect(info, `${look} in the manifest`).toBeDefined();
      expect(info.kind).toBe('ball');
      // The crew's ball is a tank's ball, so that the map hands over at one ball's width (ROADMAP R395).
      expect(info.radius).toBe(manifest.models['armour']!.radius);
      expect(Object.keys(info.clips).sort()).toEqual(['Cheer', 'Die', 'Fire', 'Hit', 'Idle', 'March']);
      // Its hull is longer than an ordinary tank is, and within the room it is given.
      expect(info.hull![1]).toBeGreaterThan(2 * 2.05 * 0.3);
      expect(Math.hypot(info.hull![0], info.hull![1]) / 2).toBeLessThan(HERO_FOOTPRINT * 1.4);
      expect(existsSync(resolve(MODELS, `${look}.glb`))).toBe(true);
      const glb = glbOf(look);
      expect(glb.clips).toEqual(['Cheer', 'Die', 'Fire', 'Hit', 'Idle', 'March']);
      for (const node of ['Rig', 'Ball', 'Body', 'Head', 'Face', 'EyeL', 'EyeR', 'BrowL', 'BrowR', 'DeadL', 'DeadR', 'Plaster1', 'Plaster2', 'Hull', 'Barrel', 'Muzzle']) expect(glb.parent.has(node), `${look}.glb has ${node}`).toBe(true);
      expect(glb.parent.get('Muzzle')).toBe('Barrel');
      // A turret is the page's to turn, its piece the clips' to move.
      if (glb.parent.has('Turret')) {
        expect(glb.parent.get('House')).toBe('Turret');
        expect(glb.parent.get('Barrel')).toBe('House');
        expect(glb.parent.get('Turret')).toBe('Rig');
      }
      // The page fetches it by its name.
      expect(readFileSync(resolve(MODELS, '../assets.ts'), 'utf8')).toContain(`'${look}': new URL('./models/${look}.glb', import.meta.url).href`);
    });
  }

  it('an ordinary tank is drawn as it was', () => {
    expect(unitRule('tank_light').look).toBe('armour');
    expect(unitRule('tank_light').radius).toBe(FOOTPRINT.armour);
    expect(unitRule('infantry').look).toBe('infantry');
  });
});

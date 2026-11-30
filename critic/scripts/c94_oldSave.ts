// Critic run 94 (new): saves of run 91's build on HEAD. The replay's yearly starts of run 91 (another timeline's hash) and the
// plain 20-year save: do they load, step 10 days without a throw, and what becomes of the track?
// Usage: npx tsx critic/scripts/c94_oldSave.ts
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
const assets = loadAssets1938(SIZE_1938.w);
for (const y of [1939, 1942, 1944, 1951, 1968]) {
  const s = new Sim({ scenario: '1938h', seed: SEED_1938H, assets });
  try {
    s.load(new Uint8Array(gunzipSync(readFileSync(`critic/c91_starts/${y}.sav`))));
    const before = { tick: s.tick, ended: s.world.track?.ended ?? null };
    const ev: number[] = [];
    s.step(1, (w) => { for (let i = 0; i < w.out.events.length; i += 6) ev.push(w.out.events[i + 1] ?? -1); w.out.events.length = 0; w.out.fires.length = 0; });
    const after1 = s.world.track?.ended ?? null;
    s.step(239, (w) => { w.out.events.length = 0; w.out.fires.length = 0; });
    console.log(`replay ${y}: tick ${before.tick}, track ended before ${before.ended}, after an hour ${after1}, after ten days ${s.world.track?.ended ?? null}; wars ${s.world.wars.list.length}; hash ${s.hash().toString(16)}`);
  } catch (e) { console.log(`replay ${y}: THROWS ${String(e).slice(0, 200)}`); }
}
for (const f of ['critic/c91_seed7019_y20.bin', 'critic/c89_seed7019_y20.bin', 'critic/c79_seed7019_y20.bin']) {
  const s = new Sim({ scenario: '1938', seed: 7019, assets });
  try { s.load(new Uint8Array(readFileSync(f))); const t = s.tick; s.step(240, (w) => { w.out.events.length = 0; w.out.fires.length = 0; }); console.log(`${f}: tick ${t} -> ${s.tick}, hash ${s.hash().toString(16)}`); } catch (e) { console.log(`${f}: THROWS ${String(e).slice(0, 200)}`); }
}
console.log('done:');

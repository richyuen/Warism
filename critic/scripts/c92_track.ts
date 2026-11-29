// Critic run 92 (new): the historical track's checker (tests/helpers/historyTrack.ts, rules skip ... saved) on a seed of
// mine, to the track's end (or HOURS). The builder ran seeds 1938, 1 to 5 (and 6 to 13, 37701, 38701 for the census).
// Usage: npx tsx critic/scripts/c92_track.ts <seed> [hours]
import { historyTrack } from '../../tests/helpers/historyTrack';
const seed = Number(process.argv[2]);
const hours = process.argv[3] ? Number(process.argv[3]) : Infinity;
const t = performance.now();
const r = historyTrack(seed, hours);
for (const l of r.lines) console.log(l);
console.log(`seed ${seed}: ${r.lines.length} broken, end hour ${r.end}, skipped ${r.skipped.length}, hash ${r.sim.hash?.().toString(16)}, ${Math.round((performance.now() - t) / 1000)} s`);
console.log('done:');

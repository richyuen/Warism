/**
 * Critic run 98 (naval; R348): sea battles of the diorama fought out by both AIs, headless, on many seeds and pairs: how each ends (a side
 * sunk or gone, both broken off, the time limit), and how often the winner's whole side is returned as breaking off (`breaks` on every fleet
 * of the winner with ships), with why. Also a side given up (`concede`) and the player's side left without orders (AI off for side 0).
 * Usage: npx tsx critic/scripts/c98_seaWin.ts [seeds=300]
 */
import { thinkSea } from '../../src/app/diorama/seaAi';
import { afloat, concede, newSeaBattle, seaResultOf, stepSea } from '../../src/app/diorama/seaBattle';
import { sampleSea, seaPlanOf } from '../../src/app/diorama/seaHandover';
import { LIMIT_MINUTES } from '../../src/app/diorama/seaRules';
const N = Number(process.argv[2] ?? 300);
const pairs: [string, string][] = [['ENG', 'GER'], ['JAP', 'USA'], ['ITA', 'FRA'], ['GER', 'SOV']];
const tally: Record<string, number> = {};
const cases: string[] = [];
for (const mode of ['both', 'idle0', 'concede1'] as const) {
  for (let seed = 1; seed <= N; seed++) {
    const tags = pairs[seed % pairs.length]!;
    const g = sampleSea(seed, tags);
    const b = newSeaBattle(seaPlanOf(g).plan, seed);
    let breaksBeforeEnd = 0;
    for (let k = 0; k < LIMIT_MINUTES + 5 && !b.over; k++) {
      if (mode !== 'idle0') thinkSea(b, 0);
      thinkSea(b, 1);
      if (mode === 'concede1' && b.minute === 60) concede(b, 1);
      stepSea(b, 1);
      for (const ev of b.events) if (ev.kind === 'breaks') breaksBeforeEnd++;
    }
    const r = seaResultOf(b);
    if (!r) { tally[`${mode}:never over`] = (tally[`${mode}:never over`] ?? 0) + 1; continue; }
    const left = [0, 1].map((s) => b.ships.filter((x) => x.side === s && afloat(x)).length);
    const how = left[0] === 0 || left[1] === 0 ? 'sideGone' : b.minute >= LIMIT_MINUTES ? 'limit' : 'bothBroke';
    const winFleets = r.fleets.filter((f, k) => b.fleets[k]!.side === r.winner && f.ships.some((s) => s.ships > 0));
    const winnerRetreats = winFleets.length > 0 && winFleets.every((f) => f.breaks);
    const key = `${mode}:${how}:${winnerRetreats ? 'winnerRetreats' : 'winnerHolds'}`;
    tally[key] = (tally[key] ?? 0) + 1;
    if (winnerRetreats && cases.length < 40) cases.push(`${mode} seed ${seed} ${tags.join('-')}: ${how} at minute ${b.minute}, winner ${r.winner}, afloat ${left.join('/')}, winner fleets ${winFleets.map((f) => f.id).join(',')} breaks; came ${b.fleets.filter((f) => f.side === r.winner).map((f) => f.came).join(',')}`);
  }
}
console.log(JSON.stringify(tally, null, 1));
console.log(cases.join('\n'));
console.log('done:');

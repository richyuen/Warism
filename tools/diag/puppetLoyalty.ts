// ROADMAP R2 (ADR-807): do AI puppets rise, and how many? The 1938 world, AI on, `years` years: the
// puppet events by kind, the risings (`PuppetRevolt`) against the puppets made (`PuppetCreated`;
// the AT's bar is at most 1 in 10), each rising with the puppet's autonomy and loyalty, its income
// beside its overlord's and whether the overlord was losing; and the lowest loyalty a puppet with
// a voice (autonomy ≥ PROTEST_FROM) had at a month's start. Built on the critic's run-28 probe
// (critic/scripts/c28_loy.ts).
// And how long each bond had the puppet ahead of its overlord in men under arms and in income (ROADMAP R513), month by month: all its months, those ahead in both, and the longest run of
// them on end; the AT's bar is no run over five years.
// Usage: npx tsx tools/diag/puppetLoyalty.ts <seed> <years> <out.json>
import { writeFileSync } from 'node:fs';
import { isMonthStart } from '../../src/shared/calendar';
import { EventKind } from '../../src/shared/events';
import { NATIONS_1938, size1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { LOSING_SCORE, PROTEST_FROM } from '../../src/sim/systems/puppets';
import { menOf } from '../../src/sim/systems/war';
import type { World } from '../../src/sim/world';
import { loadAssets1938 } from '../headless/assets';

const seed = Number(process.argv[2] ?? 7019);
const years = Number(process.argv[3] ?? 30);
const out = process.argv[4]!;
const s = new Sim({ scenario: '1938', seed, assets: loadAssets1938(size1938().w) });
const w = s.world;
const tag = (n: number): string => NATIONS_1938[n - 1]?.tag ?? `#${n}`;
const EV: Record<number, string> = Object.fromEntries(Object.entries(EventKind).map(([k, v]) => [v, k]));
const want = new Set<number>([EventKind.PuppetCreated, EventKind.PuppetReleased, EventKind.PuppetRevolt, EventKind.PuppetIntegrated]);

const losing = (ww: World, o: number): boolean =>
  ww.wars.list.some((war) => {
    const side = war.sides[0].includes(o) ? 1 : war.sides[1].includes(o) ? -1 : 0;
    return side !== 0 && side * war.score <= -LOSING_SCORE;
  });

const evc: Record<string, number> = {};
const evl: string[] = [];
const risings: string[] = [];
// The puppets' loyalty an hour before, for the risings' lines (the pass relaxes it after).
let loyalty = Array.from(w.nations.cols.loyalty);
let minLoyVoice = 999;
/** Each bond's months: how many, how many with the puppet ahead in both, the run it is in and the longest, when that ended, and how the bond did. */
interface Bond { p: string; o: string; from: number; months: number; ahead: number; run: number; longest: number; until: number; men: number; income: number; end: string }
const bonds = new Map<string, Bond>();
const past: Bond[] = [];
const RUN_BAR = 60;
let day = 0;
for (day = 1; day <= years * 365; day++) {
  s.step(24, (ww) => {
    const nc = ww.nations.cols;
    const e = ww.out.events;
    for (let i = 0; i + 5 < e.length; i += 6) {
      const k = e[i + 1]!;
      if (!want.has(k)) continue;
      const p = e[i + 2]!;
      const o = e[i + 3]!;
      evc[EV[k]!] = (evc[EV[k]!] ?? 0) + 1;
      if (k !== EventKind.PuppetCreated)
        for (const [key, b] of bonds)
          if (b.p === tag(p)) {
            b.end = `${EV[k]!} d${day}`;
            past.push(b);
            bonds.delete(key);
          }
      if (evl.length < 600) evl.push(`d${day} ${EV[k]} ${tag(p)} ${tag(o)}`);
      if (k === EventKind.PuppetRevolt) {
        const ratio = Math.max(0, nc.income[p]!) / Math.max(1, nc.income[o]!);
        risings.push(`d${day} ${tag(p)} on ${tag(o)}: autonomy ${nc.autonomy[p]!.toFixed(0)}, loyalty ${(loyalty[p] ?? NaN).toFixed(1)}, income ${ratio.toFixed(2)} of its overlord's${losing(ww, o) ? ', the overlord losing' : ''}`);
      }
    }
    ww.out.events.length = 0;
    ww.out.fires.length = 0;
    loyalty = Array.from(nc.loyalty);
  });
  if (isMonthStart(w.startDay, w.tick)) {
    const nc = w.nations.cols;
    w.nations.forEach((p) => {
      if (nc.living[p] === 1 && nc.overlord[p] !== 0 && nc.autonomy[p]! >= PROTEST_FROM) minLoyVoice = Math.min(minLoyVoice, nc.loyalty[p]!);
    });
    const men = menOf(w);
    const seen = new Set<string>();
    w.nations.forEach((p) => {
      const o = nc.overlord[p]!;
      if (nc.living[p] !== 1 || o === 0) return;
      const key = `${p}<${o}`;
      seen.add(key);
      let b = bonds.get(key);
      if (!b) bonds.set(key, (b = { p: tag(p), o: tag(o), from: day, months: 0, ahead: 0, run: 0, longest: 0, until: 0, men: 0, income: 0, end: '' }));
      b.months++;
      const [m, i] = [(men.get(p) ?? 0) / Math.max(1, men.get(o) ?? 0), Math.max(0, nc.income[p]!) / Math.max(1, nc.income[o]!)];
      if (m > 1 && i > 1) {
        b.ahead++;
        b.run++;
        if (b.run > b.longest) [b.longest, b.until, b.men, b.income] = [b.run, day, m, i];
      } else b.run = 0;
    });
    for (const [key, b] of bonds)
      if (!seen.has(key)) {
        b.end ||= `gone d${day}`;
        past.push(b);
        bonds.delete(key);
      }
  }
  if (day % 3650 === 0) process.stderr.write(`y${day / 365} ${JSON.stringify(evc)}\n`);
}
const made = evc['PuppetCreated'] ?? 0;
const rose = evc['PuppetRevolt'] ?? 0;
const all = [...past, ...bonds.values()].sort((a, b) => b.longest - a.longest);
const long = all.filter((b) => b.longest > RUN_BAR);
for (const b of all.filter((x) => x.longest >= 12)) console.log(`${b.p} of ${b.o} from d${b.from}: ${(b.longest / 12).toFixed(1)} years on end ahead in men (${b.men.toFixed(2)}) and income (${b.income.toFixed(2)}), of ${(b.months / 12).toFixed(1)}${b.end ? `; ${b.end}` : ''}`);
const res = { seed, years, made, rose, perMade: made > 0 ? rose / made : 0, minLoyVoice, long: long.length, bonds: all, events: evc, risings, eventLog: evl };
writeFileSync(out, JSON.stringify(res, null, 1));
console.log('done:', JSON.stringify({ seed, made, rose, perMade: res.perMade.toFixed(3), minLoyVoice: minLoyVoice.toFixed(1), bonds: all.length, ahead: all.filter((b) => b.ahead > 0).length, over5: long.length, events: evc }));

import { describe, expect, it } from 'vitest';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { askedFor, canBeHad, type PeaceTable, type PeaceTerms, pointsOf, pointsOfEnd, rulesTerms, weighPeace } from '../../src/shared/peace';
import type { FromWorker } from '../../src/shared/protocol';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { tableOf, termsOf, townsOf } from '../../src/sim/systems/settlement';
import { declareWar, makePeace, warSystem } from '../../src/sim/systems/war';
import { applyCommand } from '../../src/sim/tick';
import { Warfare, wantedBy } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import { navOf, type World } from '../../src/sim/world';
import { asPeaceNow, shownLands, type Table, termsWhy } from '../../src/ui/termsText';
import { peaceNowText } from '../../src/ui/standing';
import { SimServer } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';
import { id1848 as id } from '../helpers/risingInvariants';

// ROADMAP R554, ADR-1450: the player's own terms at a peace of the 1800s. Who leads the side ahead has other things than the rules of the time would give it, up to what those come to.

const RULES = SCENARIO_1848.warfare!.peace;
const start = (): Sim => {
  const s = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
  s.world.alliances.guarantees = []; // each leads its own wars
  return s;
};
const ownerOf = (w: World, p: number): number => w.cells.owner[navOf(w).graph.centre[p]!]!;
const landOf = (w: World, n: number): number[] => [...navOf(w).graph.centre].slice(0, w.provinces.count).flatMap((c, p) => (p > 0 && c >= 0 && w.cells.owner[c] === n ? [p] : []));
const seatOf = (w: World, n: number): number => w.cells.province[capitalCell(w, n)]!;
/** Nation `n` stands on every cell of the provinces. */
function hold(w: World, n: number, provinces: readonly number[]): void {
  const of = new Set(provinces);
  for (let c = 0; c < w.cells.province.length; c++) if (of.has(w.cells.province[c]!) && w.cells.owner[c] !== 0) w.setController(c, n);
}
/** The world with other figures for its peace than the file's. */
function withPeace(w: World, change: Partial<Warfare['peace']>): void {
  w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { peace: { ...w.warfare!.peace, ...change } });
}

interface Won {
  s: Sim;
  w: World;
  war: War;
  A: number;
  D: number;
}
/** `a`, played, at war with `d` and ahead by `lead`, holding the provinces that `held` names. */
function winning(a: string, d: string, lead: number, held: (w: World, A: number, D: number) => readonly number[]): Won {
  const s = start();
  const { world: w } = s;
  const [A, D] = [id(a), id(d)];
  const war = declareWar(w, A, D)!;
  expect(war.sides.map((x) => x[0])).toEqual([A, D]);
  w.settings.player = A;
  hold(w, A, held(w, A, D));
  war.score = lead;
  w.out.events.length = 0;
  return { s, w, war, A, D };
}
/** The four provinces of Austria's that lie nearest Turin, of those Sardinia wants. */
function fourOf(w: World, A: number, D: number): number[] {
  const g = navOf(w).graph;
  const at = capitalCell(w, A);
  const far = (p: number): number => (g.centre[p]! % w.cells.w - (at % w.cells.w)) ** 2 + (Math.floor(g.centre[p]! / w.cells.w) - Math.floor(at / w.cells.w)) ** 2;
  return wantedBy(w, A).filter((p) => ownerOf(w, p) === D).sort((a, b) => far(a) - far(b)).slice(0, 4);
}
const lombardy = (lead: number): Won => winning('SRD', 'HAB', lead, fourOf);
/** The Porte at war with Austria, with Serbia and Moldavia, which are bound to it, and Sardinia, which is not, each on what it wants of Austria's; and `held` in the Porte's own hands. */
const [SRB, MLV, SRD] = ['SRB', 'MLV', 'SRD'].map(id) as [number, number, number];
const sided = (w: World, war: War, A: number, D: number, held: readonly number[] = []): { serbian: number[]; moldavian: number[]; sardinian: number[] } => {
  w.wars.leave(war, war.sides[0].filter((n) => ![A, SRB, MLV].includes(n)));
  war.sides[0].push(SRD);
  const of = (n: number): number[] => wantedBy(w, n).filter((p) => ownerOf(w, p) === D);
  const its = { serbian: of(SRB), moldavian: of(MLV), sardinian: fourOf(w, SRD, D) };
  hold(w, A, held);
  hold(w, SRB, its.serbian);
  hold(w, MLV, its.moldavian);
  hold(w, SRD, its.sardinian);
  return its;
};
/** All of the beaten's but its capital. */
const allBut = (w: World, _A: number, D: number): number[] => landOf(w, D).filter((p) => p !== seatOf(w, D));

const tableFor = ({ w, war }: Won): PeaceTable => {
  const [W, L] = war.score >= 0 ? war.sides : [war.sides[1], war.sides[0]];
  return tableOf(w, W, L, Math.abs(war.score));
};
const ask = ({ w, war }: Won, terms: PeaceTerms | null, from = w.settings.player): number => applyCommand(w, { kind: 'askTerms', war: war.id, from, terms });
const offer = ({ w, war }: Won): boolean => {
  applyCommand(w, { kind: 'offerPeace', war: war.id, from: w.settings.player });
  return !w.wars.list.includes(war);
};
const events = (w: World): number[] => Array.from({ length: w.out.events.length / 6 }, (_, i) => w.out.events[i * 6 + 1]!);
const terms = (lands: number[], months = 0, end: PeaceTerms['end'] = null): PeaceTerms => ({ lands, months, end });

describe('what the player may have at a peace', () => {
  it('with nothing asked for, or what the rules have asked for by name, the peace of the time: the same world to the hash', () => {
    const [plain, named, back] = [lombardy(40), lombardy(40), lombardy(40)];
    const rules = rulesTerms(tableFor(plain));
    expect(rules.lands).toHaveLength(4);
    expect(rules.months).toBe(24);
    expect(ask(named, { ...rules, lands: [...rules.lands].reverse() })).toBe(Refusal.None);
    expect(ask(back, terms([rules.lands[0]!], 6))).toBe(Refusal.None);
    expect(ask(back, null)).toBe(Refusal.None);
    expect([plain, named, back].map(offer)).toEqual([true, true, true]);
    expect([named, back].map((x) => x.s.hash())).toEqual([plain.s.hash(), plain.s.hash()]);
  });

  it('two of four provinces, and more months of money in place of the others, as many as those are worth', () => {
    const x = lombardy(40);
    const table = tableFor(x);
    const four = table.lands.filter((l) => l.given);
    const [a, b, c, d] = four as [PeaceTable['lands'][number], PeaceTable['lands'][number], PeaceTable['lands'][number], PeaceTable['lands'][number]];
    const months = 24 + Math.floor((c.worth + d.worth) / table.money!.worth);
    expect(months).toBeGreaterThan(30);
    // A month more is more than they would give.
    expect(ask(x, terms([a.p, b.p], months + 1))).toBe(Refusal.None);
    expect(offer(x)).toBe(false);
    expect(events(x.w)).toEqual([EventKind.PeaceRejected]);
    expect(ask(x, terms([a.p, b.p], months))).toBe(Refusal.None);
    expect(offer(x)).toBe(true);
    for (const l of four) expect(ownerOf(x.w, l.p), String(l.p)).toBe(l === a || l === b ? x.A : x.D);
    // The others are Austria's again, and every other place is as it was.
    expect(x.w.cells.controller.every((n, i) => n !== x.A || x.w.cells.owner[i] === x.A)).toBe(true);
    expect(x.w.wars.dues).toEqual([{ from: x.D, to: x.A, share: RULES.indemnity.income, untilTick: x.w.tick + months * 730 }]);
    // What it gave is counted against its next peaces, and it wants that back alone.
    expect(x.w.wars.losses.find((l) => l.n === x.D)!.km2).toBeCloseTo(a.km2 + b.km2, -1);
    expect(x.w.wars.lost.map(([q, n]) => [q, n])).toEqual([a, b].map((l) => [l.p, x.D]));
  });

  it('a small state that would be annexed for a vassal, or its land and money, but the province of its capital', () => {
    const modena = (): Won => winning('SRD', 'MOD', 60, (w, _a, D) => landOf(w, D));
    const [annexed, bound, spared] = [modena(), modena(), modena()];
    const living = ({ w, D }: Won): number[] => [w.nations.cols.living[D]!, w.nations.cols.overlord[D]!, landOf(w, D).length];
    const [had] = [landOf(bound.w, bound.D)];
    expect(tableFor(annexed)).toMatchObject({ end: 'annexed', ends: ['bound', 'annexed'] });
    expect(offer(annexed)).toBe(true);
    expect(living(annexed)[0]).toBe(0);
    // Months of money beside a state's end are nothing: who is another's pays by that.
    expect(askedFor(tableFor(bound), terms([], 12, 'bound'))).toEqual({ terms: terms([], 0, 'bound'), own: true });
    expect(ask(bound, terms([], 12, 'bound'))).toBe(Refusal.None);
    expect(offer(bound)).toBe(true);
    expect([living(bound), bound.w.wars.dues]).toEqual([[1, bound.A, had.length], []]);
    expect(bound.w.nations.cols.autonomy[bound.D]).toBe(SCENARIO_1848.warfare!.vassals.bound);
    const land = tableFor(spared).lands.map((l) => l.p);
    expect(land).toEqual(had.filter((p) => p !== seatOf(spared.w, spared.D)));
    expect(ask(spared, terms(land, 12))).toBe(Refusal.None);
    expect(offer(spared)).toBe(true);
    expect(living(spared)).toEqual([1, 0, 1]);
    expect(spared.w.wars.dues.map((d) => [d.from, d.to])).toEqual([[spared.D, spared.A]]);
  });

  it('a greater state taken whole for its people\'s sake is annexed or lives on, but is nobody\'s vassal', () => {
    const naples = (): Won => winning('SRD', 'NAP', 100, (w, _a, D) => {
      w.united = [{ beaten: [id('HAB')], friend: 0, until: 0 }]; // the way to Italy's union is open
      return landOf(w, D);
    });
    const table = tableFor(naples());
    expect(table).toMatchObject({ end: 'annexed', ends: ['annexed'] });
    expect(askedFor(table, terms([], 0, 'bound')).own).toBe(false);
    const [annexed, spared] = [naples(), naples()];
    const lives = ({ w, D }: Won): number[] => [w.nations.cols.living[D]!, w.nations.cols.overlord[D]!];
    expect([offer(annexed), lives(annexed)[0]]).toEqual([true, 0]);
    expect(ask(spared, terms([]))).toBe(Refusal.None);
    expect([offer(spared), lives(spared)]).toEqual([true, [1, 0]]);
  });

  it('for the states bound to it too: what one of those would get is its to ask for or to leave, and goes to that one; what a free friend gets is not (R587)', () => {
    const porte = (lead = 60): Won & ReturnType<typeof sided> => {
      const x = winning('OTT', 'HAB', lead, () => []);
      return { ...x, ...sided(x.w, x.war, x.A, x.D) };
    };
    const x = porte();
    const table = tableFor(x);
    expect([x.serbian.length, x.moldavian.length, x.sardinian.length]).toEqual([4, 2, 4]);
    const byPlace = (l: readonly (readonly number[])[]): (readonly number[])[] => [...l].sort((p, q) => p[0]! - q[0]!);
    expect(byPlace(table.lands.map((l) => [l.p, l.to]))).toEqual(byPlace([...x.serbian.map((p) => [p, SRB]), ...x.moldavian.map((p) => [p, MLV])]));
    // What may be asked for in all is less by the friend's part, and by no vassal's.
    const theirs = termsOf(x.w, x.war.sides[0], x.war.sides[1], x.war.score).ceded.filter((c) => c.to === SRD).reduce((sum, c) => sum + c.km2, 0);
    expect(theirs).toBeGreaterThan(0);
    expect(table.room[0]!.wanted).toBeCloseTo(RULES.claimed * x.w.landCounts().owned[x.D]! - theirs, 3);
    // Its own terms chosen by name are the rules', those for its vassals with them.
    const [plain, named] = [porte(), porte()];
    const rules = rulesTerms(table);
    expect(rules.lands.length).toBeGreaterThan(3);
    expect(ask(named, { ...rules, lands: [...rules.lands].reverse() })).toBe(Refusal.None);
    expect([plain, named].map(offer)).toEqual([true, true]);
    expect(named.s.hash()).toBe(plain.s.hash());
    const got = (y: Won, l: readonly number[]): number[] => l.map((p) => ownerOf(y.w, p));
    const friends = got(plain, x.sardinian);
    expect(friends.filter((n) => n === SRD).length).toBeGreaterThan(0);
    // One of Serbia's, and nothing for Moldavia; more months of money in place of the rest. Sardinia has what the rules give it.
    const [one, ...rest] = x.serbian;
    const left = table.lands.filter((l) => l.given && l.p !== one).reduce((sum, l) => sum + l.worth, 0);
    const months = Math.min(table.money!.most, table.money!.given + Math.floor(left / table.money!.worth));
    expect(months).toBeGreaterThan(table.money!.given);
    expect(ask(x, terms([one!], months))).toBe(Refusal.None);
    expect(offer(x)).toBe(true);
    expect([got(x, [one!]), got(x, rest), got(x, x.moldavian), got(x, x.sardinian)]).toEqual([[SRB], rest.map(() => x.D), x.moldavian.map(() => x.D), friends]);
    expect(x.w.wars.dues).toEqual([{ from: x.D, to: x.A, share: RULES.indemnity.income, untilTick: x.w.tick + months * 730 }]);
    // Free of the Porte, Serbia is a friend as any other.
    const free = porte();
    free.w.nations.cols.overlord[SRB] = 0;
    expect(tableFor(free).lands.map((l) => l.to)).toEqual([MLV, MLV]);
  });

  it('land that nobody wants hangs together with the land of who gets it, not of a vassal beside it (R587)', () => {
    const x = winning('OTT', 'HAB', 60, () => []);
    const g = navOf(x.w).graph;
    const { serbian } = sided(x.w, x.war, x.A, x.D, allBut(x.w, x.A, x.D));
    // Serbia lost the one of them once that is the farthest from here, and wants it back.
    x.w.wars.lost.push([tableFor(x).lands.filter((l) => l.to === x.A).at(-1)!.p, SRB, 0]);
    const { lands } = tableFor(x);
    const to = new Map(lands.map((l) => [l.p, l.to]));
    // The Porte's own first, and what is for each of the others together: the page has a heading for each.
    expect(lands.map((l) => l.to).filter((n, i, all) => n !== all[i - 1])).toEqual([x.A, ...[SRB, MLV].sort((a, b) => a - b)]);
    expect(lands.filter((l) => l.to === x.A).every((l) => !l.wanted)).toBe(true);
    for (const l of lands) {
      const beside = (g.adj[l.p] ?? []).filter((q) => (g.centre[q] ?? -1) >= 0);
      expect(l.touches, String(l.p)).toEqual(beside.some((q) => ownerOf(x.w, q) === l.to) || beside.filter((q) => to.get(q) === l.to));
    }
    // One of the Porte's behind Serbia's new land alone: not to be had with that.
    const behind = lands.find((l) => l.to === x.A && l.touches !== true && (g.adj[l.p] ?? []).some((q) => serbian.includes(q)))!;
    expect(behind).toBeDefined();
    withPeace(x.w, { share: 1, km2: 1e9, claimed: 1 });
    expect(weighPeace(tableFor(x), terms([...serbian, behind.p]))).toMatchObject({ why: 'apart', p: behind.p });
  });

  it('nothing at all: as before the war', () => {
    const x = lombardy(70);
    expect(ask(x, terms([]))).toBe(Refusal.None);
    expect(offer(x)).toBe(true);
    expect(fourOf(x.w, x.A, x.D).every((p) => ownerOf(x.w, p) === x.D)).toBe(true);
    expect([x.w.wars.dues, x.w.wars.losses, x.w.wars.lost]).toEqual([[], [], []]);
  });
});

describe('within the bounds of the time', () => {
  /** Why they refuse `t` today, and over which province. */
  const why = (x: Won, t: PeaceTerms): [string, number] => {
    const v = weighPeace(tableFor(x), t);
    return [v.why, v.p];
  };
  /** The sim says the same: an offer of it is refused, or signed. */
  const signs = (x: Won, t: PeaceTerms): boolean => {
    expect(ask(x, t)).toBe(Refusal.None);
    return offer(x);
  };

  it('no more of what is wanted than `claimed` of the land it had, what it gave up in the last years with it', () => {
    const x = lombardy(100);
    const all = tableFor(x).lands;
    const had = x.w.landCounts().owned[x.D]!;
    const [three, sum] = [all.slice(0, 3).map((l) => l.p), all.slice(0, 3).reduce((s1, l) => s1 + l.km2, 0)];
    // Room for three, and not for the fourth.
    withPeace(x.w, { claimed: (sum + 1) / had });
    expect(rulesTerms(tableFor(x)).lands.length).toBeLessThan(4);
    expect(why(x, terms(three))).toEqual(['', 0]);
    expect(why(x, terms(all.map((l) => l.p)))).toEqual(['room', all[3]!.p]);
    expect(signs(x, terms(all.map((l) => l.p)))).toBe(false);
    // Of which the peaces of these years took a piece already.
    x.w.wars.losses.push({ n: x.D, of: had, km2: all[2]!.km2, untilTick: x.w.tick + 24 });
    withPeace(x.w, { claimed: (sum + 1) / had });
    expect(why(x, terms(three))).toEqual(['room', three[2]]);
    expect(why(x, terms(three.slice(0, 2)))).toEqual(['', 0]);
    expect(signs(x, terms(three))).toBe(false);
    expect(signs(x, terms(three.slice(0, 2)))).toBe(true);
  });

  it('of what nobody wants no more than `share` and `km2`, only what hangs together with the winner\'s land, and none below a lead of 25', () => {
    const x = winning('FRA', 'PRE', 60, allBut);
    const table = tableFor(x);
    const others = table.lands.filter((l) => !l.wanted);
    const beside = others.filter((l) => l.touches === true).sort((a, b) => a.km2 - b.km2);
    const apart = others.filter((l) => l.touches !== true);
    expect([beside.length > 0, apart.length > 0]).toEqual([true, true]);
    const one = beside[0]!;
    expect(why(x, terms([one.p]))).toEqual(['', 0]);
    expect(why(x, terms([apart[0]!.p]))).toEqual(['apart', apart[0]!.p]);
    expect(signs(x, terms([apart[0]!.p]))).toBe(false);
    // One that lies behind another is had with it.
    const behind = apart.filter((l) => (l.touches as number[]).some((q) => beside.some((b) => b.p === q))).sort((a, b) => a.km2 - b.km2)[0]!;
    const by = beside.find((b) => (behind.touches as number[]).includes(b.p))!;
    withPeace(x.w, { share: 1, km2: 1e9 });
    expect(why(x, terms([behind.p]))[0]).toBe('apart');
    expect(['', 'dear']).toContain(why(x, terms([behind.p, by.p]))[0]);
    // The share of its land, and the km².
    const had = x.w.landCounts().owned[x.D]!;
    for (const figures of [{ share: (one.km2 - 1) / had, km2: 1e9 }, { share: 1, km2: one.km2 - 1 }]) {
      withPeace(x.w, figures);
      expect(why(x, terms([one.p])), JSON.stringify(figures)).toEqual(['room', one.p]);
      expect(signs(x, terms([one.p]))).toBe(false);
    }
    withPeace(x.w, { share: RULES.share, km2: RULES.km2 });
    x.war.score = 24;
    expect(why(x, terms([one.p]))).toEqual(['early', one.p]);
    expect(why(x, terms([], 3))).toEqual(['early', 0]);
    x.war.score = 60;
    expect(signs(x, terms([one.p]))).toBe(true);
    expect(ownerOf(x.w, one.p)).toBe(x.A);
  });

  it('land that it has no cause for takes twice as much of the lead as what it wants', () => {
    const table = tableFor(winning('SRD', 'HAB', 100, allBut));
    const of = (wanted: boolean): number[] => table.lands.filter((l) => l.wanted === wanted).map((l) => pointsOf(table, l.worth) / l.km2);
    const [wanted, other] = [of(true), of(false)];
    expect([wanted.length > 3, other.length > 20]).toEqual([true, true]);
    for (const v of wanted) expect(v / wanted[0]!).toBeCloseTo(1, 9);
    for (const v of other) expect(v / wanted[0]!).toBeCloseTo(2, 9);
  });

  it('what the rules give its friends is theirs whatever the leader asks for, and counts with it', () => {
    /** The Porte, on Austria's land beside its own, with Sardinia as its friend, or not, on the four provinces that one wants. */
    const beside = (friend: boolean): Won & { four: number[] } => {
      const x = winning('OTT', 'HAB', 60, (w, A, D) => {
        const g = navOf(w).graph;
        return landOf(w, D).filter((p) => p !== seatOf(w, D) && (g.adj[p] ?? []).some((q) => ownerOf(w, q) === A));
      });
      x.w.wars.leave(x.war, x.war.sides[0].slice(1)); // its vassals want land of Austria's as well
      const four = fourOf(x.w, id('SRD'), x.D);
      if (friend) {
        x.war.sides[0].push(id('SRD'));
        hold(x.w, id('SRD'), four);
      }
      return { ...x, four };
    };
    const [x, by] = [beside(true), beside(false)];
    const least = (t: PeaceTable): PeaceTable['lands'][number] => t.lands.filter((l) => l.touches === true && !l.wanted).sort((a, b) => a.km2 - b.km2)[0]!;
    const one = least(tableFor(x));
    expect(tableFor(x).lands.some((l) => x.four.includes(l.p))).toBe(false); // none of the leader's to ask for
    // Room for it alone, and not beside what Sardinia gets.
    const figures = { claimed: 1, share: (one.km2 + 1) / x.w.landCounts().owned[x.D]!, km2: 1e9 };
    for (const y of [x, by]) withPeace(y.w, figures);
    expect([why(by, terms([one.p])), why(x, terms([one.p]))]).toEqual([['', 0], ['room', one.p]]);
    expect([signs(by, terms([one.p])), signs(x, terms([one.p]))]).toEqual([true, false]);
    withPeace(x.w, { ...figures, share: RULES.share, km2: RULES.km2, claimed: RULES.claimed });
    expect(signs(x, terms([one.p]))).toBe(true);
    expect([one.p, ...x.four].map((p) => ownerOf(x.w, p))).toEqual([x.A, ...x.four.map(() => id('SRD'))]);
  });

  it('money for the longest of the time\'s years at the most, and none from who pays three tenths of its income already', () => {
    const x = winning('SRD', 'HAB', 100, fourOf);
    const table = tableFor(x);
    const most = 12 * RULES.indemnity.years[1];
    expect(table.money).toMatchObject({ share: RULES.indemnity.income, most });
    expect(askedFor(table, terms([], 200))).toEqual({ terms: terms([], most), own: true });
    x.w.wars.dues.push({ from: x.D, to: id('FRA'), share: 0.2, untilTick: x.w.tick + 1000 });
    expect(tableFor(x).money!.share).toBeCloseTo(0.1, 9);
    x.w.wars.dues.push({ from: x.D, to: id('FRA'), share: 0.1, untilTick: x.w.tick + 1000 });
    expect(tableFor(x).money).toBeNull();
    expect(askedFor(tableFor(x), terms([], 12))).toEqual({ terms: rulesTerms(tableFor(x)), own: false });
  });

  it('no state\'s end that the rules do not have on that day, and never the province of a capital', () => {
    const x = winning('SRD', 'MOD', 60, (w, _a, D) => landOf(w, D));
    const seat = seatOf(x.w, x.D);
    expect(tableFor(x).lands.some((l) => l.p === seat)).toBe(false);
    x.war.score = 49;
    expect(tableFor(x)).toMatchObject({ end: null, ends: [] });
    expect(askedFor(tableFor(x), terms([], 0, 'annexed')).own).toBe(false);
    expect(ask(x, terms([], 0, 'annexed'))).toBe(Refusal.None);
    expect(offer(x)).toBe(true); // on the rules' terms of that day
    expect([x.w.nations.cols.living[x.D], x.w.nations.cols.overlord[x.D]]).toEqual([1, 0]);
    const big = winning('FRA', 'NAP', 100, (w, _a, D) => landOf(w, D));
    expect(tableFor(big).ends).toEqual([]);
  });

  it('all together no more than the rules\' own terms come to: each part\'s points add up to the lead', () => {
    const x = lombardy(40);
    const table = tableFor(x);
    const rules = rulesTerms(table);
    const sum = table.lands.reduce((s1, l) => s1 + pointsOf(table, l.worth), 0) + pointsOf(table, rules.months * table.money!.worth);
    expect(sum).toBeCloseTo(40, 9);
    expect(weighPeace(table, rules).why).toBe('');
    expect(weighPeace(table, rules).asked).toBeCloseTo(40, 9);
    expect(why(x, { ...rules, months: rules.months + 1 })).toEqual(['dear', 0]);
    expect(signs(x, { ...rules, months: rules.months + 1 })).toBe(false);
    const m = tableFor(winning('SRD', 'MOD', 60, (w, _a, D) => landOf(w, D)));
    expect([pointsOfEnd(m, 'annexed'), pointsOfEnd(m, 'bound'), pointsOfEnd(m, null)]).toEqual([60, 36, 0]);
  });
});

describe('what the player asks for stands until the peace', () => {
  it('whichever side asks for it: the rules\' terms only where they would not sign the player\'s on that day', () => {
    // A peace the beaten ask for (`warSystem`), with the player's terms within what they would give, and past that.
    for (const [months, want] of [[36, [1, 36]], [48, [4, 24]]] as const) {
      const x = lombardy(40);
      const four = tableFor(x).lands.map((l) => l.p);
      expect(ask(x, terms([four[0]!], months))).toBe(Refusal.None);
      makePeace(x.w, x.war);
      expect([four.filter((p) => ownerOf(x.w, p) === x.A).length, (x.w.wars.dues[0]!.untilTick - x.w.tick) / 730]).toEqual(want);
    }
  });

  it('as the day of the wars goes on: worn out, they sign it by themselves', () => {
    const x = winning('SRD', 'MOD', 60, (w, _a, D) => landOf(w, D));
    expect(ask(x, terms([], 0, 'bound'))).toBe(Refusal.None);
    x.war.capitalsLost = [x.D];
    (x.w as { tick: number }).tick = 24 * 40;
    warSystem(x.w);
    expect([x.w.wars.list.includes(x.war), x.w.nations.cols.living[x.D], x.w.nations.cols.overlord[x.D]]).toEqual([false, 1, x.A]);
  });

  it('only the leader of the side ahead has a say, and only while it is played; in a war of its time between states', () => {
    const x = lombardy(40);
    const four = tableFor(x).lands.map((l) => l.p);
    const own = terms([four[0]!], 24);
    // A friend, or a nation outside the war, asks for nothing.
    x.war.sides[0].push(id('TUS'));
    expect([ask(x, own, id('TUS')), ask(x, own, id('FRA'))]).toEqual([Refusal.NoEffect, Refusal.NoEffect]);
    expect(applyCommand(x.w, { kind: 'askTerms', war: 9999, from: x.A, terms: own })).toBe(Refusal.NoSuch);
    expect(x.war.asks).toBeUndefined();
    expect(ask(x, own)).toBe(Refusal.None);
    expect(x.war.asks).toEqual({ by: x.A, ...own });
    // Behind, or no longer played, it gets what the rules have.
    x.w.settings.player = id('FRA');
    applyCommand(x.w, { kind: 'offerPeace', war: x.war.id, from: x.A });
    expect(four.map((p) => ownerOf(x.w, p))).toEqual([x.A, x.A, x.A, x.A]);
    const y = lombardy(-60);
    expect(ask(y, terms([], 0))).toBe(Refusal.None);
    y.war.exhaustion = [0, 100];
    expect(offer(y)).toBe(true);
    expect(y.w.wars.dues.map((d) => [d.from, d.to])).toEqual([[y.A, y.D]]);
    for (const change of [(z: War): void => void (z.inner = true), (z: War): void => void (z.rising = { of: 1, friends: [], end: 'land', lapsed: [] })]) {
      const z = lombardy(40);
      change(z.war);
      expect(ask(z, own)).toBe(Refusal.NoEffect);
    }
  });

  it('it is saved with the war, and an order that is no terms is refused', () => {
    const x = lombardy(40);
    const own = terms([tableFor(x).lands[1]!.p], 30);
    ask(x, own);
    const t = start();
    t.load(x.s.save());
    expect(t.world.wars.list.find((z) => z.id === x.war.id)!.asks).toEqual({ by: x.A, ...own });
    expect(t.hash()).toBe(x.s.hash());
    for (const bad of [{ ...own, months: -1 }, { ...own, months: 1.5 }, { ...own, lands: [1, 1] }, { ...own, lands: [0] }, { ...own, end: 'gone' as 'bound' }]) expect(ask(x, bad), JSON.stringify(bad)).toBe(Refusal.OutOfRange);
    expect(ask(x, { ...own, months: Number.NaN })).toBe(Refusal.NotANumber);
  });
});

describe('the page', () => {
  /** What the worker tells the page of the war, an hour on; `now`: the page's clock, on which the tables are sent anew. */
  function told(server: SimServer, got: FromWorker[], war: number, now: number): Table | undefined {
    server.handle({ type: 'step', reqId: 2, n: 1 }, now);
    const row = got.flatMap((m) => (m.type === 'nationStats' ? [m] : [])).at(-1)!.wars.find((y) => y.id === war)!;
    return row.terms?.table;
  }

  /** `winning`'s world behind a worker; `held` gives the winner its provinces. */
  function served(a: string, d: string, lead: number, held: (w: World, A: number, D: number, war: War) => void): { server: SimServer; got: FromWorker[]; w: World; war: War; A: number; D: number } {
    const got: FromWorker[] = [];
    const server = new SimServer((m) => got.push(m));
    server.handle({ type: 'init', reqId: 1, init: { scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } } }, 0);
    const w = server.sim!.world;
    w.settings.aiEnabled = false;
    w.alliances.guarantees = [];
    const [A, D] = [id(a), id(d)];
    const war = declareWar(w, A, D)!;
    w.settings.player = A;
    held(w, A, D, war);
    war.score = lead;
    (w as { tick: number }).tick = 25; // not the hour in which the day's wars are reckoned
    return { server, got, w, war, A, D };
  }

  it('is told what is to be had, with its names and what is asked for, and says of any choice what the sim will: 200 at random', () => {
    const { server, got, w, war, A, D } = served('SRD', 'HAB', 60, (w1, a, d) => hold(w1, a, allBut(w1, a, d)));
    const table = told(server, got, war.id, 5000)!;
    expect(table.lands.length).toBeGreaterThan(15);
    // And some are held that alone are more than they would ever give up, Transylvania's like: those are counted, not shown.
    const [W, L] = war.sides;
    const big = tableOf(w, W, L, 60).lands.filter((l) => !canBeHad(table, l));
    expect(big.length).toBeGreaterThan(0);
    expect(table.lands.filter((l) => big.some((b) => b.p === l.p))).toEqual([]);
    expect([table.held, table.lands.length]).toEqual([big.length, allBut(w, A, D).length - big.length]);
    expect(table.names.filter((n) => n !== '')).toHaveLength(table.lands.length);
    expect(table.asks).toBeNull();
    // A plain generator of its own: the choices are the test's, not the world's.
    let r = 1;
    const next = (n: number): number => Math.floor(((r = (r * 48271) % 2147483647) / 2147483647) * n);
    const seen: Record<string, number> = {};
    for (let i = 0; i < 200; i++) {
      const others = table.lands.filter((l) => !l.wanted);
      const lands = [...table.lands.filter((l) => l.wanted && next(5) > 0), ...(next(3) === 0 ? [others[next(others.length)]!] : [])].map((l) => l.p);
      const pick = terms(lands, [0, 12, 24, 36, 48][next(5)]!);
      const { terms: asked, own } = askedFor(table, pick);
      const v = weighPeace(table, asked);
      war.asks = { by: A, ...pick };
      const full = tableOf(w, W, L, table.lead);
      const sim = askedFor(full, war.asks);
      expect([sim.own, [...sim.terms.lands].sort((a, b) => a - b), sim.terms.months]).toEqual([own, [...asked.lands].sort((a, b) => a - b), asked.months]);
      expect(weighPeace(full, sim.terms).why).toBe(v.why);
      seen[v.why] = (seen[v.why] ?? 0) + 1;
      if (v.why !== '') expect(termsWhy(table, v)).toMatch(/^They refuse/);
    }
    expect(Object.keys(seen).sort()).toEqual(['', 'apart', 'dear', 'room']);
    // What is asked for is told back, with the land of it that is not to be had: the page says why.
    const own = terms([big[0]!.p, table.lands[0]!.p], 6);
    expect(applyCommand(w, { kind: 'askTerms', war: war.id, from: A, terms: own })).toBe(Refusal.None);
    const again = told(server, got, war.id, 10_000)!;
    expect(again.asks).toEqual(own);
    expect(again.names[again.lands.findIndex((l) => l.p === big[0]!.p)]).toBeTruthy();
    expect([again.held, weighPeace(again, own).why]).toEqual([big.length - 1, 'room']);
  }, 60_000);

  it('counts as held and not to be had what its side holds alone, though more could be asked for of a state whose capital fell (R555)', () => {
    const its = (w: World, D: number): number[] => allBut(w, 0, D).slice(0, 3);
    const { server, got, w, war, D } = served('SRD', 'HAB', 60, (w1, a, d, x) => {
      hold(w1, a, its(w1, d));
      x.capitalsLost = [d];
      // It has given up all that it may in these years.
      w1.wars.losses.push({ n: d, of: w1.landCounts().owned[d]!, km2: 1e6, untilTick: 1e6 });
    });
    const table = told(server, got, war.id, 5000)!;
    expect(tableOf(w, war.sides[0], war.sides[1], 60).lands.length).toBeGreaterThan(its(w, D).length);
    expect([table.lands.length, table.held]).toEqual([0, its(w, D).length]);
  }, 60_000);

  it('names a peace that is asked for as the news of it will: by the same province, as many of them, for as long, the friends\' with them', () => {
    const [srd, rows] = [id('SRD'), [] as [string, string][]];
    /** What the page says of `pick` today, and the news of it once signed; the world is as it was after. */
    const both = ({ server, got, w, war, A }: ReturnType<typeof served>, pick: (table: Table) => PeaceTerms, now: number): void => {
      const saved = server.sim!.save();
      const table = told(server, got, war.id, now)!;
      const asked = askedFor(table, pick(table));
      expect([asked.own, weighPeace(table, asked.terms).why]).toEqual([true, '']);
      const said = asPeaceNow(table, asked.terms);
      applyCommand(w, { kind: 'askTerms', war: war.id, from: A, terms: asked.terms });
      w.out.events.length = 0;
      applyCommand(w, { kind: 'offerPeace', war: war.id, from: A });
      const at = w.out.events.findIndex((k, i) => i % 6 === 1 && k === EventKind.PeaceTerms) - 1;
      const [p, n, months] = [w.out.events[at + 2]!, w.out.events[at + 3]!, w.out.events[at + 5]!];
      const its = table.lands.findIndex((l) => l.p === p);
      rows.push([`${said.land} and ${said.more}, ${said.months}`, `${its >= 0 ? table.names[its] : table.theirs!.land} and ${n - 1}, ${months}`]);
      server.sim!.load(saved);
      w.wars.list[0]!.id = war.id;
    };
    const alone = (): ReturnType<typeof served> => served('SRD', 'HAB', 60, (w, A, D) => hold(w, A, allBut(w, A, D)));
    for (const [i, k] of [[0, 1], [1, 4], [2, 5], [0, 3], [3, 4]].entries())
      both(alone(), (t) => terms(t.lands.filter((l) => l.wanted).slice(k![0], k![1]).map((l) => l.p), 12 * i), 5000);
    // The Porte's war, in which Sardinia, its friend, gets Milan by the rules; and once with a province of its own that has a greater town.
    const friend = (): ReturnType<typeof served> => served('OTT', 'HAB', 60, (w, A, D, war) => {
      w.wars.leave(war, war.sides[0].slice(1));
      const g = navOf(w).graph;
      hold(w, A, landOf(w, D).filter((p) => p !== seatOf(w, D) && (g.adj[p] ?? []).some((q) => ownerOf(w, q) === A)));
      war.sides[0].push(srd);
      hold(w, srd, fourOf(w, srd, D));
    });
    // (The least of those beside its own land that has a town.)
    const least = (t: Pick<PeaceTable, 'lands'>, towns: (p: number) => number): number => [...t.lands].filter((l) => l.touches === true && towns(l.p) > 0).sort((a, b) => a.km2 - b.km2)[0]!.p;
    const its = (t: Table): PeaceTerms => terms([least(t, (p) => t.towns[t.lands.findIndex((l) => l.p === p)]!)]);
    both(friend(), its, 5000);
    const x = friend();
    const { cols } = x.w.cities;
    const p0 = least(tableOf(x.w, x.war.sides[0], x.war.sides[1], 60), (p) => townsOf(x.w)[p]!);
    x.w.cities.forEach((c) => void (x.w.cells.province[cols.cell[c]!] === p0 && (cols.size[c] = 9e6)));
    both(x, its, 5000);
    // And with its vassals: two of Serbia's provinces, and Sardinia's part; the page is told of both (R587).
    const bound = served('OTT', 'HAB', 60, (w, A, D, war) => void sided(w, war, A, D));
    both(bound, (t) => {
      expect([new Set(t.lands.map((l) => l.to)), t.theirs!.n]).toEqual([new Set([SRB, MLV]), fourOf(bound.w, SRD, bound.D).length]);
      return terms(t.lands.filter((l) => l.to === SRB).slice(0, 2).map((l) => l.p));
    }, 5000);
    for (const [said, news] of rows) expect(said).toBe(news);
    expect([rows.length, new Set(rows.map(([a]) => a)).size]).toEqual([8, 8]);
  });

  it('has a table to choose from where the peace of the day gives land to a vassal alone, and none where only a free friend gets any (R587)', () => {
    const at = (bound: boolean): Table | undefined => {
      const { server, got, war } = served('OTT', 'HAB', 15, (w, A, D, x) => {
        const its = sided(w, x, A, D);
        w.wars.leave(x, bound ? [SRD, MLV] : [SRB, MLV]);
        for (const p of bound ? [...its.moldavian, ...its.sardinian] : [...its.moldavian, ...its.serbian]) hold(w, D, [p]);
      });
      return told(server, got, war.id, 5000);
    };
    expect(at(true)!.lands.map((l) => l.to)).toEqual([SRB, SRB, SRB, SRB]);
    expect([at(true)!.money?.given ?? 0, at(true)!.theirs]).toEqual([0, null]);
    expect(at(false)).toBeUndefined();
  });

  it('tells what is asked for in a sentence, and why it is refused by the part that is too much', () => {
    const x = lombardy(40);
    const t = tableFor(x);
    const table: Table = { ...t, names: ['=Milan', '=Como', '=Pavia', '=Bergamo'], towns: t.lands.map((l) => l.km2), held: 0, theirs: null, income: 200, asks: null };
    const [a, b] = [...t.lands].sort((p, q) => q.km2 - p.km2);
    const name = (l: typeof a): string => table.names[t.lands.indexOf(l!)]!.slice(1);
    expect(peaceNowText(asPeaceNow(table, terms([b!.p, a!.p], 36)), 'Austria')).toBe(`A peace today: Austria gives up ${name(a)} and one more province and pays for 3 years.`);
    expect(peaceNowText(asPeaceNow(table, terms([], 30)), 'Austria')).toBe('A peace today: Austria pays for 30 months.');
    expect(peaceNowText(asPeaceNow(table, terms([])), 'Austria')).toBe('A peace today: everything as before the war.');
    expect(peaceNowText(asPeaceNow(table, terms([], 0, 'bound')), 'Modena')).toBe('A peace today: Modena becomes a vassal.');
    const no = (why: 'early' | 'apart' | 'room' | 'dear', p = 0, asked = 40.4): string => termsWhy(table, { why, p, asked });
    expect(no('dear')).toBe('They refuse: all of it comes to 41, and your lead is worth 40. Leave something out.');
    expect(no('room', a!.p)).toBe(`They refuse to give up ${name(a)} too: that is more land than a state gives up in a few years.`);
    expect(no('apart', a!.p)).toBe(`They refuse to give up ${name(a)}: it does not touch your land.`);
    expect(no('early')).toBe('They refuse to pay: below a lead of 25 no state does.');
    expect(termsWhy(table, { why: '', p: 0, asked: 12 })).toBe('');
  });

  it('shows the provinces that could be asked for now: one behind another with it', () => {
    const x = winning('FRA', 'PRE', 60, allBut);
    const t = tableFor(x);
    const table: Table = { ...t, names: t.lands.map((l) => `=${l.p}`), towns: t.lands.map(() => 0), held: 0, theirs: null, income: 200, asks: null };
    const shown = (y: PeaceTerms): number[] => shownLands(table, y).map(({ l }) => l.p);
    const behind = t.lands.find((l) => !l.wanted && !l.given && l.touches !== true && !l.touches.some((q) => rulesTerms(t).lands.includes(q)) && l.touches.length > 0)!;
    expect(shown(terms([]))).not.toContain(behind.p);
    expect(shown(terms([(behind.touches as number[])[0]!]))).toContain(behind.p);
    for (const l of t.lands) if (l.given || l.touches === true) expect(shown(terms([])), String(l.p)).toContain(l.p);
  });
});

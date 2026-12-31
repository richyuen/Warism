import nationsJson from '../../data/scenarios/1848/nations.json' with { type: 'json' };
import unionsJson from '../../data/scenarios/1848/unions.json' with { type: 'json' };
import { EventKind, JoinedBy } from '../../src/shared/events';
import { AiLayer, aiRuns } from '../../src/sim/ai/layers';
import { isMonthStart } from '../../src/shared/calendar';
import { navOf, type World } from '../../src/sim/world';

// ROADMAP R529, ADR-1419 (as ADR-804 asks of every feature that brings rules): the states of one people that may unite (`World.unions`), hour by hour, held against the scenario's
// file and not against the world's copy of it.
//   offer    a friend's offer is one of the file's, made in a month's first hour to a free lead, by a free power in no war, that gave up no land in the last years, with no bond with
//            the one it is against; it stands for the file's years at the most, and one at a time;
//   comes    nobody joins a war as a friend but the one whose offer stood as the hour opened, beside that lead, with the power it is against on the other side;
//   keeper   who kept a people apart is beaten in the hour of a peace alone, that he led or gave land up at, to the side the lead was on (or to anybody, where the file says so); once;
//            and from then on he guarantees none of its states;
//   price    land of a lead goes to its friend only in the hour of a peace that both won and that gave the lead land, and it is the file's provinces, whole, and no other; and after
//            it none of that people's states is the friend's vassal (R555);
//   joins    a state joins (an annexation with its union's number) only a lead of the file's that is free, or under the same overlord, in a month's first hour, the way open, with
//            nobody left who guarantees it or is another's overlord over it, neither of them at war, smaller than the lead, and not the player's own; its land is the lead's after it;
//   name     a lead has its people's name from that hour on and for good, told once, with the file's share of its people's land at least, by the cells; and that people's nation of the
//            scenario does not live beside it, then or later;
//   closed   while the way is not open none of its states joins, and none has the name.

const TAGS = nationsJson.nations.map((n) => n.tag);
const id = (t: string): number => TAGS.indexOf(t) + 1;
const FILE = unionsJson.unions.map((u) => ({
  key: u.id,
  lead: id(u.lead),
  states: u.states.map(id),
  against: u.against.map(id),
  any: u.opens === 'any',
  people: id(u.people),
  share: u.share,
  as: u.as,
  friends: ((u as { friends?: { nation: string; against: string; years: number; price?: string[] }[] }).friends ?? []).map((f) => ({ nation: id(f.nation), against: id(f.against), years: f.years, price: f.price ?? [] })),
}));

interface Was {
  united: { friend: number; until: number; beaten: number[] }[];
  overlord: Uint16Array | number[];
  living: number[];
  fights: Set<number>;
  lost: Set<number>;
  bound: (a: number, b: number) => boolean;
  /** Whose the land was as a day opened with a war in it, or a month. */
  owner: Uint16Array;
  /** Land in km² by nation. */
  land: ArrayLike<number>;
  names: Map<number, string>;
  /** By nation, who guarantees it. */
  guards: Map<number, number[]>;
  wars: { sides: [number[], number[]] }[];
}

interface Peace {
  won: number;
  lost: number;
  war: Was['wars'][number] | undefined;
}

export class UnionBook {
  private was: Was | null = null;
  constructor(private readonly tag: (n: number) => string) {}

  open(w: World): void {
    if (!w.unions) return;
    const allies = w.alliances.list.map((a) => [...a.members]);
    const truces = w.wars.truces.filter((t) => t.untilTick > w.tick).map((t) => [t.a, t.b]);
    const pairs = [...allies, ...truces];
    this.was = {
      united: w.united.map((u) => ({ friend: u.friend, until: u.until, beaten: [...u.beaten] })),
      overlord: Array.from(w.nations.cols.overlord),
      living: Array.from(w.nations.cols.living),
      fights: new Set(w.wars.list.flatMap((x) => x.sides.flat())),
      lost: new Set(w.wars.losses.filter((x) => x.km2 > 0 && x.untilTick > w.tick).map((x) => x.n)),
      bound: (a, b) => pairs.some((p) => p.includes(a) && p.includes(b)),
      owner: w.tick % 24 === 0 && (w.wars.list.length > 0 || isMonthStart(w.startDay, w.tick)) ? w.cells.owner.slice() : new Uint16Array(0),
      land: isMonthStart(w.startDay, w.tick) ? Float64Array.from(w.landCounts().owned) : [],
      names: new Map(w.identities),
      guards: new Map(FILE.flatMap((u) => u.states.map((s) => [s, [...w.alliances.guarantorsOf(s)]]))),
      wars: w.wars.list.map((x) => ({ sides: [[...x.sides[0]], [...x.sides[1]]] })),
    };
  }

  /** After the hour: the lines its `events` and what it left broke. */
  check(w: World, events: readonly number[]): string[] {
    const was = this.was;
    this.was = null;
    if (!was || !w.unions) return [];
    const { tag } = this;
    const out: string[] = [];
    const rows: number[][] = [];
    for (let i = 0; i < events.length; i += 6) rows.push(events.slice(i, i + 6) as number[]);
    const of = (kind: number): number[][] => rows.filter((r) => r[1] === kind);
    const peaces: Peace[] = of(EventKind.PeaceSigned).map((r) => ({ won: r[2]!, lost: r[3]!, war: was.wars.find((x) => (x.sides[0][0] === r[2] && x.sides[1][0] === r[3]) || (x.sides[1][0] === r[2] && x.sides[0][0] === r[3])) }));
    FILE.forEach((u, i) => {
      const [before, now] = [was.united[i] ?? { friend: 0, until: 0, beaten: [] }, w.united[i] ?? { friend: 0, until: 0, beaten: [] }];
      const told = of(EventKind.FriendStands).filter((r) => r[3] === u.lead);
      if (now.friend !== 0 && now.friend !== before.friend) {
        const f = u.friends[now.friend - 1];
        const date = new Date((w.startDay + Math.floor((w.tick - 1) / 24)) * 864e5);
        if (!f) out.push(`offer: ${tag(u.lead)}'s friend ${now.friend} is not in the file`);
        else {
          if (told.length !== 1 || told[0]![2] !== f.nation || told[0]![4] !== f.against) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)} not told once`);
          if (date.getUTCDate() !== 1 || (w.tick - 1) % 24 !== 0) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)} on ${date.toISOString().slice(0, 10)}`);
          if (now.until - w.tick > f.years * 8760) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)} for over ${f.years} years`);
          for (const n of [f.nation, u.lead]) if (was.living[n] !== 1 || was.overlord[n] !== 0) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)}, and ${tag(n)} is not free`);
          if (was.fights.has(f.nation)) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)}, itself at war`);
          if (was.lost.has(f.nation)) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)}, itself beaten a short time before`);
          if (was.bound(f.nation, f.against)) out.push(`offer: ${tag(f.nation)}'s to ${tag(u.lead)} against ${tag(f.against)}, to which it is bound`);
        }
      } else if (told.length > 0) out.push(`offer: told to ${tag(u.lead)}, and none stands`);
      // The keepers beaten.
      const fell = of(EventKind.KeeperBeaten).filter((r) => r[4] === i + 1).map((r) => r[2]!);
      const more = now.beaten.slice(before.beaten.length);
      if (more.join() !== fell.join() || new Set(now.beaten).size !== now.beaten.length) out.push(`keeper: ${u.key} has ${now.beaten.map(tag).join()}, told ${fell.map(tag).join() || 'none'}`);
      for (const g of more) {
        const by = peaces.find((p) => {
          if (!p.war) return false;
          const L = p.war.sides[p.war.sides[0][0] === p.lost ? 0 : 1];
          const W = p.war.sides[p.war.sides[0][0] === p.lost ? 1 : 0];
          return L.includes(g) && (u.any || W.includes(u.lead)) && (p.lost === g || this.gave(w, was, g, W) > 0);
        });
        if (!by) out.push(`keeper: ${tag(g)} beaten for ${u.key} by no peace it lost to ${u.any ? 'anybody' : `${tag(u.lead)}'s side`}`);
      }
      for (const g of now.beaten) for (const s of u.states) if (w.nations.cols.living[g] === 1 && w.alliances.guarantorsOf(s).includes(g)) out.push(`keeper: ${tag(g)}, beaten, guarantees ${tag(s)}`);
      out.push(...this.priceBreaks(w, was, u, before, peaces, of(EventKind.FriendPaid).filter((r) => r[4] === i + 1).length));
      const open = u.against.some((g) => now.beaten.includes(g)) || !u.against.some((g) => w.nations.cols.living[g] === 1);
      const rose = of(EventKind.RevoltSpawned).filter((r) => r[3] === u.lead).map((r) => r[2]!);
      out.push(...this.joinBreaks(w, was, u, open, now.beaten, peaces, of(EventKind.NationAnnexed).filter((r) => r[4] === i + 1 && Number.isNaN(r[5]!)).map((r) => [r[2]!, r[3]!]), rose));
      out.push(...this.nameBreaks(w, was, u, open, of(EventKind.UnionNamed).filter((r) => r[4] === i + 1).map((r) => r[2]!)));
    });
    for (const r of of(EventKind.WarJoined)) {
      if (r[5] !== JoinedBy.friend) continue;
      const i = FILE.findIndex((u) => u.lead === r[3]);
      const u = FILE[i];
      const s = was.united[i];
      const f = u && s && s.friend > 0 && s.until >= w.tick - 1 ? u.friends[s.friend - 1] : undefined;
      const war = w.wars.list.find((x) => x.sides.some((side) => side.includes(r[2]!) && side.includes(r[3]!)));
      const foes = war?.sides[war.sides[0].includes(r[2]!) ? 1 : 0] ?? [];
      if (!f || f.nation !== r[2] || !foes.includes(f.against)) out.push(`comes: ${tag(r[2]!)} beside ${tag(r[3]!)} as a friend, with no offer that stood against ${foes.map(tag).join()}`);
    }
    return out;
  }

  /** The cells of nation `n` that went to one of `to` in the hour. */
  private gave(w: World, was: Was, n: number, to: readonly number[]): number {
    let k = 0;
    for (let c = 0; c < was.owner.length; c++) if (was.owner[c] === n && w.cells.owner[c] !== n && to.includes(w.cells.owner[c]!)) k++;
    return k;
  }

  /** `rose`: who rose against the lead in this hour: what of a joined state's land is theirs went with it first (seed 2 at S, 1 May 1850, ROADMAP R555). */
  private joinBreaks(w: World, was: Was, u: (typeof FILE)[number], open: boolean, beaten: readonly number[], peaces: readonly Peace[], joined: readonly (readonly [number, number])[], rose: readonly number[]): string[] {
    const out: string[] = [];
    const { tag } = this;
    const fights = (n: number): boolean => was.fights.has(n) && !peaces.some((p) => p.war?.sides.some((s) => s.includes(n)));
    for (const [s, to] of joined) {
      const line = (why: string): void => void out.push(`joins: ${tag(s)} to ${tag(to)}, ${why}`);
      if (to !== u.lead || !u.states.includes(s)) line(`which are not of ${u.key}`);
      if (!open) out.push(`closed: ${tag(s)} joined ${tag(to)}, and nobody who kept ${u.key} apart was beaten`);
      if (!isMonthStart(w.startDay, w.tick - 1)) line(`on ${new Date((w.startDay + (w.tick - 1) / 24) * 864e5).toISOString().slice(0, 13)}`);
      const [over, head] = [was.overlord[s]!, was.overlord[u.lead]!];
      const keeps = [...(was.guards.get(s) ?? []), ...(over !== 0 && over !== head && over !== u.lead ? [over] : [])].filter((g) => g !== u.lead && !beaten.includes(g) && was.living[g] === 1);
      if (keeps.length > 0) line(`and ${keeps.map(tag).join()} keeps it`);
      if (fights(s) || fights(u.lead)) line('in a war');
      if (was.land[s]! >= was.land[u.lead]!) line(`as large as that (${Math.round(was.land[s]!)} km²)`);
      if (!aiRuns(w, s, AiLayer.diplomacy)) line("and it is the player's");
      let stays = 0;
      for (let c = 0; c < was.owner.length; c++) if (was.owner[c] === s && w.cells.owner[c] !== u.lead && !rose.includes(w.cells.owner[c]!)) stays++;
      if (stays > 0 && !fights(s)) line(`and ${stays} of its cells did not go with it`);
      if (w.nations.cols.living[s] === 1) line('and it lives');
    }
    return out;
  }

  private nameBreaks(w: World, was: Was, u: (typeof FILE)[number], open: boolean, told: readonly number[]): string[] {
    const out: string[] = [];
    const { tag } = this;
    const [before, now] = [was.names.get(u.lead) === u.as, w.identities.get(u.lead) === u.as];
    if (before && !now) out.push(`name: ${tag(u.lead)} has lost ${u.as}`);
    if ((now && !before ? [u.lead] : []).join() !== told.join()) out.push(`name: ${tag(u.lead)} is ${now ? '' : 'not '}${u.as}, told ${told.length} times`);
    if (now && w.nations.cols.living[u.people] === 1) out.push(`name: ${tag(u.people)} lives beside ${u.as}`);
    if (now && !before) {
      if (!open) out.push(`closed: ${tag(u.lead)} is ${u.as}, and nobody who kept ${u.key} apart was beaten`);
      const land = new Set(w.unions!.list.find((x) => x.lead === u.lead)!.land);
      const { rowKm2 } = w.landCounts();
      const { owner, province, w: width } = w.cells;
      let [has, all] = [0, 0];
      for (let c = 0; c < owner.length; c++) {
        if (owner[c] === 0 || !land.has(province[c]!)) continue;
        const km2 = rowKm2[Math.floor(c / width)]!;
        all += km2;
        if (owner[c] === u.lead) has += km2;
      }
      if (has < (u.share - 0.02) * all) out.push(`name: ${tag(u.lead)} is ${u.as} with ${Math.round((100 * has) / all)} % of the land`);
    }
    return out;
  }

  private priceBreaks(w: World, was: Was, u: (typeof FILE)[number], before: Was['united'][number], peaces: readonly Peace[], told: number): string[] {
    const out: string[] = [];
    const { tag } = this;
    const { owner, province } = w.cells;
    for (const f of u.friends) {
      const gone = new Set<number>();
      for (let c = 0; c < was.owner.length; c++) if (was.owner[c] === u.lead && owner[c] === f.nation) gone.add(province[c]!);
      if (gone.size === 0) {
        if (told > 0) out.push(`price: told of ${u.key}, and nothing was given`);
        continue;
      }
      // A war of the two on each other is another matter.
      if (was.wars.some((x) => [0, 1].some((s) => x.sides[s]!.includes(u.lead) && x.sides[1 - s]!.includes(f.nation)))) continue;
      const own = f.price.map((c) => w.risings!.province(c));
      for (const p of gone) if (!own.includes(p)) out.push(`price: province ${p} of ${tag(u.lead)} to ${tag(f.nation)}, which the file does not name`);
      const g = navOf(w).graph;
      for (const p of own) if (owner[g.centre[p] ?? -1] === u.lead) out.push(`price: province ${p} stays ${tag(u.lead)}'s`);
      const both = peaces.some((p) => p.war && [0, 1].some((s) => p.war!.sides[s]![0] === p.won && p.war!.sides[s]!.includes(u.lead) && p.war!.sides[s]!.includes(f.nation)));
      if (!both || before.friend === 0 || u.friends[before.friend - 1] !== f) out.push(`price: ${tag(u.lead)} paid ${tag(f.nation)} with no war won together`);
      let got = 0;
      for (let c = 0; c < was.owner.length; c++) if (was.owner[c] !== u.lead && owner[c] === u.lead) got++;
      if (got === 0) out.push(`price: ${tag(u.lead)} paid ${tag(f.nation)}, and had no land by the peace`);
      if (told !== 1) out.push(`price: ${tag(u.lead)}'s to ${tag(f.nation)} told ${told} times`);
      for (const s of u.states) if (w.nations.cols.living[s] === 1 && w.nations.cols.overlord[s] === f.nation) out.push(`price: ${tag(s)} is ${tag(f.nation)}'s vassal still, which has had its price`);
    }
    return out;
  }
}

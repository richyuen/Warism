import type { PeaceTerms } from '../../src/shared/peace';
import type { Sim } from '../../src/sim/sim';
import { tableOf } from '../../src/sim/systems/settlement';
import { smallPeace } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';

/**
 * ROADMAP R554, ADR-1450: a player who makes peace at random, for the checkers. It takes the leader of a side that is ahead in some war, whose armies the AI goes on leading, asks for
 * terms at random, more than can be had among them, offers the peace at once in every second war and lets the terms stand in the others until the war is over; then it takes another.
 */
export class RandomPeaces {
  /** The wars it took, the peaces it had at once, the offers refused, and the wars that ended by themselves with its terms standing. */
  readonly told = { wars: 0, signed: 0, refused: 0, stood: 0 };
  private war: War | null = null;
  private offered = false;
  private lands: readonly number[] = [];

  /** `next`: its luck, 0 to 1, no draw of the world's. */
  constructor(
    private readonly sim: Sim,
    private readonly next: () => number,
  ) {}

  /** The war in which it has offered peace for the day's first hour; -1: none. */
  get offers(): number {
    return this.offered && this.war ? this.war.id : -1;
  }

  /** The provinces it asks for in that war (R587). */
  get asked(): readonly number[] {
    return this.lands;
  }

  /** Before a day's first hour, in which wars are reckoned: what it says is done as that hour begins. */
  morning(): void {
    const w = this.sim.world;
    if (this.war) {
      if (w.wars.list.includes(this.war)) {
        if (this.offered) this.told.refused++;
        this.offered = false;
      } else {
        this.told[this.offered ? 'signed' : 'stood']++;
        this.war = null;
        w.settings.player = 0;
      }
    }
    if (!this.war) {
      const ahead = w.wars.list.filter((x) => smallPeace(w, x) && Math.abs(x.score) >= 10);
      if (ahead.length === 0) return;
      this.war = ahead[Math.floor(this.next() * ahead.length)]!;
      this.told.wars++;
    } else if (this.next() < 0.9) return;
    const { war } = this;
    const [W, L] = war.score >= 0 ? war.sides : [war.sides[1], war.sides[0]];
    const from = W[0]!;
    w.settings.player = from;
    const terms = this.terms(W, L, Math.abs(war.score));
    this.lands = terms.lands;
    this.sim.command({ kind: 'askTerms', war: war.id, from, terms });
    if (this.next() < 0.5) return;
    this.offered = true;
    this.sim.command({ kind: 'offerPeace', war: war.id, from });
  }

  private terms(W: readonly number[], L: readonly number[], lead: number): PeaceTerms {
    const { next } = this;
    const table = tableOf(this.sim.world, W, L, lead);
    const others = next() < 0.5 ? 0.1 : 0;
    return {
      lands: table.lands.filter((l) => next() < (l.given ? 0.6 : l.wanted ? 0.3 : others)).map((l) => l.p),
      months: table.money && next() < 0.7 ? Math.round(next() * table.money.most) : 0,
      end: table.ends.length > 0 && next() < 0.7 ? table.ends[Math.floor(next() * table.ends.length)]! : null,
    };
  }
}

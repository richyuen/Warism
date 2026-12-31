import { describe, expect, it } from 'vitest';
import file1805 from '../../data/scenarios/1805/commanders.json' with { type: 'json' };
import file1848 from '../../data/scenarios/1848/commanders.json' with { type: 'json' };
import { SCENARIO_INFO } from '../../src/shared/scenarios';
import { type CommanderMark, type CommanderPlate, layoutPlates, plateAt } from '../../src/render/units/commanderPlates';

// ROADMAP R553b, ADR-1449: the commanders' plates on the map. The layout alone (the drawing, the clicks and the panels: tests/e2e/commanders.spec.ts).

const GEO = { w: 2104, h: 1568, kmPerCell: 4.9, wrapX: false };
const CAM = { cx: 1000, cy: 700, scale: 2 };
const [VW, VH] = [1400, 800];
const wide = (text: string): number => text.length * 6;
/** A man `east` and `south` cells from the middle of the view. */
const man = (row: number, nation: number, name: string, east: number, south: number, more: Partial<CommanderMark> = {}): CommanderMark => ({
  row, nation, name, x: CAM.cx + east, y: CAM.cy + south, formation: 100 + row, riding: false, look: 1, lift: 15, ...more,
});
const lay = (marks: CommanderMark[], cam = CAM, geo = GEO): CommanderPlate[] => layoutPlates(marks, cam, geo, VW, VH, 1, wide);
const texts = (p: readonly CommanderPlate[]): string[] => p.map((q) => q.text);
type Box = { x: number; y: number; w: number; h: number };
const over = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** How long a plate's pin is, from its edge to the place it stands on. */
const away = (p: CommanderPlate): number => Math.hypot(p.px - Math.min(Math.max(p.px, p.x), p.x + p.w), p.py - Math.min(Math.max(p.py, p.y), p.y + p.h));

describe("the commanders' plates (ROADMAP R553b)", () => {
  it('each has his name over his place, on a pin that stands on it', () => {
    const [p] = lay([man(0, 1, 'Napoleon', 10, 5)]);
    expect([p!.text, p!.px, p!.py, p!.pin]).toEqual(['Napoleon', VW / 2 + 20, VH / 2 + 10, true]);
    expect(p!.x + p!.w / 2).toBeCloseTo(p!.px, 6);
    expect(p!.y + p!.h).toBeCloseTo(p!.py - 15, 6);
    expect(p!.w).toBeGreaterThan(wide('Napoleon'));
  });

  it("sits on the head of his formation's card, without a pin, and at its foot where the card is at the head of the view", () => {
    const card = { x: 300, y: 200, w: 60, h: 30 };
    const [p] = lay([man(0, 1, 'Davout', 10, 5, { on: card })]);
    expect([p!.pin, p!.y + p!.h, p!.x + p!.w / 2]).toEqual([false, card.y, card.x + card.w / 2]);
    const [q] = lay([man(0, 1, 'Davout', 10, 5, { on: { ...card, y: 4 } })]);
    expect(q!.y).toBe(4 + card.h);
  });

  it("one nation's that would lie over one another are one, with how many more; another nation's stands by it", () => {
    const plates = lay([man(0, 1, 'Napoleon', 0, 0), man(1, 1, 'Davout', 2, 1), man(2, 1, 'Soult', -3, 0), man(3, 2, 'Mack', 1, 1), man(4, 1, 'Ney', 200, 0)]);
    expect(texts(plates)).toEqual(['Napoleon +2', 'Mack', 'Ney']);
    expect(plates[0]!.men.map((m) => m.row)).toEqual([0, 1, 2]);
    expect(plates[0]!.w).toBeGreaterThan(wide('Napoleon +2'));
    expect(plates[0]!.x + plates[0]!.w / 2).toBeCloseTo(plates[0]!.px, 6);
    expect(over(plates[0]!, plates[1]!)).toBe(false);
    expect(away(plates[1]!)).toBeLessThan(40);
  });

  const at = { x: VW / 2, y: VH / 2 };
  const taken = [{ x: at.x - 30, y: at.y - 40, w: 60, h: 20 }, { x: at.x - 10, y: at.y - 70, w: 60, h: 20 }];

  it("leaves a counter's number free: it stands at the nearest free place about the man, on its pin", () => {
    const [p] = layoutPlates([man(0, 1, 'Moore', 0, 0)], CAM, GEO, VW, VH, 1, wide, taken);
    expect([p!.pin, p!.px, p!.py]).toEqual([true, at.x, at.y]);
    for (const b of taken) expect(over(p!, b)).toBe(false);
    // Beside him, a few px off: over the two counters the way is six times as long.
    expect(away(p!)).toBeGreaterThanOrEqual(7);
    expect(away(p!)).toBeLessThan(12);
    // With counters all about, the nearest gap between them; with none within reach, where it would stand by itself.
    const wall = (gap: Box[]): Box[] => Array.from({ length: 21 * 41 }, (_, i) => ({ x: at.x - 420 + (i % 21) * 40, y: at.y - 410 + Math.floor(i / 21) * 20, w: 39, h: 19 })).filter((b) => !gap.some((g) => over(g, b)));
    const hole = { x: at.x + 20, y: at.y - 50, w: 159, h: 19 };
    const [q] = layoutPlates([man(0, 1, 'Moore', 0, 0)], CAM, GEO, VW, VH, 1, wide, wall([hole]));
    expect([q!.x > hole.x - 2, q!.x + q!.w < hole.x + hole.w + 2, q!.y > hole.y - 2, q!.y + q!.h < hole.y + hole.h + 2]).toEqual([true, true, true, true]);
    const [r] = layoutPlates([man(0, 1, 'Moore', 0, 0)], CAM, GEO, VW, VH, 1, wide, wall([]));
    expect(r!.y + r!.h).toBeCloseTo(at.y - 15, 6);
    // Out of their way: where it would stand by itself.
    const [s] = layoutPlates([man(0, 1, 'Moore', 100, 0)], CAM, GEO, VW, VH, 1, wide, taken);
    expect(s!.y + s!.h).toBeCloseTo(at.y - 15, 6);
  });

  it('on a card it stays where only the card itself is in the way; else it sits at its foot, and with that taken too stands by it on a pin from its head', () => {
    const card = { x: at.x - 30, y: at.y + 0.3, w: 60, h: 20 };
    const own = (more: typeof taken): CommanderPlate => layoutPlates([man(0, 1, 'Moore', 0, 0, { on: card })], CAM, GEO, VW, VH, 1, wide, [card, ...more])[0]!;
    expect([own([]).pin, own([]).y + own([]).h]).toEqual([false, card.y]);
    const by = { x: at.x - 30, y: at.y - 12, w: 20, h: 10 };
    expect([own([by]).pin, own([by]).y, own([by]).x + own([by]).w / 2]).toEqual([false, card.y + card.h, at.x]);
    const under = { x: at.x - 40, y: at.y + 24, w: 30, h: 20 };
    const p = own([by, under]);
    expect([p.pin, p.px, p.py, over(p, card), over(p, by), over(p, under)]).toEqual([true, at.x, card.y, false, false, false]);
    expect(away(p)).toBeLessThan(20);
  });

  it('is laid out at the width it has with all its men: none lies over another, whoever joins', () => {
    // The two of the first nation, joined, reach the third of it, and he the fourth; a man of another nation and a counter by the widened plate's end are in the way.
    const marks = [man(0, 1, 'Ney', 0, 0), man(1, 1, 'Soult', 3, 0), man(2, 1, 'Lannes', 31, 0), man(3, 2, 'Mack', 34, 0), man(4, 1, 'Murat', 62, 0)];
    const plates = layoutPlates(marks, CAM, GEO, VW, VH, 1, wide, [{ x: at.x + 34, y: at.y - 40, w: 40, h: 12 }]);
    expect(plates.flatMap((p) => p.men.map((m) => m.row)).sort()).toEqual([0, 1, 2, 3, 4]);
    for (const p of plates) for (const q of plates) if (p !== q) expect(over(p, q), `${p.text} over ${q.text}`).toBe(false);
    for (const p of plates) expect(p.x < at.x + 74 && at.x + 34 < p.x + p.w && p.y < at.y - 28 && at.y - 40 < p.y + p.h, p.text).toBe(false);
    for (const p of plates) if (p.nation === 1) for (const q of plates) if (q !== p && q.nation === 1) expect(Math.abs(p.px - q.px)).toBeGreaterThanOrEqual((p.w + q.w) / 2 - 1e-6);
  });

  it('those on cards take their places first', () => {
    const plates = lay([man(0, 1, 'Moore', 0, 0), man(1, 2, 'Soult', 0, 0, { on: { x: at.x - 30, y: at.y - 16, w: 60, h: 20 } })]);
    expect(plates.map((p) => [p.text, p.pin])).toEqual([['Moore', true], ['Soult', false]]);
    expect([over(plates[0]!, plates[1]!), plates[1]!.y + plates[1]!.h]).toEqual([false, at.y - 16]);
  });

  it('by an edge of the view it is whole in it as long as the man is, and goes out with him', () => {
    const x = (east: number): number => lay([man(0, 1, 'Archduke Charles', east, 0)])[0]?.x ?? NaN;
    const w = lay([man(0, 1, 'Archduke Charles', 0, 0)])[0]!.w;
    const edge = VW / 2 / CAM.scale;
    expect([x(edge - 5), x(edge), x(5 - edge), x(-edge)]).toEqual([VW - w, VW - w, 0, 0]);
    expect([x(edge + 5), x(-edge - 5)]).toEqual([VW + 10 - w, -10]);
    expect([x(edge + w), x(-edge - w)]).toEqual([NaN, NaN]);
    // One who is out of it shares no plate, and has none where another's is in the way.
    const both = (name: string, nation: number): string[] => texts(lay([man(0, nation, name, edge + 3, 0), man(1, 1, 'Mack', edge - 3, 1)]));
    expect([both('John', 1), both('Ney', 2)]).toEqual([['Mack'], ['Mack']]);
    expect(texts(lay([man(0, 1, 'John', edge + 3, 0), man(1, 1, 'Mack', edge - 3, 60)])).sort()).toEqual(['John', 'Mack']);
    // At the head of the view, under him.
    const [p] = lay([man(0, 1, 'Moore', 0, 5 - VH / 2 / CAM.scale)]);
    expect([p!.y, p!.pin]).toEqual([10 + 15, true]);
  });

  it('does not jump about as the map moves: a counter a px off, it stands where it stood from its man; its own place free, it is back', () => {
    const held = new Map<number, readonly [number, number]>();
    // All about him: the plate stands over it, and as well under it or beside it.
    const box = (dx: number, dy: number): Box => ({ x: at.x - 60 + dx, y: at.y - 40 + dy, w: 120, h: 80 });
    const put = (boxes: Box[]): [number, number, boolean] => {
      const [p] = layoutPlates([man(0, 1, 'Moore', 0, 0)], CAM, GEO, VW, VH, 1, wide, boxes, held);
      return [p!.x - p!.px, p!.y - p!.py, p!.pin];
    };
    const first = put([box(0, 0)]);
    expect([held.size, first[1] < -55, first[1] > -61]).toEqual([1, true, true]);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, -1], [1, 1]] as const) expect(put([box(dx, dy)])).toEqual(first);
    // The way over it barred: to another side. That side barred, and this one free again: there it stays, as it is not much farther.
    const over1 = { x: at.x - 90, y: at.y - 80, w: 180, h: 39 };
    const second = put([box(0, 0), over1]);
    expect(second).not.toEqual(first);
    expect(put([box(0, 0)])).toEqual(second);
    // A place that is much nearer is taken.
    const near = put([{ x: at.x - 30, y: at.y - 40, w: 60, h: 20 }]);
    expect([near[1] > -30, near[1] < 10]).toEqual([true, true]);
    // His own place free with room to spare: back there. By a hair, not yet.
    const own = [-(wide('Moore') + 23) / 2, -30, true];
    expect(put([{ x: at.x - 30, y: at.y - 40, w: 60, h: 9.5 }])).not.toEqual(own);
    expect(put([{ x: at.x - 30, y: at.y - 40, w: 60, h: 7.5 }])).toEqual(own);
    expect(held.size).toBe(0);
  });

  it('closer to, each of them has his own again', () => {
    expect(texts(lay([man(0, 1, 'Napoleon', 0, 0), man(1, 1, 'Davout', 2, 1)], { ...CAM, scale: 80 }))).toEqual(['Napoleon', 'Davout']);
  });

  it('who is out of the view has none; on a map that goes round, who is by the camera across its seam has his there', () => {
    expect(lay([man(0, 1, 'Napoleon', -500, 0), man(1, 1, 'Davout', 0, 300), man(2, 1, 'Soult', 0, -300)])).toEqual([]);
    const round = { ...GEO, wrapX: true };
    const [p] = lay([man(0, 1, 'Napoleon', 0, 0, { x: GEO.w - 5 })], { ...CAM, cx: 5 }, round);
    expect(p!.px).toBeCloseTo(VW / 2 - 20, 6);
  });

  it('a click finds the topmost plate, and in it the formation of each man once', () => {
    const plates = lay([man(0, 1, 'Napoleon', 0, 0), man(1, 1, 'Davout', 2, 1), man(2, 1, 'Berthier', 1, 0, { formation: 100 }), man(3, 2, 'Mack', 1, 1)]);
    const mid = (p: CommanderPlate): [number, number] => [p.x + p.w / 2, p.y + p.h / 2];
    expect(plateAt(plates, ...mid(plates[0]!))).toEqual([100, 101]);
    expect(plateAt(plates, ...mid(plates[1]!))).toEqual([103]);
    expect(plateAt(plates, 5, 5)).toEqual([]);
    expect(plateAt([plates[0]!, { ...plates[1]!, x: plates[0]!.x, y: plates[0]!.y }], ...mid(plates[0]!))).toEqual([103]);
  });
});

describe("a new game's option (ROADMAP R553b)", () => {
  it('is offered where a scenario has heroes or commanders, by their name', () => {
    expect([file1805.commanders.length > 0, file1848.commanders.length > 0]).toEqual([true, true]);
    const of = (id: keyof typeof SCENARIO_INFO): [boolean, boolean] => [SCENARIO_INFO[id].heroes, SCENARIO_INFO[id].commanders];
    expect({ 1938: of('1938'), 1848: of('1848'), 1805: of('1805'), random: of('random'), toy: of('toy'), '1938h': of('1938h') }).toEqual({
      1938: [true, false], 1848: [true, true], 1805: [true, true], random: [false, false], toy: [false, false], '1938h': [false, false],
    });
  });
});

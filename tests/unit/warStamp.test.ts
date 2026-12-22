import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { type PeaceTold, warStamp } from '../../src/shared/warStamp';
import { WHITE_PEACE } from '../../src/sim/systems/war';

// ROADMAP R460 (ADR-1387): what is stamped on the news of a war's end, for the nation played.
const signed = { tick: 240, kind: EventKind.PeaceSigned, a: 1, b: 3 };
const peace = (lead: number): PeaceTold => ({ tick: 240, a: 1, b: 3, lead, won: [1, 2], lost: [3, 4] });

describe('the stamp of a war\'s end', () => {
  it('the victor\'s side has won and the other lost, leader or ally', () => {
    expect([1, 2, 3, 4].map((n) => warStamp(signed, [peace(60)], n, WHITE_PEACE))).toEqual(['victory', 'victory', 'defeat', 'defeat']);
  });
  it('a peace that gives every place back is nobody\'s victory', () => {
    expect([1, 3].map((n) => warStamp(signed, [peace(WHITE_PEACE - 1)], n, WHITE_PEACE))).toEqual(['peace', 'peace']);
    expect(warStamp(signed, [peace(WHITE_PEACE)], 1, WHITE_PEACE)).toBe('victory');
  });
  it('of two peaces, the one of its hour and its two leaders', () => {
    const others = [{ ...peace(5), tick: 216 }, { ...peace(5), b: 9 }];
    expect(warStamp(signed, [...others, peace(60)], 1, WHITE_PEACE)).toBe('victory');
  });
  it('a war ended with no peace known is over; other news has no stamp', () => {
    expect(warStamp(signed, [], 1, WHITE_PEACE)).toBe('over');
    expect(warStamp({ ...signed, kind: EventKind.WarEnded }, [], 1, WHITE_PEACE)).toBe('over');
    expect(warStamp({ ...signed, kind: EventKind.WarDeclared }, [peace(60)], 1, WHITE_PEACE)).toBeNull();
  });
});

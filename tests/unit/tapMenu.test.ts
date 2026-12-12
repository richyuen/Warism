import { describe, expect, it } from 'vitest';
import { tapOpensMenu } from '../../src/app/player';

// ADR-1264 (the user's request): on a phone or an iPad, with a nation played, a tap on another nation's ground that
// gives no order opens that nation's menu, not its panel.
describe('tapOpensMenu', () => {
  const [played, other] = [7, 12];
  it("opens the menu on a touch screen, a nation played, the tap on another's ground", () => {
    expect(tapOpensMenu(other, played, true, false, false)).toBe(true);
  });
  it('leaves the panel on a desk, with no nation played, on the played nation itself and on the sea', () => {
    expect(tapOpensMenu(other, played, false, false, false)).toBe(false);
    expect(tapOpensMenu(other, 0, true, false, false)).toBe(false);
    expect(tapOpensMenu(played, played, true, false, false)).toBe(false);
    expect(tapOpensMenu(0, played, true, false, false)).toBe(false);
  });
  it('leaves the panel with God Mode on and on the time-lapse', () => {
    expect(tapOpensMenu(other, played, true, true, false)).toBe(false);
    expect(tapOpensMenu(other, played, true, false, true)).toBe(false);
  });
});

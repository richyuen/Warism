import { describe, expect, it } from 'vitest';
import { isIPad } from '../../src/ui/usePhone';

// R299b (the user's report: an iPad with a trackpad has no right click either): an iPad is known by its user agent, iPadOS
// Safari's "Macintosh" with touch points included; a Mac is not one.
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';

describe('isIPad', () => {
  it('knows iPadOS Safari, which names itself a Mac, by its touch points', () => {
    expect(isIPad({ userAgent: MAC_SAFARI, maxTouchPoints: 5 })).toBe(true);
  });
  it('knows an older iPad by its own name', () => {
    expect(isIPad({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', maxTouchPoints: 5 })).toBe(true);
  });
  it('a Mac is not one', () => {
    expect(isIPad({ userAgent: MAC_SAFARI, maxTouchPoints: 0 })).toBe(false);
    expect(isIPad({ userAgent: MAC_SAFARI })).toBe(false);
  });
  it('nor a Windows desk or an iPhone (a phone has the toggle by its size)', () => {
    expect(isIPad({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', maxTouchPoints: 10 })).toBe(false);
    expect(isIPad({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', maxTouchPoints: 5 })).toBe(false);
  });
});

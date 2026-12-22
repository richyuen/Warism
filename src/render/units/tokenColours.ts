/**
 * The tokens' colours (ROADMAP R457, ADR-1384; the war-room table, ADR-1380): an army's a cream card, a navy's a pale
 * sea-blue one, each with an ink edge and ink figures, and a hard shadow under it on the map. Until R457 a dark plate
 * with gold figures. The T1 markers' plates, stack tags and retreat badges have them too (ROADMAP R464, ADR-1390).
 */
export const TOKEN = {
  army: '#f6efda',
  navy: '#cfe2ee',
  edge: 'rgba(46, 44, 40, 0.85)',
  shadow: 'rgba(30, 28, 24, 0.45)',
  ink: '#2e2c28',
  navyInk: '#1f3d5c',
  hull: '#2f5f8a',
  others: '#6b5a3a',
} as const;

/** A strength bar on a card (ROADMAP R464): the way it runs, and its colour over a half, over a quarter and under it, each 3 to 1 or more on both cards. */
export const CARD_BAR = { track: 'rgba(46, 44, 40, 0.22)', well: '#2f7d32', half: '#a86200', low: '#c0281c' } as const;

/** The « of a retreat on its card: a burnt orange. */
export const CARD_RETREAT = '#a8430c';

/**
 * The printed sea (ROADMAP R456, ADR-1383; the war-room table, ADR-1380): the map's sea is a printed blue-grey, not
 * the navy it was (`0x1d3557` until R456). The map's political sea is this colour, a shade darker over the ocean's
 * basins and lighter over its shelves (`ground.ts`). The dioramas' far sea and the clouds of the hand-over come to it, so that the
 * zoom from the map into a battle changes no colour.
 */
export const PRINTED_SEA = 0xb2c7c5;
/**
 * The map's sea over the ocean's basins against `PRINTED_SEA` (its relief, `SEA_DEEP` in `ground.ts`): the open sea a
 * battle at sea is fought on, as the map shows it.
 */
export const PRINTED_DEEP = 0.96;
/** `PRINTED_SEA`, 0..1 sRGB. */
export const PRINTED_SEA_RGB: readonly [number, number, number] = [0xb2 / 255, 0xc7 / 255, 0xc5 / 255];
/** The ink of the map's coasts and borders, 0..1 sRGB: the table's ink (`--ink`, #2e2c28). */
export const MAP_INK_RGB: readonly [number, number, number] = [0x2e / 255, 0x2c / 255, 0x28 / 255];

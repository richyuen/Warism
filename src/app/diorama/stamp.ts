/**
 * The stamp of a battle's end (ROADMAP R460, ADR-1387): VICTORY or DEFEAT brought down on the end card (`.card h1` in
 * `diorama.html`), and its thud as it lands. With reduced motion it is there at once.
 */

/** From the card's coming to the stamp's landing, ms: `slam` in `diorama.html`. */
export const STAMP_MS = 640;

export function stampLands(thud: () => void): void {
  setTimeout(thud, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : STAMP_MS);
}

/**
 * How a thing laid on the table is turned (the war-room table, ADR-1380): by a hash of what names it, so the same thing
 * lies the same way on every frame and at every return. For what lies there (tokens, notes, cards, stamps); never for
 * what is pressed (the rails, the tabs, the clock).
 */
export function tiltDeg(key: string, most: number): number {
  // FNV-1a over the key's characters.
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  return (((h >>> 0) % 1201) / 600 - 1) * most;
}

/** The same as a style for the sheet's rules, which read `--tilt` (`style.css`, "What lies on the table"). */
export function tiltStyle(key: string, most: number): { '--tilt': string } {
  return { '--tilt': `${tiltDeg(key, most).toFixed(2)}deg` };
}

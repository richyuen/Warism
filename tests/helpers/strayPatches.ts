import type { World } from '../../src/sim/world';

/**
 * The stray patches of `nation`'s land (ROADMAP R262): its owned cells joined by sides and corners, at most 40, not its
 * largest body, with another nation's land beside them; each as its cells and one of them.
 */
export function strayPatches(w: World, nation: number): { cells: number; at: number }[] {
  const { w: W, h, owner } = w.cells;
  const seen = new Uint8Array(W * h);
  const parts: { cells: number; at: number; beside: boolean }[] = [];
  for (let first = 0; first < owner.length; first++) {
    if (owner[first] !== nation || seen[first] === 1) continue;
    const q = [first];
    seen[first] = 1;
    let beside = false;
    for (let i = 0; i < q.length; i++) {
      const x = q[i]! % W;
      const y = Math.floor(q[i]! / W);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (y + dy < 0 || y + dy >= h) continue;
          const k = (y + dy) * W + ((x + dx + W) % W);
          if (owner[k] === nation) {
            if (seen[k] === 0) q.push(k);
            seen[k] = 1;
          } else if (owner[k] !== 0 && (dx === 0 || dy === 0)) beside = true;
        }
      }
    }
    parts.push({ cells: q.length, at: first, beside });
  }
  const most = Math.max(0, ...parts.map((p) => p.cells));
  return parts.filter((p) => p.beside && p.cells <= 40 && p.cells < most).map(({ cells, at }) => ({ cells, at }));
}

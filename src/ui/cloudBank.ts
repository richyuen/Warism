/**
 * A bank of cloud painted once into a canvas (ROADMAP R396): the two that close over the map on the way to a battle fought
 * by hand. Small, for it is soft and drawn over the whole view; opaque but for its inner edge, which is of puffs.
 */
const BANK_W = 384;

/** The same clouds each time: a draw of its own (the sim's are not touched), from the bank's number. */
function draws(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 2 ** 32;
  };
}

/** The share of the bank, from its outer side, that nothing is seen through. */
const SOLID = 0.8;
const SHADES = ['176, 191, 206', '205, 216, 226', '228, 235, 241', '247, 250, 252'] as const;

export function paintCloudBank(canvas: HTMLCanvasElement, side: 'left' | 'right'): void {
  // As high as it is shown for its width, so that its puffs are round on a phone held upright too.
  const tall = Math.min(4, Math.max(0.4, canvas.clientWidth > 0 ? canvas.clientHeight / canvas.clientWidth : 1));
  const BANK_H = Math.round(BANK_W * tall);
  canvas.width = BANK_W;
  canvas.height = BANK_H;
  const c = canvas.getContext('2d');
  if (!c) return;
  if (side === 'right') c.setTransform(-1, 0, 0, 1, BANK_W, 0);
  c.fillStyle = 'rgb(196, 208, 219)';
  c.fillRect(0, 0, BANK_W * SOLID, BANK_H);
  const next = draws(side === 'left' ? 11 : 29);
  const puff = (x: number, y: number, r: number, shade: string, strength: number): void => {
    const g = c.createRadialGradient(x, y - r * 0.15, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(${shade}, ${strength})`);
    g.addColorStop(0.55, `rgba(${shade}, ${strength * 0.75})`);
    g.addColorStop(1, `rgba(${shade}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  // From the shaded ones beneath to the lit ones on top.
  SHADES.forEach((shade, k) => {
    for (let i = 0; i < 34 * tall; i++) puff(next() * BANK_W * (SOLID + 0.02), next() * BANK_H, BANK_W * (0.15 - 0.022 * k) * (0.7 + 0.6 * next()), shade, 0.75);
    // The edge.
    const edge = Math.ceil(12 * tall);
    for (let i = 0; i < edge; i++) puff(BANK_W * (SOLID + 0.02 - 0.015 * k), ((i + next()) / edge) * BANK_H, BANK_W * (0.13 - 0.018 * k) * (0.8 + 0.5 * next()), shade, 0.95);
  });
}

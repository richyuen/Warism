/**
 * The clouds flown through on the way to a battle fought by hand (ROADMAP R397): sheets of them, each painted once into a
 * small canvas, that the style moves towards the eye and past it one after another. Billows of noise lit from above, with
 * clear air between, so that the sheets behind show through.
 */
const SIZE = 512;
/** The sheets in flight: each as far behind the one before. */
export const CLOUD_SHEETS = 5;
/** Painted ones; the others are these mirrored. */
const PAINTED = 3;

/** The same clouds each time: noise of their own (the sim's draws are not touched), 0 to 1 at each corner of a lattice. */
function corner(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  const top = corner(i, j, seed) * (1 - u) + corner(i + 1, j, seed) * u;
  const low = corner(i, j + 1, seed) * (1 - u) + corner(i + 1, j + 1, seed) * u;
  return top * (1 - v) + low * v;
}

/** How thick the cloud is at a place of the sheet, about 0 to 1: billows on billows, each half the size. */
function thickness(x: number, y: number, seed: number): number {
  let sum = 0.55 * noise(x * 4.5, y * 4.5, seed);
  let part = 0.3;
  let f = 9;
  // Folded at its middle, the noise makes round heads with creases between them.
  for (let k = 1; k < 6; k++, part *= 0.52, f *= 2.03) sum += part * (1 - Math.abs(2 * noise(x * f, y * f, seed + k) - 1));
  return sum / 1.15;
}

const step = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Rows painted before the page is let go on: the map is flying to the battle meanwhile. */
const ROWS = 64;

async function paintSheet(seed: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const thick = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    if (y % ROWS === 0) await new Promise((done) => setTimeout(done, 0));
    for (let x = 0; x < SIZE; x++) thick[y * SIZE + x] = thickness(x / SIZE, y / SIZE, seed);
  }
  const image = c.createImageData(SIZE, SIZE);
  // The light comes from above: a place with more cloud over it than under it is in the shade.
  const reach = Math.round(SIZE / 40);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const here = thick[y * SIZE + x]!;
      const above = thick[Math.max(0, y - reach) * SIZE + x]!;
      const lit = step(-0.17, 0.1, here - above);
      const at = (y * SIZE + x) * 4;
      image.data[at] = 158 + 97 * lit;
      image.data[at + 1] = 176 + 79 * lit;
      image.data[at + 2] = 197 + 58 * lit;
      image.data[at + 3] = 250 * step(0.5, 0.62, here);
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

let painted: Promise<HTMLCanvasElement>[] | null = null;

/** Each sheet as it is painted: the first time a fifth of a second in all, in small parts; kept after. */
export function paintClouds(sheets: readonly (HTMLCanvasElement | null)[]): void {
  if (painted === null) {
    painted = [];
    let before: Promise<unknown> = Promise.resolve();
    for (let k = 0; k < PAINTED; k++) {
      const one = before.then(() => paintSheet(11 + 20 * k));
      painted.push(one);
      before = one;
    }
  }
  sheets.forEach((sheet, k) => {
    void painted![k % PAINTED]!.then((from) => {
      if (!sheet) return;
      sheet.width = sheet.height = SIZE;
      const c = sheet.getContext('2d');
      if (k >= PAINTED) c?.setTransform(-1, 0, 0, 1, SIZE, 0);
      c?.drawImage(from, 0, 0);
    });
  });
}

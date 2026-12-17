import type { Camera, Scene, WebGLRenderer } from 'three';

/** The graphics card is waited for this long at the most, in ms: what is not done then holds the first picture. */
const CARD_MS = 8000;

/** Done when the graphics card has done all it was given, the page free meanwhile (a fence looked at, never waited on). */
async function drained(renderer: WebGLRenderer): Promise<void> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  const t0 = performance.now();
  while (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - t0 < CARD_MS) await new Promise((done) => setTimeout(done, 15));
  gl.deleteSync(fence);
}

/** What three asks of a program at its first use; `isReady` looks and does not wait. */
interface Asked {
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
}

/**
 * The scene made ready on the graphics card before it is seen (ROADMAP R396), the page free as far as it can be. First the
 * programs of everything in it, and what three asks of each at its first use: asked in the middle of the first picture,
 * the answer waited for all that picture had sent by then (the trees, the grass), and the page with it, for over two
 * seconds. Then `draw`, the pictures it will be seen in, unseen: what they send is taken in before the camera is there.
 */
export async function warmScene(renderer: WebGLRenderer, scene: Scene, camera: Camera, draw: () => void): Promise<void> {
  renderer.compile(scene, camera);
  const programs = (renderer.info.programs ?? []) as unknown as Asked[];
  const t0 = performance.now();
  while (programs.some((p) => !p.isReady()) && performance.now() - t0 < CARD_MS) await new Promise((done) => setTimeout(done, 15));
  for (const p of [...programs]) {
    p.getUniforms();
    p.getAttributes();
  }
  draw();
  await drained(renderer);
}

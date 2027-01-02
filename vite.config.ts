import path from 'node:path';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

/**
 * The repo's folders that no page is made of: the development server does not watch them (ROADMAP R593, ADR-1493). A folder
 * removed and made again at once, as the tests and the tools do with theirs, has Windows tell whoever watched it so 19,000
 * times a second from then on: two cores, with nobody asking the server for anything.
 */
const UNWATCHED = ['.cache', '.claude', '.github', 'critic', 'docs', 'reference', 'tests', 'tools'];
const unwatched = (file: string): boolean => UNWATCHED.includes(path.relative(import.meta.dirname, file).split(path.sep)[0]!);

export default defineConfig({
  // Relative base so the build runs from any static host path (itch.io, GitHub Pages).
  base: './',
  plugins: [preact()],
  worker: { format: 'es' },
  server: { watch: { ignored: unwatched } },
  build: {
    target: 'es2022',
    sourcemap: true,
    // bench.html hosts the render benchmarks (PLAN 0.14/0.15, `npm run bench`); diorama.html the battle diorama,
    // a Three.js prototype (ADR-1265).
    rollupOptions: { input: { main: 'index.html', bench: 'bench.html', diorama: 'diorama.html' } },
  },
});

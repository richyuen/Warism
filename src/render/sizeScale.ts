/**
 * The game's cells to a cell of its map's default size (ADR-417, PLAN 7.1b5), for what the view
 * draws at a size given in cells (an element's sprite, a figure's footprint, a marker's stand-in,
 * a shot's scatter, a sortie's orbit): those sizes are cells of the default size, so a thing is
 * as many metres at every map size. One view a page: it sets the scale for its game.
 */
export let sizeScale = 1;

/** Sets the scale for the view's game (`ScenarioGeometry.scale`). */
export function setSizeScale(scale: number): void {
  sizeScale = scale;
}

/** The scale of the globe's finest map (L). */
const GLOBE_FINEST = 2;
/**
 * The zoom `scale`, CSS px a cell, as what comes in by px a cell takes it (a border's width and where it fades, a capital's flag): on a map of finer
 * cells than the globe's finest, px to as much ground as one of those covers, so that it comes in from as far as it does there (ROADMAP R533).
 */
export function zoomOf(scale: number): number {
  return scale * Math.max(1, sizeScale / GLOBE_FINEST);
}

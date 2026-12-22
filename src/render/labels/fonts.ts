/**
 * The map's fonts (the war-room table's type, ROADMAP R455, ADR-1382; before, Lato, ADR-444): Barlow for the cities and
 * the numbers, Barlow Condensed's capitals for the nations' names, as a printed campaign map letters them (SIL OFL 1.1,
 * `@fontsource/barlow` and `@fontsource/barlow-condensed`, bundled). Before they have loaded, and where they cannot,
 * the system's sans-serif.
 */
export const MAP_FONT = 'Barlow, system-ui, "Segoe UI", Roboto, sans-serif';
/** The nations' names: the condensed face. */
export const NAME_FONT = '"Barlow Condensed", Barlow, system-ui, "Segoe UI", Roboto, sans-serif';

/** The weight of the nation names: Barlow Condensed's ExtraBold. */
export const NAME_WEIGHT = 800;
/** The weight of the city names. */
export const CITY_WEIGHT = 700;
/** The weight of a formation's name on its tag, under its men in the cities' weight (R472). */
export const TAG_WEIGHT = 500;

/**
 * Loads the faces the canvases draw with: a canvas asks for no font of its own, and text drawn and
 * measured before the face is there is the fallback's. Resolves when all are in (or failed).
 */
export function loadMapFonts(): Promise<void> {
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts?.load) return Promise.resolve();
  return Promise.all([fonts.load(`${NAME_WEIGHT} 32px "Barlow Condensed"`), fonts.load(`${CITY_WEIGHT} 12px Barlow`), fonts.load(`${TAG_WEIGHT} 12px Barlow`)]).then(
    () => undefined,
    () => undefined,
  );
}

/**
 * The face of the numbers on the counters and the markers (ROADMAP R95, ADR-1087, the user's choice): the game's
 * own, Barlow's Bold (Lato's until R455), so that a number is as wide on every machine. It was the system's (Segoe UI here, another
 * elsewhere), and the plates were laid out by this machine's.
 */
export const UNIT_FONT = MAP_FONT;

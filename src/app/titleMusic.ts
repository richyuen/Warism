/**
 * The title screen's music (ROADMAP R321b, ADR-1225 (10)): the peace layer, at the settings' main and music volumes.
 *
 * A sound of the game's own with the music alone wired: no statistics reach it, so its tension is 0 and the layers
 * read the peace alone; nothing asks it for a cue or an interface sound. It sounds once the browser lets the page: at
 * once where it does (back from a game by Main menu, in Chromium), else by a press on the title that starts no game.
 * A press that starts one sounds nothing here: the audio is asked for on the click, after the control's own handler,
 * and a start has by then said the page is leaving (`leave`); the game's page tries its own audio as it opens (R298).
 * Leaving lets the music go: no note more is given, and the page's end takes what sounds.
 */
import { loadMusicVolume, loadVolume } from './settings';
import { markPress, Sound } from './sound';

/** The controls a key pressed on them clicks: the click is what asks for the audio, as a pointer's does. */
const CLICKED_BY_KEY = 'button, a, input, select, textarea, summary, [role="radio"], [role="button"]';

export interface TitleMusic {
  /** The title's sound (tests read its music). */
  sound: Sound;
  /** A game is opening: no note more, and no press from now on asks for the audio. */
  leave(): void;
}

export function startTitleMusic(): TitleMusic {
  const sound = new Sound();
  // The volumes as the game's settings load them (defaults, the old keys carried over): the main volume, the music's,
  // and the music on unless its volume is 0. The title has no control of them. (Not the settings themselves: they
  // size the interface for a game, and the title has its own size.)
  const [volume, music] = [loadVolume(), loadMusicVolume()];
  sound.volume = volume;
  sound.muted = volume === 0;
  sound.musicVolume = music;
  sound.musicOn = music > 0;
  let leaving = false;
  const ask = (): void => {
    if (!leaving) sound.unlock();
  };
  // Every press marked first, the start's too (R333): the game it opens may sound at once (`pressCarried`); the audio
  // is asked for below, after the control's own handler.
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, markPress, { capture: true });
  // In the bubble phase at the window: a control's own handler has run.
  window.addEventListener('click', ask);
  window.addEventListener('keydown', (e) => {
    if (!(e.target instanceof Element && e.target.closest(CLICKED_BY_KEY))) ask();
  });
  // Back by the browser's own button a page may be brought back as it was left (its back-forward cache): left, with its
  // music off, and no press would undo that. Such a page is the title again.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || !leaving) return;
    leaving = false;
    sound.musicOn = music > 0;
  });
  sound.tryEarly();
  return {
    sound,
    leave: () => {
      leaving = true;
      sound.musicOn = false;
    },
  };
}

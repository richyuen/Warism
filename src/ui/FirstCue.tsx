import { useEffect, useState } from 'preact/hooks';
import { t } from './i18n';

/** Set by the title screen as a game is started from it; read once by the game's page (ROADMAP R113). */
export const CUE_ASKED = 'warsim.cueAsked';
/** Kept once the cue was closed or the game resumed: it is not shown again. */
export const CUE_SEEN = 'warsim.cueSeen';

/** Which start was chosen (ROADMAP R278): the form's ('1'), one to watch, one to play. Each has its own words, once. */
export type CueKind = '1' | 'watch' | 'play';
const seenKey = (k: CueKind): string => (k === '1' ? CUE_SEEN : `${CUE_SEEN}.${k}`);
/** A start to watch runs while its cue is read: it goes by itself after this long. */
const WATCH_CUE_MS = 30_000;

/** Marks the game about to open as one started from the title screen (the cue is for those; a link to a game has none). */
export function askCue(kind: CueKind = '1'): void {
  try {
    if (localStorage.getItem(seenKey(kind)) === null) sessionStorage.setItem(CUE_ASKED, kind);
    else sessionStorage.removeItem(CUE_ASKED);
  } catch {
    // No storage: no cue.
  }
}

function wanted(): CueKind | null {
  try {
    const k = sessionStorage.getItem(CUE_ASKED);
    return (k === '1' || k === 'watch' || k === 'play') && localStorage.getItem(seenKey(k)) === null ? k : null;
  } catch {
    return null;
  }
}

/**
 * A first cue (ROADMAP R113, ADR-1102): the first game a player starts from the title screen opens paused on a world
 * of counters with nothing to say what can be done. Three lines under the clock, once: closed by its button or by
 * the first Resume, and not shown again. It takes no click but on its button: the map under it is the map.
 */
export function FirstCue({ paused, phone = false }: { paused: boolean; /** A phone's words: tap and pinch, not click and scroll (R156). */ phone?: boolean }) {
  const [shown, setShown] = useState(wanted);
  const close = (): void => {
    setShown(null);
    try {
      if (shown) localStorage.setItem(seenKey(shown), '1');
      sessionStorage.removeItem(CUE_ASKED);
    } catch {
      // No storage: gone for this page.
    }
  };
  // The game resumed: the player has found the clock.
  useEffect(() => {
    if (shown && shown !== 'watch' && !paused) close();
  }, [paused, shown]);
  useEffect(() => {
    if (shown !== 'watch') return;
    const timer = setTimeout(close, WATCH_CUE_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  return (
    <aside class="first-cue" data-testid="first-cue" role="note">
      <ul>
        {shown === 'watch' ? (
          <>
            <li>{t('cue.watch')}</li>
            <li>{t(phone ? 'cue.watchTake.touch' : 'cue.watchTake')}</li>
            <li>{t('cue.watchSpeed')}</li>
          </>
        ) : shown === 'play' ? (
          <>
            <li>{t('cue.play')}</li>
            <li>{t(phone ? 'cue.playArmy.touch' : 'cue.playArmy')}</li>
            <li>{t('cue.resume')}</li>
          </>
        ) : (
          <>
            <li>{t('cue.resume')}</li>
            <li>{t(phone ? 'cue.nation.touch' : 'cue.nation')}</li>
            <li>{t(phone ? 'cue.zoom.touch' : 'cue.zoom')}</li>
          </>
        )}
      </ul>
      <button type="button" class="first-cue-close" data-testid="first-cue-close" title={t('cue.close')} onClick={close}>
        {t('cue.gotIt')}
      </button>
    </aside>
  );
}

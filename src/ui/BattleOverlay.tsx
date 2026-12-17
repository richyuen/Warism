import { useEffect, useRef, useState } from 'preact/hooks';
import type { BattleHandover } from '../shared/battleHandover';
import type { BattleSummary } from '../shared/gameBattle';
import { t } from './i18n';

/**
 * A battle of the game's fought by hand (ADR-1281): the battle diorama in a frame over the whole of the game's
 * page, which waits paused beneath it. The frame is this site's own page; what it says is taken only from that
 * frame and this origin, and only its shape is trusted here (the sim judges the result: `battleResult.ts`).
 */
export interface DioramaResult {
  winner: 0 | 1;
  /** `men` and `lost`: its men at the start and lost, as the diorama's end card counts them (R382). */
  formations: { id: number; elements: { unit: string; strength: number }[]; org: number; retreats: boolean; arrived: boolean; men?: number; lost?: number }[];
  wings: { id: number; unit: string; aircraft: number }[];
}

/** A sea battle's (ADR-1294): by fleet, each element's ships afloat and what the last has taken, and whether the fleet breaks off. */
export interface DioramaSeaResult {
  sea: true;
  winner: 0 | 1;
  fleets: { id: number; breaks: boolean; ships: { e: number; ships: number; wound: number }[] }[];
}

const isSeaResult = (d: Record<string, unknown>): d is Record<string, unknown> & DioramaSeaResult => d['sea'] === true && (d['winner'] === 0 || d['winner'] === 1) && Array.isArray(d['fleets']);
const isResult = (d: Record<string, unknown>): d is Record<string, unknown> & DioramaResult => (d['winner'] === 0 || d['winner'] === 1) && Array.isArray(d['formations']) && Array.isArray(d['wings']);

/** The overlay is shown this long after it was asked for at the latest, whatever its frame says, in ms. */
const SHOWN_BY = 6000;

/**
 * `arrived`: the game's map has come down to the battle (ADR-1286). The frame loads unseen meanwhile; the overlay
 * is shown, and the frame told so, once the map is there and the frame is ready (`onReady`, with a ball's width in its
 * own view). `handover` is asked then: the size
 * the map's balls have, which the frame's camera opens at (ROADMAP R395), under a wisp of cloud as one picture goes
 * into the other. `leaving`: the frame's camera goes back up there and it fades out again.
 */
export function BattleOverlay({ address, done, arrived, leaving, game, onReady, handover, onResult, onClose }: { address: string; done: { winner: 0 | 1 } | null; arrived: boolean; leaving: boolean; onReady: (home: number | null) => void; handover: () => BattleHandover; game?: BattleSummary['game']; onResult: (r: DioramaResult | DioramaSeaResult) => void; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const shown = arrived && ready;
  // Once: by the frame's own word, or after SHOWN_BY without it.
  const told = useRef(false);
  const isReady = (home: number | null): void => {
    if (told.current) return;
    told.current = true;
    setReady(true);
    onReady(home);
  };
  useEffect(() => {
    const late = setTimeout(() => isReady(null), SHOWN_BY);
    return () => clearTimeout(late);
  }, []);
  useEffect(() => {
    if (shown) frame.current?.contentWindow?.postMessage({ source: 'warism-game', kind: 'show', map: handover() }, location.origin);
  }, [shown]);
  useEffect(() => {
    if (leaving) frame.current?.contentWindow?.postMessage({ source: 'warism-game', kind: 'rise' }, location.origin);
  }, [leaving]);
  // The same battle left to the game, once reckoned and the frame can hear it (ADR-1288): for its end card.
  useEffect(() => {
    if (game && ready) frame.current?.contentWindow?.postMessage({ source: 'warism-game', kind: 'left', game }, location.origin);
  }, [game, ready]);
  useEffect(() => {
    const heard = (e: MessageEvent): void => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as Record<string, unknown> | null;
      if (typeof d !== 'object' || d === null || d['source'] !== 'warism-diorama') return;
      if (d['kind'] === 'result' && isSeaResult(d)) onResult({ sea: true, winner: d.winner, fleets: d.fleets });
      else if (d['kind'] === 'result' && isResult(d)) onResult({ winner: d.winner, formations: d.formations, wings: d.wings });
      else if (d['kind'] === 'close') onClose();
      else if (d['kind'] === 'ready') isReady(typeof d['ballPx'] === 'number' && d['ballPx'] > 0 ? d['ballPx'] : null);
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, [onResult, onClose]);
  return (
    <>
      <div class={`battle-overlay${shown ? ' shown' : ''}${leaving ? ' leaving' : ''}`} data-testid="battle-overlay" data-shown={shown ? '1' : '0'} data-done={done ? String(done.winner) : ''}>
        <div class="battle-overlay-bar">
          <span data-testid="battle-overlay-note">{done ? t(done.winner === 0 ? 'diorama.done.won' : 'diorama.done.lost') : t('diorama.note')}</span>
          <button class="god-btn" data-testid="battle-overlay-leave" title={done ? '' : t('diorama.leave.title')} onClick={onClose}>
            {done ? t('diorama.back') : t('diorama.leave')}
          </button>
        </div>
        <iframe ref={frame} src={address} title={t('formation.toDiorama')} data-testid="battle-overlay-frame" />
      </div>
      {shown ? <div key={leaving ? 'out' : 'in'} class={leaving ? 'battle-wisp out' : 'battle-wisp'} aria-hidden="true" /> : null}
    </>
  );
}

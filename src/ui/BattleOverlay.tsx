import { useEffect, useRef, useState } from 'preact/hooks';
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
 * is shown, and the frame told so, once the map is there and the frame is ready. `leaving`: it fades out again.
 */
export function BattleOverlay({ address, done, arrived, leaving, game, onResult, onClose }: { address: string; done: { winner: 0 | 1 } | null; arrived: boolean; leaving: boolean; game?: BattleSummary['game']; onResult: (r: DioramaResult | DioramaSeaResult) => void; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const shown = arrived && ready;
  useEffect(() => {
    const late = setTimeout(() => setReady(true), SHOWN_BY);
    return () => clearTimeout(late);
  }, []);
  useEffect(() => {
    if (shown) frame.current?.contentWindow?.postMessage({ source: 'warism-game', kind: 'show' }, location.origin);
  }, [shown]);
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
      else if (d['kind'] === 'ready') setReady(true);
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, [onResult, onClose]);
  return (
    <div class={`battle-overlay${shown && !leaving ? ' shown' : ''}`} data-testid="battle-overlay" data-shown={shown ? '1' : '0'} data-done={done ? String(done.winner) : ''}>
      <div class="battle-overlay-bar">
        <span data-testid="battle-overlay-note">{done ? t(done.winner === 0 ? 'diorama.done.won' : 'diorama.done.lost') : t('diorama.note')}</span>
        <button class="god-btn" data-testid="battle-overlay-leave" title={done ? '' : t('diorama.leave.title')} onClick={onClose}>
          {done ? t('diorama.back') : t('diorama.leave')}
        </button>
      </div>
      <iframe ref={frame} src={address} title={t('formation.toDiorama')} data-testid="battle-overlay-frame" />
    </div>
  );
}

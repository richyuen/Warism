import { useEffect, useRef } from 'preact/hooks';
import { t } from './i18n';

/**
 * A battle of the game's fought by hand (ADR-1281): the battle diorama in a frame over the whole of the game's
 * page, which waits paused beneath it. The frame is this site's own page; what it says is taken only from that
 * frame and this origin, and only its shape is trusted here (the sim judges the result: `battleResult.ts`).
 */
export interface DioramaResult {
  winner: 0 | 1;
  formations: { id: number; elements: { unit: string; strength: number }[]; org: number; retreats: boolean; arrived: boolean }[];
  wings: { id: number; unit: string; aircraft: number }[];
}

const isResult = (d: Record<string, unknown>): d is Record<string, unknown> & DioramaResult => (d['winner'] === 0 || d['winner'] === 1) && Array.isArray(d['formations']) && Array.isArray(d['wings']);

export function BattleOverlay({ address, done, onResult, onClose }: { address: string; done: { winner: 0 | 1 } | null; onResult: (r: DioramaResult) => void; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const heard = (e: MessageEvent): void => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as Record<string, unknown> | null;
      if (typeof d !== 'object' || d === null || d['source'] !== 'warism-diorama') return;
      if (d['kind'] === 'result' && isResult(d)) onResult({ winner: d.winner, formations: d.formations, wings: d.wings });
      else if (d['kind'] === 'close') onClose();
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, [onResult, onClose]);
  return (
    <div class="battle-overlay" data-testid="battle-overlay" data-done={done ? String(done.winner) : ''}>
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

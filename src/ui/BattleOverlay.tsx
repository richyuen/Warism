import { useEffect, useRef, useState } from 'preact/hooks';
import type { BattleHandover } from '../shared/battleHandover';
import type { BattleSummary } from '../shared/gameBattle';
import { CLOUD_SHEETS, paintClouds } from './clouds';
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

/** The overlay is shown this long after its frame was asked for at the latest, whatever that says, in ms: a slow line loads the models under the clouds, with a way back. */
const SHOWN_BY = 30000;
/** The clouds are closed this long after the map has landed (the style's 0.45 s and a frame or two), in ms. */
const CLOSED_MS = 500;
/** And they part this long after the frame was told to show at the latest, in ms: a frame that never said it was ready. */
const DRAWN_BY = 2000;
/** One that said so is alive and will say it has drawn: it is waited for this long, a slow machine's two frames (ROADMAP R426). */
const DRAWN_LATE = 15000;
/** They are flown out of by then (the style's 1 s), in ms. */
const PARTED_MS = 1100;

/**
 * `landed`: the game's map has come down to the battle. Clouds close over it, and only then is the frame loaded
 * (ROADMAP R396): loading holds the whole page, but not a movement of the style's already under way, so the clouds drift
 * on. `arrived`: the frame is ready (`onReady`, with a ball's width in its own view) and the map no closer than it. The
 * overlay is shown then, and the frame told so with the size the map's balls have (`handover`, R395), and, its
 * picture from there drawn, the clouds part. `leaving`: the frame's camera goes back up, the clouds close over it and part from the map.
 */
export function BattleOverlay({ address, done, landed, arrived, leaving, game, onReady, handover, onResult, onClose }: { address: string; done: { winner: 0 | 1 } | null; landed: boolean; arrived: boolean; leaving: boolean; onReady: (home: number | null) => void; handover: () => BattleHandover; game?: BattleSummary['game']; onResult: (r: DioramaResult | DioramaSeaResult) => void; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const shown = arrived && ready;
  // Once: by the frame's own word, or after SHOWN_BY without it.
  const told = useRef(false);
  const alive = useRef(false);
  const isReady = (home: number | null, byFrame = false): void => {
    if (told.current) return;
    told.current = true;
    alive.current = byFrame;
    setReady(true);
    onReady(home);
  };
  const sheets = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => paintClouds(sheets.current), []);
  const [loads, setLoads] = useState(false);
  useEffect(() => {
    if (!landed) return undefined;
    const closed = setTimeout(() => setLoads(true), CLOSED_MS);
    return () => clearTimeout(closed);
  }, [landed]);
  useEffect(() => {
    if (!loads) return undefined;
    const late = setTimeout(() => isReady(null), SHOWN_BY);
    return () => clearTimeout(late);
  }, [loads]);
  // The clouds part once the frame has drawn the view it was told to take: before, its last one showed for a moment.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    if (!shown) return undefined;
    const late = setTimeout(() => setDrawn(true), alive.current ? DRAWN_LATE : DRAWN_BY);
    return () => clearTimeout(late);
  }, [shown]);
  const clouds = leaving ? (shown ? 'out' : 'away') : drawn ? 'away' : landed ? 'closed' : 'none';
  // Flown out of, they are taken away: five sheets over the whole view would go on being moved under the battle.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    setGone(false);
    if (clouds !== 'away') return undefined;
    const past = setTimeout(() => setGone(true), PARTED_MS);
    return () => clearTimeout(past);
  }, [clouds]);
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
      else if (d['kind'] === 'shown') setDrawn(true);
      else if (d['kind'] === 'failed') isReady(null);
      else if (d['kind'] === 'ready') isReady(typeof d['ballPx'] === 'number' && d['ballPx'] > 0 ? d['ballPx'] : null, true);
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
        {/* Left from under the clouds, the frame goes at once: loading on, it held the page the map comes back on (ADR-1347). */}
        {loads && (shown || !leaving) ? <iframe ref={frame} src={address} title={t('formation.toDiorama')} data-testid="battle-overlay-frame" /> : null}
      </div>
      <div class={`battle-clouds ${clouds}${gone && clouds === 'away' ? ' gone' : ''}`} data-testid="battle-clouds" data-clouds={clouds}>
        <div class="battle-clouds-haze" aria-hidden="true" />
        <div class="battle-clouds-flight" aria-hidden="true">
          {Array.from({ length: CLOUD_SHEETS }, (_, k) => (
            <canvas key={k} ref={(sheet) => void (sheets.current[k] = sheet)} style={{ '--sheet': k }} />
          ))}
        </div>
        {clouds === 'closed' && !shown ? (
          <div class="battle-clouds-note" role="status">
            <span data-testid="battle-preparing">{t('diorama.preparing')}</span>
            <button class="god-btn" data-testid="battle-preparing-leave" title={t('diorama.leave.title')} onClick={onClose}>
              {t('diorama.leave')}
            </button>
          </div>
        ) : null}
      </div>
    </>
  );
}

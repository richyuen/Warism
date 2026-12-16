import type { BattleSummary } from '../shared/gameBattle';
import { displayName, t, type MessageKey } from './i18n';

const num = (n: number): string => Math.round(n).toLocaleString('en-US');
/** The game's line, "1 day" for one (R352). */
const gameKey = (over: boolean, days: number): MessageKey =>
  days === 1 ? (over ? 'diorama.summary.gameOneDay' : 'diorama.summary.gameOnOneDay') : over ? 'diorama.summary.game' : 'diorama.summary.gameOn';

/** The battle's name: a land battle's by its place, a sea battle's off its place and on its sea (R387). */
const titleOf = (s: BattleSummary): string => {
  const waters = s.atSea?.waters ?? '';
  if (s.atSea && s.place) return waters ? t('diorama.summary.titleSeaIn', { place: s.place, waters }) : t('diorama.summary.titleSea', { place: s.place });
  if (waters) return t('diorama.summary.titleWaters', { waters });
  return s.place ? t('diorama.summary.title', { place: s.place }) : t('diorama.summary.titleNoPlace');
};

/** The game's line in the card's measure: men where both count them, else strengths (R382). */
const gameLine = (g: { before: number; left: number; menBefore?: number; menLeft?: number }, men: boolean): { lost: string; before: string } => {
  const before = men && g.menBefore !== undefined && g.menLeft !== undefined ? g.menBefore : g.before;
  const left = men && g.menBefore !== undefined && g.menLeft !== undefined ? g.menLeft : g.left;
  return { lost: num(before - left), before: num(before) };
};

/**
 * What a battle fought by hand cost (ADR-1287): shown over the map once the player is back in the game, until
 * dismissed. The player's side first; each formation that fought, with what it has left of what it had: its men, as
 * the diorama's end card counts them (R382), where the result gave them; else the sum of its elements' strengths, or a
 * fleet's ships. The game's line beside it in men where the game counted them (R352).
 */
export function BattleSummaryCard({ summary, onGo, onClose }: { summary: BattleSummary; onGo: (formation: number) => void; onClose: () => void }) {
  return (
    <div class="battle-summary" data-testid="battle-summary" role="status">
      <div class="battle-summary-head">
        <strong>{titleOf(summary)}</strong>
        <span class={summary.winner === 0 ? 'battle-summary-won' : 'battle-summary-lost'}>{t(summary.winner === 0 ? 'diorama.summary.won' : 'diorama.summary.lost')}</span>
        <button class="panel-close" data-testid="battle-summary-close" aria-label={t('diorama.summary.close')} onClick={onClose}>
          ×
        </button>
      </div>
      <div class="battle-summary-sides">
        {summary.sides.map((s, i) => (
          <div class="battle-summary-side" key={i} data-testid={`battle-summary-side-${i}`}>
            <div class="battle-summary-name">
              {displayName(s.name)}: {t(summary.men ? 'diorama.summary.lostOfMen' : 'diorama.summary.lostOf', { lost: num(s.before - s.left), before: num(s.before) })}
            </div>
            {summary.game?.sides[i] ? (
              <div class="battle-summary-game" data-testid={`battle-summary-game-${i}`}>
                {t(gameKey(summary.game.over, Math.max(1, Math.round(summary.game.hours / 24))), { ...gameLine(summary.game.sides[i], summary.men === true), days: Math.max(1, Math.round(summary.game.hours / 24)) })}
              </div>
            ) : null}
            {s.formations.map((f) => (
              <button class="battle-summary-row" key={f.id} disabled={i !== 0 || f.left === 0} onClick={() => onGo(f.id)}>
                <span>{t(`template.${f.template}` as MessageKey)}</span>
                <span>{f.left === 0 ? t('diorama.summary.destroyed') : t('diorama.summary.left', { left: num(f.left), before: num(f.before) })}</span>
                <span>{f.left > 0 && f.retreats ? t('diorama.summary.retreats') : ''}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

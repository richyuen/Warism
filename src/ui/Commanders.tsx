/** The commanders in the panels (ROADMAP R553b, ADR-1449): a nation's in its Overview, a formation's in its own panel, where the player calls one of theirs to it. */
import type { CommanderStat } from '../shared/protocol';
import { t, type MessageKey } from './i18n';

const nameOf = (c: CommanderStat): string => t(c.nameKey as MessageKey);
/** What the fire of a camp he leads is the better for: "+30%". */
const worthOf = (c: CommanderStat): string => `+${Math.round((c.worth - 1) * 100)}%`;
const daysOf = (n: number, one: MessageKey, many: MessageKey, more: Record<string, string> = {}): string => t(n === 1 ? one : many, { n, ...more });

/** What he does now: with an army (its name, if it is known), on his way, a prisoner. */
function doing(c: CommanderStat, nationName: (id: number) => string): string {
  if (c.state === 'prisoner') return daysOf(c.days, 'commander.prisoner.one', 'commander.prisoner', { nation: nationName(c.captor) });
  if (c.state === 'riding') return daysOf(Math.max(1, c.days), 'commander.riding.one', 'commander.riding');
  return worthOf(c);
}

/** A nation's commanders, each with what he is worth or what became of him; a click on one opens his formation and follows him. */
export function CommanderList({ men, nationName, onOpen }: { men: readonly CommanderStat[]; nationName: (id: number) => string; onOpen: ((row: number, formation: number) => void) | null }) {
  return (
    <div class="panel-block panel-heroes" data-testid="panel-commanders">
      <div class="panel-sub">{t('panel.commanders')}</div>
      {men.map((c) => (
        <button
          key={c.row}
          type="button"
          class="panel-row hero-row"
          data-testid="commander-row"
          data-row={c.row}
          data-state={c.state}
          data-formation={c.formation}
          disabled={c.formation === 0 || !onOpen}
          title={c.formation !== 0 ? t('panel.commanderOpen', { name: nameOf(c), pct: Math.round((c.worth - 1) * 100) }) : undefined}
          onClick={() => c.formation !== 0 && onOpen?.(c.row, c.formation)}
        >
          <span class="hero-name">{nameOf(c)}</span>
          <span class="hero-return" data-testid="commander-doing">
            {doing(c, nationName)}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * A formation's commander: who is with it, and who is on his way to it. Of a formation of the nation played (`onSend`), one can be called to it, and one who was called is let go where he is of
 * the most use.
 */
export function CommanderRows({ formation, men, onSend }: { formation: number; men: readonly CommanderStat[]; onSend: ((row: number, formation: number) => void) | null }) {
  const here = men.filter((c) => c.formation === formation && c.state === 'with');
  const coming = men.filter((c) => c.formation === formation && c.state === 'riding');
  const others = men.filter((c) => c.formation !== formation && c.state !== 'prisoner');
  if (here.length + coming.length === 0 && (!onSend || others.length === 0)) return null;
  return (
    <>
      {[...here, ...coming].map((c) => (
        <div key={c.row} class="panel-row" data-testid="formation-commander" data-row={c.row} data-state={c.state} title={t('formation.commander.title', { pct: Math.round((c.worth - 1) * 100) })}>
          <span>{t(c.state === 'with' ? 'formation.commander' : 'formation.commander.coming')}</span>
          <span>
            {nameOf(c)} <span class="commander-worth">{c.state === 'with' ? worthOf(c) : daysOf(Math.max(1, c.days), 'commander.riding.one', 'commander.riding')}</span>
            {onSend && c.kept ? (
              <button type="button" class="nation-chip commander-free" data-testid="commander-free" title={t('formation.commander.free.title')} onClick={() => onSend(c.row, 0)}>
                {t('formation.commander.free')}
              </button>
            ) : null}
          </span>
        </div>
      ))}
      {onSend && others.length > 0 ? (
        <label class="panel-row commander-call" title={t('formation.commander.call.title')}>
          <span>{t('formation.commander.call')}</span>
          <select
            data-testid="commander-call"
            value=""
            onChange={(e) => {
              const el = e.currentTarget as HTMLSelectElement;
              if (el.value !== '') onSend(Number(el.value), formation);
              el.value = '';
            }}
          >
            <option value="">{t('formation.commander.call.none')}</option>
            {others.map((c) => (
              <option key={c.row} value={String(c.row)}>
                {nameOf(c)} {worthOf(c)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </>
  );
}

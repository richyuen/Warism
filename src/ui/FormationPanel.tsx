import { ofItsTime } from '../shared/arms';
import type { CommanderStat, FormationDetail } from '../shared/protocol';
import { CommanderRows } from './Commanders';
import { t, type MessageKey } from './i18n';
import { displayName } from './NationPanel';
import { voyageText, waitText as waitOf } from './voyageText';

const num = (v: number): string => Math.round(v).toLocaleString('en-US');
/** A template's fuel figure: tenths below ten (the motorised division's 4.6), else whole. */
const fuel = (v: number): string => (v < 10 ? String(Math.round(v * 10) / 10) : num(v));
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/**
 * The formation panel (PLAN 2.14b): what a click on a formation opens, at any zoom that shows
 * formations. Its name and kind, whose it is, its men against a whole one's, its supply and its
 * org, the fuel it burns on the march (PLAN 3.2d: it has no fuel level of its own, the supply is
 * what it burns), whether it is in contact or on the march, the way to where it fights (PLAN
 * 3.11b: a block behind its side's front has no enemy in a close view), and its elements by unit type; a fleet
 * with carriers, the wings aboard and their missions (PLAN 7.151). The
 * numbers are the sim's
 * (`FormationDetail`), asked for again as the game goes on. It stands where the nation panel
 * stands; the nation's chip leads back to that one.
 */
export function FormationPanel({
  info,
  name,
  kind,
  nation,
  flagUrl,
  onNation,
  onFight,
  onDiorama = null,
  preparing = false,
  fightOver = false,
  onClose,
  notice = null,
  noticeDate = null,
  noticeOld,
  escort = null,
  aiBack = false,
  commanders = [],
  onCommander = null,
  garrison = null,
  compact = false,
  onExpand,
}: {
  /** Null while the first answer is on its way. */
  info: FormationDetail | null;
  /** The name as the map's tag has it, and the template's name. */
  name: string;
  kind: string;
  nation: { id: number; name: string; color: number } | null;
  flagUrl: string | null;
  onNation: (id: number) => void;
  /** To where it fights (PLAN 3.11b): the button stands by the status of a formation in contact. */
  onFight: () => void;
  /** Its fight in the battle diorama (ADR-1280; a fleet's at sea, ADR-1294), or null: not offered (not the player's). */
  onDiorama?: (() => void) | null;
  /** The battle is on its way (ROADMAP R396): the button says so. */
  preparing?: boolean;
  /** Its "Fight this battle" found the battle over (ROADMAP R353): said where the button was. */
  fightOver?: boolean;
  onClose: () => void;
  /**
   * Folded to its head (ROADMAP R393, ADR-1314: on a phone, opened by a tap on the map): its flag, its name, "Fight this
   * battle" as its sword alone, the close; what its last press or order came to under it. A press on its name
   * (`onExpand`) unfolds it.
   */
  compact?: boolean;
  onExpand?: () => void;
  /** What became of the player's last order of it (PLAN 4.9c), or null. */
  notice?: string | null;
  /**
   * The notice's date, as the ticker writes one, and whether it is old: past NOTICE_OLD_HOURS it is history, drawn
   * muted (ROADMAP R58c; critic run 59, R59-N2: "the landing is over" in orange 11 days on, read as live news).
   */
  noticeDate?: string | null;
  /** Asked while the panel draws (ADR-1243): it reads the game's hour, and so the panel, not the interface's root, follows it. */
  noticeOld?: (() => boolean) | undefined;
  /** The player's land formation (ROADMAP R17d): whether its orders over the sea take an escort, and the change; the setting's, remembered. */
  escort?: { on: boolean; onChange: (on: boolean) => void } | null;
  /**
   * A fleet the player ordered, its order done and the AI's navy running it again (ROADMAP R35d; critic run 43: R31d
   * hands a player's empty transports back to the AI, and nothing showed it): said under its status.
   */
  aiBack?: boolean;
  /** Its nation's commanders (ROADMAP R553b): who is with it, and, with `onCommander` (a formation of the nation played), who can be called to it (`formation` 0: let go). */
  commanders?: readonly CommanderStat[];
  onCommander?: ((row: number, formation: number) => void) | null;
  /** The day until which the AI of the player's nation leaves this garrison of theirs where it stands (ROADMAP R539), or null: said under its status. */
  garrison?: string | null;
}) {
  const row = (label: MessageKey, value: string, testid: string) => (
    <div class="panel-row">
      <span>{t(label)}</span>
      <span data-testid={testid}>{value}</span>
    </div>
  );
  // On the retreat it takes no order (PLAN 3.7m): the status says so, and for how long.
  // A voyage over the sea (ROADMAP R17c): to its port, waiting there for its transports, at sea, landed.
  const voyage = info?.voyage ?? null;
  const status =
    info && info.retreat > 0
      ? t('formation.status.retreat', { n: info.retreat })
      : voyage && !info?.engaged
        ? voyageText(voyage)
        : t(info?.engaged ? 'formation.status.engaged' : info?.moving ? (info.rail ? 'formation.status.rail' : 'formation.status.moving') : 'formation.status.holding');
  // At its port, waiting for the rest of its landing (ROADMAP R22c, R33b): how many, and how far the last.
  const waitText = waitOf(voyage);
  const old = notice !== null && noticeOld !== undefined && noticeOld();
  const byHand = !fightOver && info?.fight && info.byHand && onDiorama ? onDiorama : null;
  const noticeRow = notice ? (
    <div class={old ? 'panel-row formation-notice old' : 'panel-row formation-notice'} data-testid="formation-notice" data-old={old ? '1' : '0'} role="status">
      {noticeDate ? <span class="formation-notice-date">{noticeDate}</span> : null}
      {noticeDate ? ' ' : null}
      {notice}
    </div>
  ) : null;
  const overRow =
    fightOver && onDiorama ? (
      <div class="formation-diorama-over" data-testid="formation-diorama-over" role="status">
        {t('formation.toDiorama.over')}
      </div>
    ) : null;
  if (compact)
    return (
      <aside class="nation-panel formation-panel compact" data-testid="formation-panel" data-formation={info?.id ?? 0} data-compact="1">
        <div class="panel-head">
          {flagUrl ? <img class="panel-flag" data-testid="formation-flag" src={flagUrl} alt="" width={36} height={24} /> : <span class="panel-swatch" style={{ background: hex(nation?.color ?? 0x777777) }} />}
          <button type="button" class="panel-name panel-expand" data-testid="formation-name" aria-expanded="false" title={t('panel.expand')} onClick={onExpand}>
            {name}
          </button>
          {byHand ? (
            <button type="button" class="formation-diorama-icon" data-testid="formation-diorama" aria-busy={preparing} aria-label={t('formation.toDiorama')} title={t('formation.toDiorama.title')} onClick={byHand}>
              {'⚔'}
            </button>
          ) : null}
          <button class="panel-close" data-testid="formation-close" aria-label={t('formation.close')} onClick={onClose}>
            ×
          </button>
        </div>
        {overRow}
        {noticeRow}
      </aside>
    );
  return (
    <aside class="nation-panel formation-panel" data-testid="formation-panel" data-formation={info?.id ?? 0}>
      <div class="panel-head">
        {flagUrl ? <img class="panel-flag" data-testid="formation-flag" src={flagUrl} alt="" width={36} height={24} /> : <span class="panel-swatch" style={{ background: hex(nation?.color ?? 0x777777) }} />}
        <span class="panel-name" data-testid="formation-name">
          {name}
        </span>
        <button class="panel-close" data-testid="formation-close" aria-label={t('formation.close')} onClick={onClose}>
          ×
        </button>
      </div>
      {overRow ??
        (byHand ? (
          <button class="formation-diorama" data-testid="formation-diorama" title={t('formation.toDiorama.title')} aria-busy={preparing} onClick={byHand}>
            {'⚔'} {t(preparing ? 'diorama.preparing' : 'formation.toDiorama')}
          </button>
        ) : null)}
      <div class="panel-row">
        <span>{t('formation.kind')}</span>
        <span data-testid="formation-kind">{kind}</span>
      </div>
      <div class="panel-row">
        <span>{t('formation.nation')}</span>
        {nation ? (
          <button class="nation-chip" data-testid="formation-nation" onClick={() => onNation(nation.id)}>
            <span class="chip-swatch" style={{ background: hex(nation.color) }} />
            {displayName(nation.name)}
          </button>
        ) : (
          <span>—</span>
        )}
      </div>
      {info ? (
        <>
          {/* A hero's health (ROADMAP R11): its men stay whole while it is hurt (ADR-787). */}
          {info.health !== undefined ? (
            <div class="panel-row">
              <span>{t('formation.health')}</span>
              <span class="hero-health" data-testid="formation-health">
                <span class="hero-bar">
                  <span class={info.health > 0.5 ? 'hero-fill' : info.health > 0.25 ? 'hero-fill warn' : 'hero-fill low'} style={{ width: `${Math.round(info.health * 100)}%` }} />
                </span>
                {Math.round(info.health * 100)}%
              </span>
            </div>
          ) : null}
          <CommanderRows formation={info.id} men={commanders} onSend={onCommander} />
          {row('formation.strength', info.full > 0 ? t('formation.strengthOf', { n: num(info.strength), full: num(info.full) }) : num(info.strength), 'formation-strength')}
          {row('formation.supply', `${Math.round(info.supply * 100)}%`, 'formation-supply')}
          {row('formation.org', `${Math.round(info.org * 100)}%`, 'formation-org')}
          {ofItsTime('fuel') ? row('formation.fuel', info.fuel > 0 ? t('formation.fuelPerHour', { n: fuel(info.fuel) }) : t('formation.fuelNone'), 'formation-fuel') : null}
          <div class="panel-row">
            <span>{t('formation.status')}</span>
            <span>
              <span data-testid="formation-status" data-voyage={voyage?.state ?? ''}>
                {status}
              </span>
              {info.fight ? (
                <button class="nation-chip formation-fight" data-testid="formation-fight" title={t('formation.toFight.title')} onClick={onFight}>
                  {'⚔'} {t('formation.toFight')}
                </button>
              ) : null}

            </span>
          </div>
          {waitText ? row('formation.wait', waitText, 'formation-wait') : null}
          {aiBack ? (
            <div class="panel-row formation-ai" data-testid="formation-ai-back">
              {t('formation.aiBack')}
            </div>
          ) : null}
          {garrison !== null ? (
            <div class="panel-row formation-ai" data-testid="formation-garrison">
              {t('formation.garrison', { date: garrison })}
            </div>
          ) : null}
          {escort ? (
            <label class="panel-row formation-escort" title={t('formation.escort.title')}>
              <span>{t('formation.escort')}</span>
              <input type="checkbox" data-testid="formation-escort" checked={escort.on} onChange={(e) => escort.onChange((e.currentTarget as HTMLInputElement).checked)} />
            </label>
          ) : null}
          {noticeRow}
          <div class="panel-sub">{t('formation.elements')}</div>
          <table class="formation-units" data-testid="formation-units">
            <tbody>
              {info.units.map((u) => (
                <tr key={u.nameKey} data-unit={u.nameKey}>
                  <td class="formation-unit-count">{u.elements}×</td>
                  <td>{t(u.nameKey as MessageKey)}</td>
                  <td class="formation-unit-strength">{t('formation.strengthOf', { n: num(u.strength), full: num(u.size) })}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {info.units.length === 0 ? <div class="panel-row">{t('formation.noElements')}</div> : null}
          {info.deck ? (
            <>
              <div class="panel-sub" data-testid="formation-deck-head">
                {t('formation.deck', { n: info.deck.wings.length, carriers: info.deck.carriers })}
              </div>
              <table class="formation-units" data-testid="formation-deck">
                <tbody>
                  {info.deck.wings.map((w) => (
                    <tr key={w.id} data-wing={w.id} data-mission={w.mission ?? 'fleet'}>
                      <td class="formation-unit-count">{num(w.aircraft)}×</td>
                      <td>{t(w.nameKey as MessageKey)}</td>
                      <td class="formation-unit-strength">
                        {t(w.mission ? (`act.mission.${w.mission}` as MessageKey) : 'formation.deck.withFleet')}
                        {w.flying ? `, ${t('act.wingFlying')}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {info.deck.wings.length === 0 ? <div class="panel-row">{t('formation.deck.empty')}</div> : null}
            </>
          ) : null}
        </>
      ) : (
        <div class="panel-row">…</div>
      )}
    </aside>
  );
}

import { useEffect, useState } from 'preact/hooks';
import { tiltStyle } from '../shared/tilt';
import { traitsOf } from '../shared/traits';
import type { EconomyBreakdown } from '../shared/protocol';
import type { NationStat, TechInfo, UnionStat } from '../shared/protocol';
import { ActionsTab, BuildTab, type ActionsTabProps } from './ActionsTab';
import { CommanderList } from './Commanders';
import { GodTab, type GodTabProps } from './GodTab';
import { displayName, fullName, t, type MessageKey } from './i18n';
import en from './i18n/en.json';
import { allianceTitle } from './historyText';
import { traitText } from './traitText';

export { displayName };

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const num = (v: number): string => Math.round(v).toLocaleString('en-US');
const signed = (v: number): string => (v >= 0 ? '+' : '−') + num(Math.abs(v));

/** The most a trait's stamp is turned in the dossier, degrees either way (ROADMAP R458, ADR-1385). */
const STAMP_TILT = 2.5;
/** The most its photograph is turned (R461), degrees. */
const PHOTO_TILT = 5;

type Tab = 'overview' | 'economy' | 'actions' | 'build' | 'god';

/**
 * Left nation panel (PLAN 1.31a): the selected nation's name and colour, then an Overview tab
 * (land, army, alliance, overlord or puppets, enemies) and an Economy tab (income, expenses,
 * balance, treasury, bonus, manpower; what it is researching, PLAN 3.1e). Nation chips select that nation. Actions (bonus −/+,
 * war, peace…) arrive with God Mode and player control (PLAN 1.32/1.33).
 */
export interface ControlProps {
  /** Whether the player controls this nation (PLAN 1.33a). */
  controlled: boolean;
  /** While the historical track runs (ROADMAP R64a): taking the nation ends it, said under the button. */
  endsTrack?: boolean;
  onTake: () => void;
  onRelease: () => void;
}

/** The states of its people that unite (ROADMAP R529): how far the one that leads them has come, who keeps them apart, and who stands by it. */
function unionBlock(nation: NationStat, u: UnionStat, nameOf: (id: number) => string, chip: (id: number) => preact.JSX.Element, row: (key: MessageKey, value: string, id?: string) => preact.JSX.Element) {
  const text = (what: string): string => t(`union.${u.key}.${what}` as MessageKey);
  const states = text('states');
  const lead = u.lead === nation.id;
  const list = (key: MessageKey, ids: readonly number[] | undefined, id: string) =>
    ids && ids.length > 0 ? (
      <>
        <div class="panel-sub panel-sub-inner">{t(key)}</div>
        <div class="chips" data-testid={id}>{ids.map(chip)}</div>
      </>
    ) : null;
  const [year, month, day] = (u.friend?.until ?? '').split('-').map(Number);
  return (
    <div class="panel-block" data-testid="panel-union">
      <div class="panel-sub">{states.charAt(0).toLocaleUpperCase() + states.slice(1)}</div>
      {lead ? row('panel.union.share', `${Math.round((u.share ?? 0) * 100)}%`, 'stat-union-share') : null}
      {u.goal !== undefined ? row('panel.union.goal', `${Math.round(u.goal * 100)}% (${displayName(u.as ?? '')})`, 'stat-union-goal') : null}
      {lead ? null : list('panel.union.lead', [u.lead], 'union-lead')}
      {list('panel.union.keepers', u.keepers, 'union-keepers')}
      {lead ? (
        <>
          {list('panel.union.comes', u.comes, 'union-comes')}
          {list('panel.union.beat', u.beat, 'union-beat')}
        </>
      ) : u.comes || u.beat ? (
        <div class="panel-note" data-testid="union-comes">{t(u.comes ? 'panel.union.itComes' : 'panel.union.itIsBeaten', { lead: nameOf(u.lead) })}</div>
      ) : null}
      {u.friend ? (
        <div class="panel-note" data-testid="union-friend">
          {t(`union.${u.key}.price` in en ? 'panel.union.friend.price' : 'panel.union.friend', {
            friend: nameOf(u.friend.nation),
            against: nameOf(u.friend.against),
            until: t('date.format', { day: day!, month: t(`month.${month}` as MessageKey), year: year! }),
            price: `union.${u.key}.price` in en ? text('price') : '',
          })}
        </div>
      ) : null}
    </div>
  );
}

export function NationPanel({
  strip = false,
  nation,
  byId,
  techs,
  onSelect,
  onChip,
  god,
  control,
  actions,
  flagUrl,
  photoUrl,
  economy,
  onEconomy,
  onGoTo, onHero, onCommander,
  compact = false,
  onExpand,
}: {
  /** "Go to country" brought it: on a short phone it leaves a strip of map for the capital (R186, R190). */
  strip?: boolean;
  nation: NationStat;
  byId: Map<number, NationStat>;
  /** The scenario's techs, for the names and prices of what the nation is researching (PLAN 3.1e). */
  techs: readonly TechInfo[];
  onSelect: (id: number) => void;
  /** A click on a nation chip (PLAN 7.175f): its menu by the chip, at its bottom-left corner (page px); without, it selects the nation. */
  onChip?: ((id: number, x: number, y: number) => void) | null;
  god?: Omit<GodTabProps, 'nation' | 'techs'> | null;
  control?: ControlProps | null;
  /** Actions of the controlled nation (PLAN 1.33b); only for the nation the player controls. */
  actions?: Omit<ActionsTabProps, 'nation'> | null;
  /** The nation's flag as an image URL (PLAN 1.37b). */
  flagUrl?: string | null;
  /** Its countryball as an image, for the photograph in its dossier (ROADMAP R461). */
  photoUrl?: string | null;
  /** Its month in parts (PLAN 7.4f34), asked for by `onEconomy(nation)` while the economy tab is open (0: closed). */
  economy?: EconomyBreakdown | null;
  onEconomy?: (nation: number) => void;
  /** A click on its name (ROADMAP R283): the camera to its capital. */
  onGoTo?: (() => void) | null;
  /** A click on a living hero's row (PLAN 7.184c): its formation opened on the map and followed. */
  onHero?: ((formation: number) => void) | null;
  /** A click on a commander's row (ROADMAP R553b): his formation opened on the map, and he followed. */
  onCommander?: ((row: number, formation: number) => void) | null;
  /**
   * Folded to its head (ROADMAP R393, ADR-1314: on a phone, opened by a tap on the map): its flag, its name and the close,
   * the map left in view. A press on its name (`onExpand`) unfolds it; unfolded, the name goes to the capital (R283).
   */
  compact?: boolean;
  onExpand?: () => void;
}) {
  const [chosen, setTab] = useState<Tab>('overview');
  // The trait whose words are shown (ROADMAP R34h; critic run 32, R32-N2: on a phone, where nothing hovers, the
  // chips were names with no meaning): a tap on its chip; again, or another nation, hides them.
  const [traitOpen, setTraitOpen] = useState<{ nation: number; id: string } | null>(null);
  // The God tab exists only in God Mode (PLAN 1.32b).
  const tab: Tab = (!god && chosen === 'god') || (!actions && (chosen === 'actions' || chosen === 'build')) ? 'overview' : chosen;
  const tabs: Tab[] = ['overview', 'economy', ...(actions ? (['actions', 'build'] as const) : []), ...(god ? (['god'] as const) : [])];
  // The month in parts is asked for while the economy tab is open, of this nation.
  useEffect(() => {
    onEconomy?.(tab === 'economy' ? nation.id : 0);
  }, [tab, nation.id]);
  useEffect(() => () => onEconomy?.(0), []);
  const chip = (id: number) => {
    const n = byId.get(id);
    return (
      <button
        key={id}
        class="nation-chip"
        data-testid="nation-chip"
        data-nation={id}
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          if (onChip) onChip(id, r.left, r.bottom - 8);
          else onSelect(id);
        }}
      >
        <span class="chip-swatch" style={{ background: hex(n?.color ?? 0x777777) }} />
        {n ? displayName(n.name) : `#${id}`}
      </button>
    );
  };
  const row = (label: MessageKey, value: string, testid?: string) => (
    <div class="panel-row">
      <span>{t(label)}</span>
      <span data-testid={testid}>{value}</span>
    </div>
  );
  // How large its name is lettered, so that it stays on its line (R475): the head has room for 15 letters at its largest.
  const nationName = fullName(nation.name);
  const long = [15, 22, 32].filter((n) => nationName.length > n).length || undefined;
  if (compact)
    return (
      <aside class="nation-panel compact" data-testid="nation-panel" data-nation={nation.id} data-compact="1">
        <header class="panel-head">
          {flagUrl ? <img class="panel-flag" data-testid="nation-flag" src={flagUrl} alt="" width={36} height={24} /> : <span class="panel-swatch" style={{ background: hex(nation.color) }} />}
          <button type="button" class="panel-name dossier-name panel-expand" data-testid="nation-name" data-long={long} aria-expanded="false" title={t('panel.expand')} onClick={onExpand}>
            {nationName}
          </button>
          <button class="panel-close" data-testid="nation-close" aria-label={t('panel.close')} onClick={() => onSelect(0)}>
            ×
          </button>
        </header>
      </aside>
    );
  return (
    <>
      {/* The folder's tab (ROADMAP R458): its words from the sheet (`attr`), the name being the panel's own below it. */}
      <div class="dossier-tab" data-testid="dossier-tab" data-label={t('panel.dossier', { name: nationName })} aria-hidden="true" />
    <aside class={strip ? 'nation-panel go-strip' : 'nation-panel'} data-testid="nation-panel" data-nation={nation.id}>
      <header class="panel-head">
        {flagUrl ? <img class="panel-flag" data-testid="nation-flag" src={flagUrl} alt="" width={36} height={24} /> : <span class="panel-swatch" style={{ background: hex(nation.color) }} />}
        {onGoTo ? (
          <button type="button" class="panel-name dossier-name panel-goto" data-testid="nation-name" data-long={long} title={t('panel.goToCapital')} onClick={onGoTo}>
            {nationName}
          </button>
        ) : (
          <span class="panel-name dossier-name" data-testid="nation-name" data-long={long}>
            {nationName}
          </span>
        )}
        <button class="panel-close" data-testid="nation-close" aria-label={t('panel.close')} onClick={() => onSelect(0)}>
          ×
        </button>
      </header>
      {control ? (
        control.controlled ? (
          <button type="button" class="god-btn panel-control" data-testid="release-control" onClick={control.onRelease}>
            {t('player.release')}
          </button>
        ) : (
          <>
            <button type="button" class="god-btn panel-control panel-take" data-testid="take-control" title={control.endsTrack ? t('track.endsItWars') : undefined} onClick={control.onTake}>
              {t('player.take')}
            </button>
            {control.endsTrack ? (
              <p class="panel-note panel-warn" data-testid="take-ends-track">
                {/* R86d (critic run 71, R71-N4): the wars' sentence once on screen, in the God tools while God Mode is on. */}
                {t(god ? 'track.endsIt' : 'track.endsItWars')}
              </p>
            ) : null}
          </>
        )
      ) : null}
      <nav class="panel-tabs">
        {tabs.map((k) => (
          <button key={k} class={tab === k ? 'tab active' : 'tab'} data-testid={`tab-${k}`} onClick={() => setTab(k)}>
            {t(`panel.${k}` as MessageKey)}
          </button>
        ))}
      </nav>
      {tab === 'actions' && actions ? (
        <ActionsTab nation={nation} {...actions} />
      ) : tab === 'build' && actions ? (
        // The played nation's production on a tab of its own (ROADMAP R53h).
        <BuildTab nation={nation} templates={actions.templates} day={actions.day} onCommand={actions.onCommand} />
      ) : tab === 'god' && god ? (
        <GodTab nation={nation} techs={techs} {...god} />
      ) : tab === 'overview' ? (
        <section data-testid="panel-overview">
          {nation.heroes && nation.heroes.length > 0 ? (
            // Its heroes first (PLAN 7.184c): each its name and its health, or the days until it is back.
            <div class="panel-block panel-heroes" data-testid="panel-heroes">
              <div class="panel-sub">{t('panel.heroes')}</div>
              {nation.heroes.map((h, k) => {
                const name = t(h.nameKey as MessageKey);
                const pct = Math.round(h.health * 100);
                return (
                  <button
                    key={k}
                    type="button"
                    class="panel-row hero-row"
                    data-testid="hero-row"
                    data-formation={h.formation}
                    disabled={h.formation === 0 || !onHero}
                    title={h.formation !== 0 ? t('panel.heroOpen', { name }) : undefined}
                    onClick={() => h.formation !== 0 && onHero?.(h.formation)}
                  >
                    <span class="hero-name">{name}</span>
                    {h.returnDays === null ? (
                      <span class="hero-health" data-testid="hero-health">
                        <span class="hero-bar">
                          <span class={pct > 50 ? 'hero-fill' : pct > 25 ? 'hero-fill warn' : 'hero-fill low'} style={{ width: `${pct}%` }} />
                        </span>
                        {pct}%
                      </span>
                    ) : (
                      <span class="hero-return" data-testid="hero-return">
                        {h.returnDays === 0 ? t(h.waits === 'revival' ? 'panel.heroWaitsRevival' : h.waits === 'port' ? 'panel.heroWaitsPort' : h.waits === 'blockade' ? 'panel.heroWaitsBlockade' : 'panel.heroWaits') : h.returnDays === 1 ? t('panel.heroReturnsOne') : t('panel.heroReturns', { n: h.returnDays })}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : null}
          {nation.commanders && nation.commanders.length > 0 ? (
            <CommanderList men={nation.commanders} nationName={(id) => displayName(byId.get(id)?.name ?? '')} onOpen={onCommander ?? null} />
          ) : null}
          {photoUrl ? (
            // Its photograph (ROADMAP R461), clipped to the sheet beside its traits and its land.
            <span class="dossier-photo" data-testid="dossier-photo" style={tiltStyle(`photo-${nation.id}`, PHOTO_TILT)} aria-hidden="true">
              <img src={photoUrl} alt="" width={52} height={52} />
              <svg class="dossier-clip" viewBox="0 0 12 30" width="12" height="30">
                <path d="M3 9 V23 a3 3 0 0 0 6 0 V6 a4 4 0 0 0 -8 0 V22" />
              </svg>
            </span>
          ) : null}
          {nation.traits !== 0 ? (
            // Its traits (ROADMAP R16), each with what it does on hover, and below them on a tap (R34h).
            <div class="panel-traits" data-testid="panel-traits">
              {traitsOf(nation.traits).map((tr) => {
                const open = traitOpen?.nation === nation.id && traitOpen.id === tr.id;
                return (
                  <button
                    type="button"
                    key={tr.id}
                    class={open ? 'trait-chip open' : 'trait-chip'}
                    data-testid="trait-chip"
                    data-trait={tr.id}
                    style={tiltStyle(`trait-${tr.id}`, STAMP_TILT)}
                    title={traitText(tr, techs)}
                    aria-expanded={open}
                    onClick={() => setTraitOpen(open ? null : { nation: nation.id, id: tr.id })}
                  >
                    {t(tr.nameKey as MessageKey)}
                  </button>
                );
              })}
              {traitsOf(nation.traits)
                .filter((tr) => traitOpen?.nation === nation.id && traitOpen.id === tr.id)
                .map((tr) => (
                  <div key={tr.id} class="trait-desc" data-testid="trait-desc">
                    {traitText(tr, techs)}
                  </div>
                ))}
            </div>
          ) : null}
          {row('panel.land', num(nation.area), 'stat-land')}
          {row('panel.landShare', `${(nation.landShare * 100).toFixed(1)}%`, 'stat-land-share')}
          {row('panel.army', t(nation.formations === 1 ? 'panel.armyOf.one' : 'panel.armyOf', { men: num(nation.men), n: nation.formations }), 'stat-army')}
          {nation.warheads > 0 ? row('panel.warheads', num(nation.warheads), 'stat-warheads') : null}
          {nation.restraint ? (
            // Why a holder at war does not strike (PLAN 7.37f), in its war that weighs most.
            <div class="panel-note" data-testid="nation-restraint" data-reason={nation.restraint.reason}>
              {t(`panel.restraint.${nation.restraint.reason}` as MessageKey, { name: displayName(nation.name), by: displayName(byId.get(nation.restraint.by)?.name ?? '') })}
            </div>
          ) : null}
          {nation.nukeDead > 0 || nation.fallout > 0 ? (
            <div class="panel-block" data-testid="panel-nuclear">
              <div class="panel-sub">{t('panel.nuclearAge')}</div>
              {row('panel.nukeDead', num(nation.nukeDead), 'stat-nuke-dead')}
              {row('panel.falloutCells', num(nation.fallout), 'stat-fallout')}
            </div>
          ) : null}
          {nation.aircraft > 0 || nation.airLost > 0 || nation.bombed > 0 ? (
            <div class="panel-block" data-testid="panel-air">
              <div class="panel-sub">{t('panel.airWar')}</div>
              {row('panel.aircraft', `${num(nation.aircraft)} (${nation.wings})`, 'stat-aircraft')}
              {row('panel.airLost', num(nation.airLost), 'stat-air-lost')}
              {row('panel.bombed', num(nation.bombed), 'stat-bombed')}
            </div>
          ) : null}
          {row('panel.efficiency', `${Math.round(nation.efficiency * 100)}%`)}
          {nation.alliance ? (
            <div class="panel-block" data-testid="panel-alliance">
              <div class="panel-sub" data-testid="alliance-title">{allianceTitle(nation.alliance.name, (byId.get(nation.alliance.founder) ?? byId.get(nation.alliance.leader))?.name ?? null)}</div>
              {row('panel.unity', num(nation.alliance.unity))}
              {nation.alliance.leader !== nation.id ? row('panel.allianceLoyalty', num(nation.alliance.loyalty)) : null}
              {/* Its allies (the user's request, ADR-768): the other members, the leader first. */}
              <div class="panel-sub panel-sub-inner">{t('panel.allies')}</div>
              <div class="chips" data-testid="panel-allies">
                {nation.alliance.members.filter((m) => m !== nation.id).map(chip)}
              </div>
            </div>
          ) : null}
          {nation.overlord !== 0 ? (
            <div class="panel-block" data-testid="panel-overlord">
              <div class="panel-sub">{t('panel.overlord')}</div>
              <div class="chips">{chip(nation.overlord)}</div>
              {row('panel.autonomy', num(nation.autonomy))}
              {row('panel.loyalty', num(nation.loyalty))}
              {row('panel.integration', `${num(nation.integration)}%`)}
              {nation.outgrown ? <p class="panel-note" data-testid="panel-outgrown">{t('panel.outgrown')}</p> : null}
            </div>
          ) : null}
          {nation.puppets.length > 0 ? (
            <div class="panel-block" data-testid="panel-puppets">
              <div class="panel-sub">{t('panel.puppets')}</div>
              <div class="chips">{nation.puppets.map(chip)}</div>
            </div>
          ) : null}
          {nation.guarantees.length > 0 ? (
            <div class="panel-block" data-testid="panel-guarantees">
              <div class="panel-sub">{t('panel.guarantees')}</div>
              <div class="chips">{nation.guarantees.map(chip)}</div>
            </div>
          ) : null}
          {nation.guarantors.length > 0 ? (
            <div class="panel-block" data-testid="panel-guarantors">
              <div class="panel-sub">{t('panel.guarantors')}</div>
              <div class="chips">{nation.guarantors.map(chip)}</div>
            </div>
          ) : null}
          {nation.union ? unionBlock(nation, nation.union, (id) => displayName(byId.get(id)?.name ?? '?'), chip, row) : null}
          <div class="panel-block" data-testid="panel-wars">
            <div class="panel-sub">{t('panel.atWarWith')}</div>
            {nation.enemies.length > 0 ? <div class="chips">{nation.enemies.map(chip)}</div> : <div class="panel-note">{t('panel.atPeace')}</div>}
          </div>
        </section>
      ) : (
        <section data-testid="panel-economy">
          {row('panel.income', num(nation.income), 'stat-income')}
          {row('panel.expenses', num(nation.expenses), 'stat-expenses')}
          {row('panel.balance', signed(nation.income - nation.expenses), 'stat-balance')}
          {row('panel.gold', num(nation.gold), 'stat-gold')}
          {nation.dues && nation.dues.pays > 0 ? row('panel.duesPaid', signed(-nation.dues.pays), 'stat-dues-paid') : null}
          {nation.dues && nation.dues.gets > 0 ? row('panel.duesGot', signed(nation.dues.gets), 'stat-dues-got') : null}
          {row('panel.incomeBonus', `${nation.incomeBonus >= 0 ? '+' : ''}${nation.incomeBonus}%`)}
          {row('panel.manpower', num(nation.manpower), 'stat-manpower')}
          {nation.bankrupt ? <div class="panel-warn">{t('panel.bankrupt')}</div> : null}
          {economy ? (
            // The month in parts (PLAN 7.4f34, the critic's N14): where the income comes from and
            // what the war takes of it; where the gold goes. A part that is nothing is left out.
            <div class="panel-block" data-testid="panel-month">
              <div class="panel-sub">{t('panel.incomeFrom')}</div>
              {(
                [
                  ['ownLand', 1],
                  ['occupiedLand', 1],
                  ['bonuses', 1],
                  ['blockade', -1],
                  ['convoys', -1],
                  ['bombs', -1],
                  ['fallout', -1],
                ] as const
              ).map(([k, sign]) => (Math.round(economy[k]) !== 0 || k === 'ownLand' ? <div key={k}>{row(`panel.econ.${k}` as MessageKey, sign < 0 ? signed(-economy[k]) : k === 'bonuses' ? signed(economy[k]) : num(economy[k]), `econ-${k}`)}</div> : null))}
              <div class="panel-sub panel-sub-inner">{t('panel.spentOn')}</div>
              {(['army', 'navy', 'air', 'admin', 'warheads'] as const).map((k) => (Math.round(economy[k]) !== 0 || k === 'army' ? <div key={k}>{row(`panel.econ.${k}` as MessageKey, num(economy[k]), `econ-${k}`)}</div> : null))}
            </div>
          ) : null}
          {/* A scenario without techs has nothing to research (R522). */}
          {techs.length > 0 ? (
            <div class="panel-block" data-testid="panel-research">
              <div class="panel-sub">{t(techs.some((k) => k.arm) ? 'panel.arms' : 'panel.research')}</div>
              <ArmsOf techs={techs} known={nation.techs} />
              {row('panel.researchBudget', num(nation.research), 'research-budget')}
              {nation.lines.length > 0 ? (
                nation.lines.map((l) => {
                  const tech = techs[l.tech];
                  return (
                    <div key={l.tech} class="panel-row" data-testid="research-line">
                      <span>{tech ? t(tech.nameKey as MessageKey) : `#${l.tech}`}</span>
                      <span data-testid="research-paid">{tech && tech.gold > 0 ? Math.floor((100 * l.paid) / tech.gold) : 0}%</span>
                    </div>
                  );
                })
              ) : (
                <div class="panel-note">{t(techs.some((k) => k.arm) ? 'panel.armsNone' : 'panel.researchNone')}</div>
              )}
            </div>
          ) : null}
        </section>
      )}
    </aside>
    </>
  );
}

/** What an army is armed with in a world of the century's inventions (ROADMAP R559): the newest arms its foot, its guns and its fleet have, whether it goes by rail, and what each man's fire in a battle is more by all of them. */
function ArmsOf({ techs, known }: { techs: readonly TechInfo[]; known: readonly [number, number] }) {
  if (!techs.some((k) => k.arm)) return null;
  const has = techs.filter((k, i) => k.arm && ((known[i >> 5] ?? 0) >>> (i & 31)) & 1);
  const more = Math.round(100 * (has.reduce((x, k) => x * (1 + (k.adds ?? 0)), 1) - 1));
  const rail = techs.findIndex((k) => k.rail);
  return (
    <>
      {(['foot', 'guns', 'ships'] as const).filter((arm) => techs.some((k) => k.arm === arm)).map((arm) => {
        const newest = has.filter((k) => k.arm === arm).pop();
        return (
          <div key={arm} class="panel-row">
            <span>{t(`panel.arms.${arm}` as MessageKey)}</span>
            <span data-testid={`arms-${arm}`}>{newest ? t(newest.nameKey as MessageKey) : t(`panel.arms.${arm}.old` as MessageKey)}</span>
          </div>
        );
      })}
      {rail >= 0 ? (
        <div class="panel-row">
          <span>{t('panel.arms.rail')}</span>
          <span data-testid="arms-rail">{t(((known[rail >> 5] ?? 0) >>> (rail & 31)) & 1 ? 'panel.arms.rail.has' : 'panel.arms.rail.none')}</span>
        </div>
      ) : null}
      <div class="panel-row">
        <span>{t('panel.arms.worth')}</span>
        <span data-testid="arms-worth">+{more}%</span>
      </div>
    </>
  );
}

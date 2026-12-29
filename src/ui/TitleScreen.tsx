import { BattleCard } from './BattleCard';
import { useEffect, useRef, useState } from 'preact/hooks';
import { dateOfTick } from '../shared/calendar';
import type { GameOptions } from '../shared/gameOptions';
import type { ScenarioId } from '../shared/protocol';
import type { ScenarioInfo } from '../shared/scenarios';
import { FLINCH_OPEN } from '../render/units/ballShader';
import { t, type MessageKey } from './i18n';
import { NewGameForm, randomSeed } from './NewGameForm';
import { EuropeCard, type EuropeCardProps } from './EuropeCard';
import { StartCards, type StartCardsProps } from './StartCards';
import type { BallUrl } from './titleBall';

/**
 * The battle beside the title's name (ROADMAP R301, after R287's six balls): two powers of 1938 of one arm, side a on the
 * left facing side b, firing in turn (the style sheet's `.title-battle`). One a page load, each in turn.
 */
export const HEAD_BATTLES: readonly { kind: 'helmet' | 'treads' | 'hull'; a: string; b: string }[] = [
  { kind: 'helmet', a: 'FRA', b: 'GER' },
  { kind: 'treads', a: 'GER', b: 'SOV' },
  { kind: 'hull', a: 'JAP', b: 'USA' },
];
/** The last battle shown (its index in `HEAD_BATTLES`), so the next page load shows the next. */
export const KEY_BATTLE = 'warsim.titleBattle';
function nextBattle(): number {
  const n = HEAD_BATTLES.length;
  try {
    const last = localStorage.getItem(KEY_BATTLE);
    const i = last !== null && /^\d+$/.test(last) ? (Number(last) + 1) % n : Math.floor(Math.random() * n);
    localStorage.setItem(KEY_BATTLE, String(i));
    return i;
  } catch {
    return Math.floor(Math.random() * n);
  }
}

/** What the title screen shows of a saved game. */
export interface SavedGame {
  /** Its scenario (which may be one that is not on the list). */
  info: ScenarioInfo;
  tick: number;
  /** Wall-clock time of the save (ms since the epoch). */
  savedAt: number;
  /** Written by another version, in a state format this one does not read (PLAN 7.152a): not offered. */
  older?: boolean;
}

export interface TitleScreenProps {
  /** The scenarios on offer, in list order (at least one). */
  scenarios: readonly { id: ScenarioId; info: ScenarioInfo }[];
  /** The image of a scenario's start (its political map, PLAN 1.43c). */
  previewUrl: (id: ScenarioId) => string;
  /** Starts a new game of scenario `id` with `seed` and the new-game options. */
  onStart: (id: ScenarioId, seed: number, options: GameOptions, start?: ReplayStart) => void;
  /**
   * A scenario's replay of history (ROADMAP R68c, the user's decision of 2026-11-12: one card for 1938, a slider of years
   * under its map): the scenario it starts, and the years built for this site to start it from (1938 always).
   */
  replays?: Partial<Record<ScenarioId, { id: ScenarioId; info: ScenarioInfo }>>;
  startYears?: () => Promise<{ year: number; nations?: number; powers?: string[]; whitePeace?: string[][] }[]>;
  /** The map of a later year's start (R74b, critic run 65 R65-N6); the scenario's own where it has none. */
  yearPreviewUrl?: (year: number) => string;
  /** The countryballs of the head and of the nations to play (R287). */
  ballUrl?: BallUrl;
  /** The three starts (ROADMAP R278): what they start, and 1938's nations. */
  starts: Pick<StartCardsProps, 'tags' | 'onWatch' | 'onPlay' | 'onRandom'>;
  /** The starts of Europe alone (ROADMAP R525, R537), in their order: what each starts, and the states of its day. */
  europes: readonly Pick<EuropeCardProps, 'id' | 'tags' | 'onWatch' | 'onPlay' | 'onNear'>[];
  /** A scenario was chosen on the advanced form. */
  onChoose?: ((id: ScenarioId) => void) | undefined;
  /** The saved game to offer as Continue, if there is one (PLAN 1.43b). */
  readSave: () => Promise<SavedGame | null>;
  onContinue: () => void;
  /**
   * Reads a scenario file's header (PLAN 7.13b): its name, its scenario and its date; rejects with a
   * readable error when the file does not fit. Nothing starts. `upgraded`: the parts of an older version's file that
   * this one adds to start it (ROADMAP R53i), said under its date.
   */
  checkScenarioFile: (file: File) => Promise<{ name: string; scenario: ScenarioId; startDay: number; tick: number; upgraded?: readonly 'traits'[] }>;
  /** Starts the game of a scenario file (checked); rejects with a readable error when the file does not fit. */
  onScenarioFile: (file: File) => Promise<void>;
  /** A scenario file could not be loaded after this screen was left for its game. */
  loadFailed: boolean;
  /** The saved game could not be loaded after Continue (PLAN 7.149): it is not offered again. */
  saveFailed?: boolean;
  /**
   * A start of the replay from a year could not be loaded (ROADMAP R73): that year ('' when the URL named none). Told on
   * the card that offers the replay; the saved game is not what failed.
   */
  startFailed?: string | undefined;
  /** The refused start was asked to be played free, not replayed (R76e): the card opens in that mode. */
  startFailedFree?: boolean;
}

/**
 * The title screen (PLAN 1.43): what `/` opens. On the left the saved game, the scenario list and
 * the scenario file loader; on the right the chosen scenario (a map of its start, its facts) with
 * its new-game form. No world runs behind it.
 */
/** A game of the replay from 1 January of `year`, the replay going on or left (`free`; R68b-c). */
export interface ReplayStart {
  year: number;
  free: boolean;
}

/**
 * A new game from the title has the heroes on where the scenario offers them (ROADMAP R86f, the user's word of
 * 2026-11-15: so the critic judges them; PLAN 7.184d had them off). The settings panel's form keeps the game's own.
 */
const HEROES_ON: GameOptions = { heroes: 'on' };

/** Whether the title opens on its advanced form (ROADMAP R278): as it was left. */
const KEY_ADVANCED = 'warsim.titleAdvanced';
function advancedLeft(): boolean {
  try {
    return localStorage.getItem(KEY_ADVANCED) === '1';
  } catch {
    return false;
  }
}

export function TitleScreen({ scenarios, previewUrl, onStart, onChoose, ballUrl, starts, europes, replays = {}, startYears, readSave, onContinue, checkScenarioFile, onScenarioFile, loadFailed, saveFailed = false, startFailed, startFailedFree = false, yearPreviewUrl }: TitleScreenProps) {
  // A refused start opens on the card that offers the replay, its notice there (R73).
  const [chosen, setChosen] = useState<ScenarioId>(() => (startFailed !== undefined ? (scenarios.find((s) => replays[s.id])?.id ?? scenarios[0]!.id) : scenarios[0]!.id));
  const [startError, setStartError] = useState(startFailed);
  // A new seed per visit, so two games started without touching the field differ.
  const [seed] = useState(randomSeed);
  const [battle] = useState(() => HEAD_BATTLES[nextBattle()]!);
  // undefined while the store is being read.
  const [save, setSave] = useState<SavedGame | null | undefined>(undefined);
  // The error of the last file chosen here, or of the one a game could not load (`loadFailed`).
  const [fileError, setFileError] = useState<string | null>(null);
  const [failed, setFailed] = useState(loadFailed);
  // A file chosen and read, waiting for Start (PLAN 7.13b, critic run 7: "a file starts the game at
  // once, with no confirmation").
  const [pending, setPending] = useState<{ file: File; name: string; scenario: ScenarioId; startDay: number; tick: number; upgraded?: readonly 'traits'[] } | null>(null);
  // The replay's years built for this site (R68c); 1938 alone until read, or without them.
  const [built, setYears] = useState<{ year: number; nations?: number; powers?: string[]; whitePeace?: string[][] }[]>([]);
  // On a card with a replay: replay history (or play free), from 1 January of `year`. A refused start opens in the mode
  // it was asked in, and at its year once the site's years are read and it is one of them (R76e, critic run 66 R66-N5).
  const [history, setHistory] = useState(startFailed !== undefined && !startFailedFree);
  const [year, setYear] = useState(1938);
  // The three starts, or the whole form (R278): the form where something in it failed, and has its notice there.
  const [advanced, setAdvanced] = useState(() => loadFailed || startFailed !== undefined || advancedLeft());
  const toggleAdvanced = (): void => {
    setAdvanced(!advanced);
    try {
      localStorage.setItem(KEY_ADVANCED, advanced ? '0' : '1');
    } catch {
      // No storage: for this page.
    }
  };
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void startYears?.()
      .then((ys) => {
        setYears(ys);
        const refused = Number(startFailed);
        if (startFailed && ys.some((y) => y.year === refused)) setYear(refused);
      })
      .catch(() => setYears([]));
  }, []);
  // The notice in view (R76e: on a phone with a saved game it was below the fold), once the card's rows are laid out.
  useEffect(() => {
    if (startFailed !== undefined) notice.current?.scrollIntoView?.({ block: 'center' });
  }, [built, save]);
  useEffect(() => {
    void readSave()
      .then(setSave)
      .catch(() => setSave(null));
  }, []);
  const dateAt = (startDay: number, tick: number): string => {
    const d = dateOfTick(startDay, tick);
    return t('date.format', { day: d.day, month: t(`month.${d.month}` as MessageKey), year: d.year });
  };
  const own = scenarios.find((s) => s.id === chosen)!.info;
  const replay = replays[chosen];
  const years = replay ? [...new Set([1938, ...built.map((y) => y.year)])].sort((a, b) => a - b) : [];
  // A later year chosen on a card with a replay: its map, its nations and its name are that year's (R74b).
  const later = replay !== undefined && year > 1938 ? built.find((y) => y.year === year) : undefined;
  // The year's great powers on a card with a replay (R75b), 1938's too, where the index has them.
  const powers = replay !== undefined ? built.find((y) => y.year === year)?.powers : undefined;
  const ownPreview = previewUrl(chosen);
  const preview = later && yearPreviewUrl ? yearPreviewUrl(later.year) : ownPreview;
  // The replay's world: history replayed, or a later year's world played free.
  const replayed = replay !== undefined && (history || year > 1938);
  const info = replayed ? replay.info : own;
  const startYearsOf = [...new Set([1938, ...built.map((y) => y.year)])].sort((p, q) => p - q);
  const saved = save ? (
            <section class="title-card" data-testid="title-save">
              <h2 class="title-sub">{t('title.savedGame')}</h2>
              <div class="title-scenario-name">{t(save.info.nameKey as MessageKey)}</div>
              <div data-testid="title-save-date">{dateAt(save.info.startDay, save.tick)}</div>
              <div class="title-scenario-date">{t('title.savedAt', { time: new Date(save.savedAt).toLocaleString() })}</div>
              {save.older ? (
                <div class="panel-warn" data-testid="title-save-older">
                  {t('title.saveOlder')}
                </div>
              ) : saveFailed ? (
                <div class="panel-warn" data-testid="title-save-error">
                  {t('title.saveFailed')}
                </div>
              ) : (
                <button type="button" class="start-btn" data-testid="title-continue" onClick={onContinue}>
                  {t('title.continue')}
                </button>
              )}
            </section>
          ) : null;
  // Each fighter angry, and its squint (R303: the shader's FLINCH_OPEN) shown over it as it is hit.
  const fighter = (tag: string, look: 1 | -1) => {
    const angry = ballUrl?.(tag, { prop: battle.kind, look, angry: true }) ?? null;
    const squint = ballUrl?.(tag, { prop: battle.kind, look, angry: true, open: FLINCH_OPEN }) ?? null;
    return angry && squint ? { tag, angry, squint } : null;
  };
  const fa = fighter(battle.a, 1);
  const fb = fighter(battle.b, -1);
  const battleUrls = fa && fb ? ([fa, fb] as const) : null;
  return (
    <main class="title-screen" data-testid="title-screen" data-save={save === undefined ? 'reading' : save ? 'found' : 'none'}>
      <header class="title-head">
        <div>
          <h1 class="title-name" data-testid="app-title">
            {t('app.title')}
          </h1>
          <p class="title-tagline">{t('app.tagline')}</p>
        </div>
        {battleUrls ? (
          <div class={`title-battle ${battle.kind}`} data-testid="title-battle" data-battle={battle.kind} aria-hidden="true">
            <span class={`title-fighter a ${battle.kind}`}>
              <img class={`title-ball ${battle.kind}`} data-testid={`title-ball-${battle.a}`} src={battleUrls[0].angry} alt="" />
              <img class={`title-ball title-squint ${battle.kind}`} data-testid={`title-squint-${battle.a}`} src={battleUrls[0].squint} alt="" />
            </span>
            <span class="title-field">
              <span class="title-shot a" data-testid="title-shot-a">
                <i />
              </span>
              <span class="title-shot b" data-testid="title-shot-b">
                <i />
              </span>
            </span>
            <span class={`title-fighter b ${battle.kind}`}>
              <img class={`title-ball ${battle.kind}`} data-testid={`title-ball-${battle.b}`} src={battleUrls[1].angry} alt="" />
              <img class={`title-ball title-squint ${battle.kind}`} data-testid={`title-squint-${battle.b}`} src={battleUrls[1].squint} alt="" />
            </span>
          </div>
        ) : null}
        <button type="button" class="god-btn title-advanced" data-testid="title-advanced" aria-pressed={advanced} title={t('title.advancedHint')} onClick={toggleAdvanced}>
          {t(advanced ? 'title.simple' : 'title.advanced')}
        </button>
      </header>
      {advanced ? null : (
        <div class="title-starts">
          {saved}
          <StartCards {...starts} ballUrl={ballUrl} years={startYearsOf} watchPreview={(y) => (y > 1938 && yearPreviewUrl ? yearPreviewUrl(y) : previewUrl('1938'))} playPreview={previewUrl('1938')} randomPreview={previewUrl('random')} />
          <div class="start-europes">
            {europes.map((e) => (
              <EuropeCard key={e.id} {...e} ballUrl={ballUrl} preview={previewUrl(e.id)} />
            ))}
          </div>
          <BattleCard />
        </div>
      )}
      {advanced ? (
      <div class="title-body">
        <div class="title-column">
          {saved}
          <section class="title-card title-list">
            <h2 class="title-sub">{t('title.scenarios')}</h2>
            <ul>
              {scenarios.map((s) => (
                <li key={s.id}>
                  <button type="button" class={`title-scenario${s.id === chosen ? ' active' : ''}`} data-testid={`title-scenario-${s.id}`} aria-pressed={s.id === chosen} onClick={() => (setChosen(s.id), onChoose?.(s.id))}>
                    <span class="title-scenario-name">{t(s.info.nameKey as MessageKey)}</span>
                    <span class="title-scenario-date" data-testid={`title-date-${s.id}`}>
                      {replays[s.id]?.info.endYear !== undefined ? t('title.period', { from: dateOfTick(s.info.startDay, 0).year, to: replays[s.id]!.info.endYear! }) : dateAt(s.info.startDay, 0)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section class="title-card">
            <h2 class="title-sub">{t('scenario.file')}</h2>
            <p class="title-desc">{t('title.fileHint')}</p>
            {/* A button of the game's, not the browser's "Choose File / No file chosen": the input is emptied once read, so
                its own words read "No file chosen" beside the file chosen (ROADMAP R60b; critic run 61, R61-N2). */}
            <label class="god-btn title-file-btn">
              {t('title.fileChoose')}
              <input
                class="title-file"
                data-testid="title-scenario-file"
                type="file"
                accept=".warism-scenario,.warsim-scenario"
                aria-label={t('scenario.import')}
                onChange={(e) => {
                  const input = e.currentTarget as HTMLInputElement;
                  const file = input.files?.[0];
                  input.value = '';
                  if (!file) return;
                  setFileError(null);
                  setFailed(false);
                  setPending(null);
                  void checkScenarioFile(file)
                    .then((h) => setPending({ file, ...h }))
                    .catch((err: unknown) => setFileError(t('scenario.failed', { error: err instanceof Error ? err.message : String(err) })));
                }}
              />
            </label>
            {pending ? (
              <div class="title-file-pending" data-testid="title-file-pending">
                <div class="title-scenario-name" data-testid="title-file-name">
                  {pending.name}
                </div>
                <div class="title-scenario-date">
                  {t(scenarios.find((s) => s.id === pending.scenario)?.info.nameKey as MessageKey ?? 'scenario.file')} · {dateAt(pending.startDay, pending.tick)}
                </div>
                {pending.upgraded?.map((u) => (
                  <div key={u} class="panel-note title-file-upgraded" data-testid="title-file-upgraded">
                    {t(`scenario.upgraded.${u}` as MessageKey)}
                  </div>
                ))}
                <div class="title-file-actions">
                  <button
                    type="button"
                    class="start-btn"
                    data-testid="title-file-start"
                    onClick={() => {
                      const f = pending.file;
                      setPending(null);
                      void onScenarioFile(f).catch((err: unknown) => setFileError(t('scenario.failed', { error: err instanceof Error ? err.message : String(err) })));
                    }}
                  >
                    {t('title.fileStart')}
                  </button>
                  <button type="button" class="god-btn" data-testid="title-file-cancel" onClick={() => setPending(null)}>
                    {t('title.fileCancel')}
                  </button>
                </div>
              </div>
            ) : null}
            {fileError !== null || failed ? (
              <div class="panel-warn" data-testid="title-file-error">
                {fileError ?? t('title.loadFailed')}
              </div>
            ) : null}
          </section>
        </div>
        <section class="title-card title-detail" data-testid="title-detail">
          <h2 class="title-sub" data-testid="title-chosen">
            {later ? t('title.worldOfYear', { year: later.year }) : replay ? t('title.worldOfYear', { year }) : t(own.nameKey as MessageKey)}
          </h2>
          <div class="title-detail-grid">
            <div>
              <img
                class="title-preview"
                data-testid="title-preview"
                src={preview}
                width={1024}
                height={512}
                alt={later || replay ? t('title.previewAltYear', { year: later?.year ?? year }) : t(info.nationsRange ? 'title.previewAltExample' : 'title.previewAlt', { name: t(info.nameKey as MessageKey) })}
                onError={(e) => {
                  // A site whose starts were built before their maps: the scenario's own.
                  const img = e.currentTarget;
                  if (img.src !== ownPreview) img.src = ownPreview;
                }}
              />
              {replay && years.length > 1 ? (
                <div class="title-years">
                  {/* The year on the thumb (R74b): 38 years in ~270 px on a phone. */}
                  <span class="title-year-thumb" data-testid="title-year-thumb" style={{ left: `calc(${(year - years[0]!) / (years.at(-1)! - years[0]!)} * (100% - 16px) + 8px)` }}>
                    {year}
                  </span>
                  <input type="range" class="title-year-slider" data-testid="title-start-year" min={years[0]} max={years.at(-1)} step={1} value={year} aria-label={t('title.startYear')} onInput={(e) => {
                      setYear(Number((e.currentTarget as HTMLInputElement).value));
                      setStartError(undefined);
                    }} />
                  <div class="title-year-ends">
                    <span>{years[0]}</span>
                    <span>{years.at(-1)}</span>
                  </div>
                </div>
              ) : null}
              <p class="title-desc" data-testid="title-desc">{later && !history ? t('title.freeYearDesc', { year: later.year }) : t((history && replay ? replay.info : own).descKey as MessageKey)}</p>
              {/* R86d (critic run 71, R71-N4): the wars that end white as the year is played free, on the years that have them. */}
              {later && !history && (later.whitePeace?.length ?? 0) > 0 ? (
                <p class="title-desc" data-testid="title-white-peace">
                  {t('title.freeYearWhite', { wars: later.whitePeace!.map(([a, b]) => t('title.warPair', { a: t(`nation.${a}` as MessageKey), b: t(`nation.${b}` as MessageKey) })).join('; ') })}
                </p>
              ) : null}
              {replay && startError !== undefined ? (
                <div class="panel-warn" data-testid="title-start-error" ref={notice}>
                  {startError ? t('title.startFailed', { year: startError }) : t('title.startFailedAny')}
                </div>
              ) : null}
              <div class="form-row">
                <span class="form-name">{t('title.startDate')}</span>
                <span data-testid="title-start-date">{replay ? t('title.startYearOption', { year }) : dateAt(info.startDay, 0)}</span>
              </div>
              <div class="form-row">
                <span class="form-name">{t('title.map')}</span>
                <span data-testid="title-map">
                  {t(info.mapNameKey as MessageKey)} · {info.geometry.w} × {info.geometry.h}
                </span>
              </div>
              <div class="form-row">
                <span class="form-name">{t('title.nations')}</span>
                <span data-testid="title-nations">{info.nationsRange ? t('settings.nationsRange', { min: info.nationsRange.min, max: info.nationsRange.max }) : (later?.nations ?? info.nations)}</span>
              </div>
              {powers && powers.length > 0 ? (
                <div class="form-row">
                  <span class="form-name title-powers-name">{t('title.greatPowers')}</span>
                  <span data-testid="title-powers">{powers.map((tag) => t(`nation.${tag}` as MessageKey)).join(', ')}</span>
                </div>
              ) : null}
            </div>
            <div>
              {replay ? (
                <div class="panel-tabs" role="radiogroup" aria-label={t('title.startMode')}>
                  <button type="button" role="radio" aria-checked={history} class={history ? 'tab active' : 'tab'} data-testid="title-mode-replay" onClick={() => setHistory(true)}>
                    {t('title.mode.replay')}
                  </button>
                  <button type="button" role="radio" aria-checked={!history} class={history ? 'tab' : 'tab active'} data-testid="title-mode-free" onClick={() => setHistory(false)}>
                    {t('title.mode.free')}
                  </button>
                </div>
              ) : null}
              {replay && history ? (
                <NewGameForm key={`${chosen}-replay`} seed={seed} options={{}} rangeHint={false} startLabel={t('title.start')} blocked={pending ? t('title.fileFirst') : undefined} fixedSeed={replay.info.fixedSeed} onStart={(s, o) => onStart(replay.id, s, o, year === 1938 ? undefined : { year, free: false })} />
              ) : replay && replayed ? (
                // A later year played free (ROADMAP R83b): 1938's form, its seed the game's second one (`after`: the world
                // after the year's start is drawn from it), its options applied to the year's world as it leaves the replay;
                // the map's size the start's own.
                <>
                  <p class="panel-note" data-testid="title-free-note">
                    {t('title.freeYearNote', { year })}
                  </p>
                  <NewGameForm key={`${chosen}-free`} seed={seed} options={HEROES_ON} sizes={own.sizes} defaultSize={replay.info.defaultSize} sizeFixed diplomacy={own.diplomacy} heroes={own.heroes} rangeHint={false} startLabel={t('title.start')} blocked={pending ? t('title.fileFirst') : undefined} onStart={(s, o) => onStart(replay.id, replay.info.fixedSeed ?? 0, { ...o, after: s || 1 }, { year, free: true })} />
                </>
              ) : (
                <NewGameForm key={chosen} seed={seed} options={HEROES_ON} nationsRange={info.nationsRange} sizes={info.sizes} defaultSize={info.defaultSize} diplomacy={info.diplomacy} heroes={info.heroes} looping={info.geometry.wrapX} rangeHint={false} startLabel={t('title.start')} blocked={pending ? t('title.fileFirst') : undefined} fixedSeed={info.fixedSeed} onStart={(s, o) => onStart(chosen, s, o)} />
              )}
            </div>
          </div>
        </section>
      </div>
      ) : null}
    </main>
  );
}

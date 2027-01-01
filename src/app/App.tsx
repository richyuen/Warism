import { BottomBar } from '../ui/BottomBar';
import { AIR_CONTESTED, AIR_CONTESTED_COLOR } from '../shared/mapModes';
import { MapLegend } from '../ui/MapLegend';
import { MapTooltip } from '../ui/MapTooltip';
import { NationMenu, NationMenuNotice } from '../ui/NationMenu';
import { allyWhy, standingOf } from '../ui/standing';
import { peaceVerdict } from '../shared/peace';
import type { FrontStance } from '../shared/commands';
import { FormationPanel } from '../ui/FormationPanel';
import { HistoryPanel } from '../ui/HistoryPanel';
import { TimeLapseBar } from '../ui/TimeLapseBar';
import { RelationsPanel } from '../ui/RelationsPanel';
import { StatsChart } from '../ui/StatsChart';
import { EditorPanel } from '../ui/EditorPanel';
import { dateOfTick } from '../shared/calendar';
import { lineOf } from './trackShown';
import { displayName, t, type MessageKey } from '../ui/i18n';
import { NationPanel } from '../ui/NationPanel';
import { StatsRanking } from '../ui/StatsRanking';
import { WarBanners } from '../ui/WarBanners';
import { NARROW_DESK_QUERY, useMedia, usePhone, useTouch } from '../ui/usePhone';
import { Ticker } from '../ui/Ticker';
import { LandingsBar } from '../ui/LandingsBar';
import { BattleOverlay } from '../ui/BattleOverlay';
import { BattleSummaryCard } from '../ui/BattleSummaryCard';
import { NukeAlerts, SeaMeetNotice } from '../ui/NukeAlert';
import { GodToolbar } from '../ui/GodToolbar';
import { noticeOld, orderNewsBrief, orderNewsText, staleNotice } from '../ui/orderNewsText';
import { DirectorCaption } from '../ui/DirectorCaption';
import { PlayerAlerts } from '../ui/PlayerAlerts';
import { FirstCue } from '../ui/FirstCue';
import { NationEnded } from '../ui/NationEnded';
import { historyText } from '../ui/historyText';
import { TopBar } from '../ui/TopBar';
import type { Hud } from './hud';
import type { PlayerControl } from './player';
import type { MapView } from './MapView';
import { saveScreenshot, UI_SCALES, UNIT_SCALES, VOLUMES, type Settings } from './settings';
import { SettingsPanel } from '../ui/SettingsPanel';
import { screenshotLabel } from './screenshotLabel';
import { scenarioIdOf } from '../shared/scenarios';
import { downloadBytes, exportScenarioFile, importScenarioFile, scenarioFileName } from './scenarioFiles';
import { useEffect, useState } from 'preact/hooks';
import type { ReadonlySignal } from '@preact/signals';
import { encodeRuns } from '../shared/mapImport';
import { imageToRuns, NATION_MAX_DIST, TERRAIN_MAX_DIST } from './importImage';
import { SEA_PAIR_MARGIN } from './battleView';

/** The least cells across the view a carrier strike's row shows (PLAN 7.35a, 7.84a): the struck ships and the bombs on them. */
export const STRIKE_VIEW_CELLS = 2.4;
/** Cells about the carrier's fleet and the fleet it strikes in its row's view (PLAN 7.84a): their counters stand beside their ships, and SEA_PAIR_MARGIN put the carrier's at the view's edge. */
export const STRIKE_MARGIN = 1.2;

export function App({
  hud,
  player,
  view,
  base,
  settings,
  seed,
  nameOf,
  onMenu,
  onRestart,
  onLoaded,
}: {
  hud: Hud;
  player: PlayerControl | null;
  view: MapView | null;
  base: string;
  settings: Settings;
  /** The world's seed: the URL's, or a loaded world's own. */
  seed: ReadonlySignal<number>;
  nameOf: (id: number) => string | null;
  /** Leaves the game for the title screen (PLAN 1.43). */
  onMenu: () => void;
  /** Starts this game again from its start, with the nation that ended taken (ADR-1263). */
  onRestart: (nation: number) => void;
  /** A scenario file was loaded into the running game (its world has its own seed). */
  onLoaded: () => void;
}) {
  const [scenarioStatus, setScenarioStatus] = useState('');
  // A phone's width (ADR-760): the ticker, the war banners and the legend take less of the map.
  const phone = usePhone();
  const narrowDesk = useMedia(NARROW_DESK_QUERY);
  // A touch screen of any size, or an iPad with its trackpad (the user's reports of 6 December 2026): the Diplomacy toggle.
  const touch = useTouch();
  // The ranking (ROADMAP R94a): as the player left it; not chosen yet, closed on a desk and folded to its title on a phone.
  const statsShown = hud.showStats.value ?? phone;
  // On a phone, a God tool acting for the selected nation (Breakthrough, Territory) takes map clicks that its panel would
  // cover (ROADMAP R55h; critic run 55: Germany's panel lay over Berlin and Warsaw): the panel is closed while it is on.
  const toolOnMap = phone && (hud.godTool.value === 'battle' || hud.godTool.value === 'brush' || hud.godTool.value === 'move');
  // Re-render when custom flags change (the flag store is outside the signals).
  const [flagVersion, setFlagVersion] = useState(0);
  // The state each order notice was first shown with (ROADMAP R22f): kept for the life of the page.
  const [noticeSeen] = useState(() => new Map<number, string>());
  useEffect(() => hud.sim.onFlags(() => setFlagVersion((v) => v + 1)), []);
  const stats = hud.stats.value;
  const byId = new Map((stats?.nations ?? []).map((n) => [n.id, n]));
  const nation = byId.get(hud.selected.value) ?? null;
  // A nation dead now, named on the time-lapse's map of a month it held (R157, critic run 77: no tooltip on Sweden).
  const deadName = (id: number): string | null => stats?.dead.find((d) => d.id === id)?.name ?? null;
  // An ended nation by its name, for the top bar's played nation (R336: the map has no label of it).
  const endedName = (id: number): string => {
    const n = deadName(id);
    return n === null ? `#${id}` : displayName(n);
  };
  // The formation panel (PLAN 2.14b) stands in the nation panel's place while a formation is picked.
  const formationTitle = view && hud.formation.value !== 0 ? view.formationTitle(hud.formation.value) : null;
  // What became of the player's orders (PLAN 4.9c), in words, with the formation's name as its tag has it.
  const orderNews = hud.orderNews.value;
  // A wing at its base is not drawn (PLAN 5.1d): it is named by its template (PLAN 5.8v3).
  const wingName = (id: number): string | undefined => {
    const wing = stats?.wings.find((w) => w.id === id);
    const key = wing ? hud.templates.value[wing.template]?.nameKey : undefined;
    return key ? t(key as MessageKey) : undefined;
  };
  const orderName = (id: number): string => (view ? view.formationTitle(id)?.name : undefined) ?? wingName(id) ?? t('order.aFormation');
  // A loss told of several divisions in one hour is one row naming them all (ROADMAP R40c; critic run 48, R48-N2: two
  // lost at sea read as one cut row, the other never on the screen beside a panel); a click dismisses them all.
  const groups = new Map<number, number[]>();
  const orders: { seq: number; kind: string; text: string; brief?: string }[] = [];
  for (const n of orderNews) {
    const of = n.kind === 'lostAtSea' || n.kind === 'transportsSunk' ? orderNews.filter((o) => o.kind === n.kind && o.tick === n.tick && o.reason === n.reason) : [n];
    if (of.length > 1 && of.at(-1)!.seq !== n.seq) continue;
    groups.set(n.seq, of.map((o) => o.seq));
    const names = of.map((o) => o.name ?? orderName(o.id));
    // A row with a figure from its hour ("in about N days") is dated, as an event's row (ROADMAP R59c; critic run 60,
    // R60-N3: "328: next voyage in about 6 days", told on 3 January, still read so on the 5th).
    orders.push({ seq: n.seq, kind: n.kind, text: of.length > 1 ? orderNewsText(n, names.join(', '), of.length) : orderNewsText(n, names[0]!), brief: orderNewsBrief(n, of.length, names[0]!), ...(n.days !== undefined ? { tick: n.tick } : {}) });
  }
  // The sea battles going on (PLAN 4.10b), each by its two sides' names: those with two fleets
  // within reach of a ship's weapon (PLAN 7.19b), then those a carrier's wings fight alone, by
  // the striker and the struck (PLAN 7.35a: they sank ships with no row), then those no weapon
  // reaches yet, its fleets closing (PLAN 7.41a: the critic found battles and no row).
  const all = hud.seaBattles.value;
  const seaBattles = [...all.filter((b) => b.pair !== null), ...all.filter((b) => b.pair === null && b.strike !== null), ...all.filter((b) => b.pair === null && b.strike === null && b.closing !== null)];
  const seaKey = (b: { x: number; y: number; a: number; b: number }): string => `${b.a}-${b.b}-${Math.round(b.x)}-${Math.round(b.y)}`;
  const nameOfSide = (n: number): string => displayName(byId.get(n)?.name ?? '?');
  const battleRows = seaBattles.map((b) => ({
    key: seaKey(b),
    kind: b.pair ? ('pair' as const) : b.strike ? ('strike' as const) : ('closing' as const),
    text: b.pair ? t('ticker.seaBattle', { a: nameOfSide(b.a), b: nameOfSide(b.b) }) : b.strike ? t('ticker.carrierStrike', { a: nameOfSide(b.strike.by), b: nameOfSide(b.strike.by === b.a ? b.b : b.a) }) : t('ticker.seaClosing', { a: nameOfSide(b.a), b: nameOfSide(b.b) }),
  }));
  // A carrier's strikes out of a sea battle (PLAN 7.154a; critic run 17: one ashore had no row), after the
  // battles' own strikes and before the fleets closing: by the carrier's nation and its target's.
  const raids = hud.carrierRaids.value;
  const raidKey = (r: { fleet: number }): string => `cv-${r.fleet}`;
  const raidRows = raids.map((r) => ({ key: raidKey(r), kind: 'raid' as const, text: t(r.ashore ? 'ticker.carrierStrikeAshore' : 'ticker.carrierStrike', { a: nameOfSide(r.by), b: nameOfSide(r.on) }) }));
  const firstClosing = battleRows.findIndex((r) => r.kind === 'closing');
  const seas = firstClosing < 0 ? [...battleRows, ...raidRows] : [...battleRows.slice(0, firstClosing), ...raidRows, ...battleRows.slice(firstClosing)];
  // What Escape cancels that has no close button of its own (`game.tsx`'s Escape, in its order):
  // God Mode's placing, the player's selection or armed order, an armed God tool.
  const cancel: (() => void) | null =
    player && player.diplomacy.value
      ? () => (player.diplomacy.value = false)
      : player && player.placing.value !== null
      ? () => player.stopPlacing()
      : hud.godTool.value === 'move'
      ? () => hud.setGodTool(null)
      : player && (player.selectedCount.value > 0 || player.wingOrder.value !== null || player.dropArmed.value || player.followedWing.value !== null)
        ? () => player.clearSelection()
        : hud.godTool.value !== null
          ? () => hud.setGodTool(null)
          : null;
  // The last news of the formation's order, while what it said still holds (ROADMAP R22f).
  // Kept apart from the ticker's rows (ROADMAP R57c): a fifth row of one hour still tells its formation's panel.
  const lastNews = formationTitle ? hud.lastOrderNews.value.get(hud.formation.value) : undefined;
  const lastOrder = lastNews && !staleNotice(noticeSeen, lastNews, hud.formationInfo.value, hud.orderedAt.value.get(lastNews.id)) ? lastNews : undefined;
  const dateText = (d: { day: number; month: number; year: number }): string => t('date.format', { day: d.day, month: t(`month.${d.month}` as MessageKey), year: d.year });
  return (
    <>
      <TopBar
        date={dateText(hud.date())}
        paused={hud.paused.value}
        playing={
          player && player.nation.value !== 0
            ? { name: byId.has(player.nation.value) ? nameOfSide(player.nation.value) : (nameOf(player.nation.value) ?? endedName(player.nation.value)), selected: player.selectedCount.value, onOpen: () => hud.onGoToNation(player.nation.value) }
            : null
        }
      />
      <FirstCue paused={hud.paused.value} phone={phone} />
      {stats && hud.director.caption.value ? <DirectorCaption row={hud.director.caption.value} byId={byId} date={dateText(dateOfTick(hud.startDay, hud.director.caption.value.tick))} /> : null}
      {/* The world built in the worker (R65c; critic run 63: a grey map, no nations, for 2 s at a start, a file's or
          plain 1938's): said over the map until its first stats, and until the map can be drawn, which in a new browser
          can come after them (R510). The toy world has none. */}
      {(!stats || !hud.mapDrawn.value) && scenarioIdOf(base) !== 'toy' ? (
        <div class="world-building" data-testid="world-building">
          {t('app.building')}
        </div>
      ) : null}
      <BottomBar
        date={hud.date()}
        // Not one already past (R64f; critic run 62, R62-N6): the stats come once a second, the date every frame.
        trackNext={lineOf(hud.trackShown.value, hud.startDay)}
        speedLevel={hud.speedLevel.value}
        paused={hud.paused.value}
        onTogglePause={() => hud.togglePause()}
        onSpeed={(l) => hud.setSpeedLevel(l)}
        mapMode={hud.mapMode.value}
        onMapMode={(m) => hud.setMapMode(m)}
        showStats={statsShown}
        onToggleStats={stats ? () => hud.toggleStats(statsShown) : undefined}
        godMode={hud.godMode.value}
        onToggleGod={stats ? () => hud.toggleGod() : undefined}
        godTools={
          stats && hud.godMode.value ? (
            <GodToolbar
              tool={hud.godTool.value}
              onTool={(tl) => hud.setGodTool(tl)}
              spawnSize={hud.spawnSize.value}
              onSpawnSize={(v) => (hud.spawnSize.value = v)}
              thermonuclear={hud.nukeThermonuclear.value}
              onThermonuclear={(on) => (hud.nukeThermonuclear.value = on)}
              nationSelected={hud.selected.value !== 0}
              troops={player?.selectedCount.value ?? 0}
              refused={hud.toolRefusal.value}
              endsTrack={stats.trackNext !== undefined}
              undoTo={stats.godUndo}
              undone={hud.undone.value}
              startDay={hud.startDay}
              onUndo={(tick: number) => hud.undoGod(tick)}
              onHalve={() => hud.halve()}
            />
          ) : null
        }
        showHistory={hud.showHistory.value}
        onToggleHistory={stats ? () => hud.toggleHistory() : undefined}
        showRelations={hud.showRelations.value}
        onToggleRelations={stats ? () => hud.toggleRelations() : undefined}
        showSettings={hud.showSettings.value}
        onToggleSettings={() => hud.toggleSettings()}
        showEditor={hud.showEditor.value}
        onToggleEditor={stats ? () => hud.toggleEditor() : undefined}
        onCancel={cancel}
        diplomacy={(phone || touch) && player ? { on: player.diplomacy.value, onToggle: () => player.toggleDiplomacy() } : null}
        director={stats ? { on: hud.director.on.value, onToggle: () => hud.director.toggle(stats.ticker) } : null}
      />
      {stats ? (
        <LandingsBar
          rows={hud.landings.value}
          nameOf={(id) => hud.nameOf?.(id)}
          onPlace={(x, y) => hud.onShowPlace(x, y)}
          onCancel={(r) => hud.cancelLanding(r)}
        />
      ) : null}
      {/* Before the panels of the centre, which are drawn over a row of banners that reaches them (PLAN 3.12Rh5). */}
      {stats ? (
        <Ticker
          rows={stats.ticker}
          short={formationTitle !== null || nation !== null}
          compact={phone}
          open={hud.newsOpen.value}
          onToggle={() => hud.toggleNews()}
          startDay={hud.startDay}
          onPlace={(x, y) => hud.onShowPlace(x, y)}
          orders={orders}
          seas={seas}
          onSea={(key) => {
            // A carrier's strike out of a battle (PLAN 7.154a): its fleet and its target, framed as a battle's strike.
            const r = raids.find((s) => raidKey(s) === key);
            if (r) {
              const k = r.both;
              hud.onShowSeaBattle(k.x, k.y, [Math.max(STRIKE_VIEW_CELLS, k.w + 2 * STRIKE_MARGIN), Math.max(STRIKE_VIEW_CELLS, k.h + 2 * STRIKE_MARGIN)]);
              return;
            }
            const b = seaBattles.find((s) => seaKey(s) === key);
            // The pair that fights (PLAN 7.10b): its nearest two fleets at war with each other and
            // SEA_PAIR_MARGIN cells about them, clear of the panels, near enough for their fire to
            // show. The box of all its fleets (PLAN 4.12a) was 24 cells across for seed 9043's
            // first battle: counters at 668 m/px, and no fire.
            if (b?.pair) hud.onShowSeaBattle(b.pair.x, b.pair.y, [b.pair.w + 2 * SEA_PAIR_MARGIN, b.pair.h + 2 * SEA_PAIR_MARGIN]);
            // A carrier's strike (PLAN 7.35a): the carrier's fleet and the fleet it strikes, with
            // the wing between them (PLAN 7.84a: the struck fleet alone left the carrier off the
            // screen, up to 250 km away), and no nearer than STRIKE_VIEW_CELLS across.
            else if (b?.strike) {
              const k = b.strike.both;
              hud.onShowSeaBattle(k.x, k.y, [Math.max(STRIKE_VIEW_CELLS, k.w + 2 * STRIKE_MARGIN), Math.max(STRIKE_VIEW_CELLS, k.h + 2 * STRIKE_MARGIN)]);
            }
            // Its fleets closing (PLAN 7.41a): its nearest two at war, both on the screen.
            else if (b?.closing) hud.onShowSeaBattle(b.closing.x, b.closing.y, [b.closing.w + 2 * SEA_PAIR_MARGIN, b.closing.h + 2 * SEA_PAIR_MARGIN]);
          }}
          onOrder={(seq) => {
            const n = orderNews.find((o) => o.seq === seq);
            for (const s of groups.get(seq) ?? [seq]) hud.dismissOrderNews(s);
            if (n) hud.onShowPlace(n.x, n.y);
          }}
        />
      ) : null}
      {hud.dioramaSummary.value && !hud.diorama.value ? (
        <BattleSummaryCard summary={hud.dioramaSummary.value} onGo={(id) => hud.selectFormation(id)} onClose={() => (hud.dioramaSummary.value = null)} />
      ) : null}
      {hud.diorama.value ? <BattleOverlay address={hud.diorama.value.address} done={hud.diorama.value.result} landed={hud.diorama.value.landed} arrived={hud.diorama.value.arrived} leaving={hud.diorama.value.leaving} onReady={(home) => void hud.dioramaReady(home)} handover={() => hud.dioramaHandover()} {...(hud.diorama.value.game ? { game: hud.diorama.value.game } : {})} onResult={(r) => hud.dioramaResult(r)} onClose={() => hud.closeDiorama()} /> : null}
      {stats && (hud.nukeAlerts.value.length > 0 || (hud.seaMeet.value && !hud.diorama.value)) ? (
        <NukeAlerts alerts={hud.nukeAlerts.value} onGo={(r) => hud.onShowPlace(r.x, r.y)} onClose={(r) => (hud.nukeAlerts.value = hud.nukeAlerts.value.filter((a) => a.row.i !== r.i))}>
          {hud.seaMeet.value && !hud.diorama.value ? <SeaMeetNotice enemy={hud.seaMeet.value.enemy} onFight={hud.seaMeet.value.byHand ? () => hud.fightSeaMeet() : null} onGo={() => hud.showSeaMeet()} onClose={() => hud.closeSeaMeet()} /> : null}
        </NukeAlerts>
      ) : null}
      {stats && hud.playerAlerts.value.length > 0 ? (
        <PlayerAlerts
          alerts={hud.playerAlerts.value}
          world={stats.world}
          onStamp={() => hud.onStamp?.()}
          paused={hud.paused.value}
          onShow={(r) => hud.showAlert(r)}
          onPause={() => hud.togglePause()}
          onClose={(r) => (hud.playerAlerts.value = hud.playerAlerts.value.filter((a) => a.row.i !== r.i))}
        />
      ) : null}
      {stats && player && hud.ended.value && !hud.showSettings.value ? (
        <NationEnded
          name={endedName(hud.ended.value.nation)}
          how={hud.ended.value.row ? `${dateText(dateOfTick(hud.startDay, hud.ended.value.row.tick))}: ${historyText(hud.ended.value.row)}` : null}
          nations={stats.nations.map((n) => ({ id: n.id, name: displayName(n.name) })).sort((a, b) => a.name.localeCompare(b.name))}
          // Any nation alive, as Take control; on the replay's track a pick ends its wars as Take control says (R336b).
          endsTrack={stats.trackNext !== undefined}
          of={hud.ended.value.key}
          onStamp={() => hud.onStamp?.()}
          onWatch={() => {
            // As the title's Watch history (R278): no nation played, the director on, the game running.
            hud.endChosen();
            player.release();
            if (!hud.director.on.peek()) hud.director.toggle(stats.ticker);
            if (hud.paused.peek()) hud.togglePause();
          }}
          onPlay={(id) => {
            // As the title's Play a nation (R278): taken, gone to, paused.
            hud.endChosen();
            player.take(id);
            hud.onGoToNation(id);
            if (!hud.paused.peek()) hud.togglePause();
          }}
          // The user's request of 12 December 2026 (ADR-1263): this game again from its start as the same nation, or the title.
          onRestart={() => onRestart(hud.ended.value?.nation ?? 0)}
          onMenu={onMenu}
        />
      ) : null}
      {stats ? <WarBanners wars={stats.wars} byId={byId} onSelect={(id) => hud.onSelectNation(id)} onWar={(war, nation) => hud.toWar(war, nation)} phone={phone} player={player?.nation.value ?? 0} tick={stats.tick} world={stats.world} peace={stats.peace} /> : null}
      {hud.showSettings.value ? (
        <SettingsPanel
          uiScale={settings.uiApplied.value}
          unitScale={settings.unitScale.value}
          uiScales={UI_SCALES}
          uiOffered={settings.uiOffered.value}
          unitScales={UNIT_SCALES}
          seed={seed.value}
          onUiScale={(v) => settings.setUiScale(v)}
          onUnitScale={(v) => settings.setUnitScale(v)}
          volume={settings.volume.value}
          volumes={VOLUMES}
          onVolume={(v) => settings.setVolume(v)}
          soundVolume={settings.soundVolume.value}
          onSoundVolume={(v) => settings.setSoundVolume(v)}
          cues={settings.cues.value}
          onCues={(v) => settings.setCues(v)}
          uiSounds={settings.uiSounds.value}
          onUiSounds={(v) => settings.setUiSounds(v)}
          battleSounds={settings.battleSounds.value}
          onBattleSounds={(v) => settings.setBattleSounds(v)}
          musicVolume={settings.musicVolume.value}
          onMusicVolume={(v) => settings.setMusicVolume(v)}
          nukePause={settings.nukePause.value}
          onNukePause={(v) => settings.setNukePause(v)}
          seaPause={settings.seaPause.value}
          onSeaPause={(v) => settings.setSeaPause(v)}
          unitLook={settings.unitLook.value}
          onUnitLook={(v) => settings.setUnitLook(v)}
          onScreenshot={() => {
            if (view) void saveScreenshot(view, screenshotLabel(hud));
          }}
          onMenu={onMenu}
          onClose={() => hud.toggleSettings()}
        />
      ) : null}
      {stats && hud.showEditor.value ? (
        <EditorPanel
          state={hud.editor.value}
          endsTrack={stats.trackNext !== undefined}
          nations={stats.nations}
          dead={stats.dead}
          undo={stats.edits.undo}
          redo={stats.edits.redo}
          lineStarted={hud.lineStart.value !== null}
          onChange={(s) => hud.setEditor(s)}
          onUndo={() => hud.command({ kind: 'editUndo' })}
          onRedo={() => hud.command({ kind: 'editRedo' })}
          onClose={() => hud.toggleEditor()}
          onGold={(nation, value) => hud.command({ kind: 'setGold', nation, value })}
          onAnnex={(annexer, target) => hud.command({ kind: 'annexNation', annexer, target })}
          templates={hud.templates.value}
          onWarheads={(nation, count) => hud.command({ kind: 'grantWarheads', nation, count })}
          refusal={hud.refusal.value}
          refusalBase={hud.refusalBase.value}
          flagOf={(n) => view?.flags.pixelsOf(n) ?? new Uint32Array(36 * 24)}
          onFlag={(nation, px) => hud.command({ kind: 'setFlag', nation, runs: px ? encodeRuns(px) : [] })}
          scenarioStatus={scenarioStatus}
          onExportScenario={(name) => {
            const geo = hud.sim.mapLayers?.terrain;
            if (!geo) return;
            void exportScenarioFile(hud.sim, name, base, geo.w, geo.h)
              .then(({ file, header }) => {
                downloadBytes(file, scenarioFileName(header.name));
                setScenarioStatus(t('scenario.exported', { name: header.name }));
              })
              .catch((e: unknown) => setScenarioStatus(t('scenario.exportFailed', { error: e instanceof Error ? e.message : String(e) })));
          }}
          onImportScenario={(file) => {
            const geo = hud.sim.mapLayers?.terrain;
            if (!geo) return;
            void file
              .arrayBuffer()
              .then((buf) => importScenarioFile(hud.sim, new Uint8Array(buf), base, geo.w, geo.h))
              .then((h) => {
                setScenarioStatus([t('scenario.loaded', { name: h.name }), ...h.upgraded.map((u) => t(`scenario.upgraded.${u}`))].join(' '));
                onLoaded();
              })
              .catch((e: unknown) => setScenarioStatus(t('scenario.failed', { error: e instanceof Error ? e.message : String(e) })));
          }}
          onImport={(file, layer) => {
            const geo = hud.sim.mapLayers?.terrain;
            if (!geo) return;
            const palette =
              layer === 'terrain'
                ? (hud.sim.mapLayers?.terrainColors ?? []).map((rgb, value) => ({ rgb, value }))
                : stats.nations.map((n) => ({ rgb: n.color, value: n.id }));
            void imageToRuns(file, geo.w, geo.h, palette, layer === 'terrain' ? TERRAIN_MAX_DIST : NATION_MAX_DIST, 0).then((runs) => hud.command({ kind: 'importLayer', layer, runs }));
          }}
        />
      ) : null}
      {stats && hud.showCharts.value ? (
        <StatsChart
          load={() => hud.sim.statSeries()}
          refreshKey={stats.tick}
          nations={[...stats.nations.map((n) => ({ id: n.id, name: n.name, color: n.color })), ...stats.dead]}
          selected={hud.selected.value}
          labelOf={(tk, day) => {
            const d = dateOfTick(hud.startDay, tk);
            return day ? dateText(d) : t('chart.monthYear', { month: t(`month.${d.month}` as MessageKey), year: d.year });
          }}
          onClose={() => hud.toggleCharts()}
        />
      ) : null}
      {stats && hud.showHistory.value ? (
        <HistoryPanel
          load={() => hud.sim.history()}
          refreshKey={stats.tick}
          startDay={hud.startDay}
          nations={[...stats.nations.map((n) => ({ id: n.id, name: n.name })), ...stats.dead]}
          player={stats.player}
          onPlace={(x, y) => {
            // Where the page shows the map; with none clear of the panel (a phone's view), the panel closes (ROADMAP R141).
            if (hud.onShowPlaceClear(x, y)) return;
            hud.toggleHistory();
            hud.onShowPlace(x, y);
          }}
          onTimeLapse={() => void hud.openTimeLapse()}
          onClose={() => hud.toggleHistory()}
        />
      ) : null}
      {hud.timeLapse.value ? <TimeLapseBar player={hud.timeLapse.value} step={hud.lapseStep.value} startDay={hud.startDay} playing={hud.lapsePlaying.value} setPlaying={(on) => (hud.lapsePlaying.value = on)} onSeek={(i) => hud.seekTimeLapse(i)} onClose={() => hud.closeTimeLapse()} /> : null}
      {stats && hud.showRelations.value ? (
        <RelationsPanel
          nations={stats.nations}
          wars={stats.wars}
          selected={hud.selected.value}
          onSelect={(id) => {
            hud.relationsOver.value = 0;
            hud.onSelectNation(id);
          }}
          flagUrlOf={(id) => (view && flagVersion >= 0 ? view.flags.urlOf(id) : null)}
          onClose={() => hud.toggleRelations()}
        />
      ) : null}
      {stats && statsShown && !hud.showEditor.value ? (
        <StatsRanking nations={stats.nations} lives={stats.lives} dead={stats.dead} metric={hud.rankMetric.value} selected={hud.selected.value} onMetric={(m) => hud.setRankMetric(m)} onSelect={(id) => hud.onSelectNation(id)} onCharts={() => hud.toggleCharts()} flagUrlOf={(id) => (view && flagVersion >= 0 ? view.flags.urlOf(id) : null)} phone={phone} />
      ) : null}
      {formationTitle ? (
        <FormationPanel
          info={hud.formationInfo.value}
          name={formationTitle.name}
          kind={formationTitle.kind}
          nation={byId.get(formationTitle.nation) ?? null}
          flagUrl={view && flagVersion >= 0 ? view.flags.urlOf(formationTitle.nation) : null}
          onNation={(id) => {
            hud.selectFormation(0);
            hud.onSelectNation(id);
          }}
          onFight={() => hud.toFight()}
          onDiorama={stats && stats.player !== 0 && formationTitle.nation === stats.player ? () => void hud.fightInDiorama() : null}
          preparing={(hud.diorama.value !== null && !hud.diorama.value.leaving) || (hud.fightAsked.value !== 0 && hud.fightAsked.value === hud.formation.value)}
          fightOver={hud.fightOver.value?.id === hud.formation.value && (hud.paused.value || hud.fightOver.value.tick === hud.tick.value)}
          onClose={() => hud.selectFormation(0)}
          notice={lastOrder ? orderNewsText(lastOrder, formationTitle.name) : null}
          noticeDate={lastOrder ? dateText(dateOfTick(hud.startDay, lastOrder.tick)) : null}
          // Read in the panel's own drawing, not here: the hour it reads would draw the whole interface again each hour (ADR-1243).
          noticeOld={lastOrder !== undefined ? () => noticeOld(hud.tick.value, lastOrder.tick) : undefined}
          aiBack={hud.formationInfo.value?.aiRun === true && lastOrder?.kind !== 'refused'}
          commanders={byId.get(formationTitle.nation)?.commanders ?? []}
          onCommander={player && formationTitle.nation === player.nation.value ? (row, formation) => hud.command({ kind: 'sendCommander', nation: formationTitle.nation, row, formation }) : null}
          garrison={hud.formationInfo.value?.garrison !== undefined ? dateText(dateOfTick(hud.startDay, hud.formationInfo.value.garrison)) : null}
          compact={phone && hud.panelCompact.value}
          onExpand={() => (hud.panelCompact.value = false)}
          escort={
            player && formationTitle.nation === player.nation.value && hud.formationInfo.value && hud.templates.value[hud.formationInfo.value.template]?.domain === 0
              ? { on: settings.escort.value, onChange: (on) => settings.setEscort(on) }
              : null
          }
        />
      ) : nation && !toolOnMap && !(phone && hud.showRelations.value && hud.relationsOver.value === nation.id) ? (
        <NationPanel
          compact={phone && hud.panelCompact.value && hud.wentTo.value !== nation.id}
          onExpand={() => (hud.panelCompact.value = false)}
          strip={hud.wentTo.value === nation.id}
          onGoTo={() => hud.onGoToNation(nation.id)}
          nation={nation}
          byId={byId}
          economy={hud.economy.value?.nation === nation.id ? hud.economy.value.parts : null}
          onEconomy={(n) => hud.watchEconomy(n)}
          techs={hud.techs.value}
          flagUrl={view && flagVersion >= 0 ? view.flags.urlOf(nation.id) : null}
          photoUrl={view && flagVersion >= 0 ? view.flags.photoOf(nation.id) : null}
          onSelect={(id) => hud.onSelectNation(id)}
          onChip={player ? (id, x, y) => player.openChipMenu(id, x, y) : null}
          // A hero's row (PLAN 7.184c): its panel opened and the camera on it, following it (PLAN 7.183).
          // The played nation's hero is selected to be ordered, as a click on it on the map does (ROADMAP R84k).
          onHero={player ? (f) => player.openHero(f, nation.id) : null}
          onCommander={player ? (row, f) => player.openCommander(row, f, nation.id) : null}
          actions={
            player && stats && player.nation.value === nation.id
              ? {
                  nations: stats.nations,
                  wars: stats.wars,
                  templates: hud.templates.value,
                  day: hud.day.value,
                  onCommand: (c) => hud.command(c),
                  wings: stats.wings,
                  wingOrder: player.wingOrder.value,
                  onArmWing: (wing, kind) => player.armWing(wing, kind),
                  followedWing: player.followedWing.value,
                  onFollowWing: (wing) => player.followWing(wing),
                  selected: player.selectedCount.value,
                  dropArmed: player.dropArmed.value,
                  onArmDrop: () => player.armDrop(),
                  fronts: stats.fronts ?? [],
                  onFront: (fr) => hud.onShowPlace(fr.x, fr.y),
                  assist: { layers: stats.playerAi, onChange: (layers) => hud.command({ kind: 'setPlayerAi', layers }) },
                }
              : null
          }
          control={
            player
              ? {
                  controlled: player.nation.value === nation.id,
                  endsTrack: stats?.trackNext !== undefined,
                  onTake: () => player.take(nation.id),
                  onRelease: () => player.release(),
                }
              : null
          }
          god={
            stats && hud.godMode.value
              ? {
                  nations: stats.nations,
                  wars: stats.wars,
                  dead: stats.dead,
                  aiEnabled: stats.aiEnabled,
                  nukesEnabled: stats.nukesEnabled,
                  rules: stats.rules,
                  refusal: hud.refusal.value,
                  onCommand: (c) => hud.command(c, 'act'),
                  endsTrack: stats.trackNext !== undefined,
                  place: player
                    ? { templates: hud.templates.value, armed: player.placeFor.value === nation.id ? player.placing.value : null, onArm: (t) => player.armPlace(t, nation.id) }
                    : null,
                }
              : null
          }
        />
      ) : null}
      {player && stats && player.menu.value
        ? (() => {
            const m = player.menu.value;
            const played = player.nation.value;
            const target = byId.get(m.nation);
            if (!target) return null;
            // Who the menu acts for (PLAN 7.175e, the user's answer): the played nation, or with none
            // played and God Mode on, the selected one; none for the nation itself.
            const god = hud.godMode.value;
            const by = played !== 0 ? played : god ? hud.selected.value : 0;
            const me = by !== m.nation && byId.has(by) ? by : 0;
            const war = me === 0 ? undefined : stats.wars.find((w) => (w.attackers.includes(me) && w.defenders.includes(m.nation)) || (w.defenders.includes(me) && w.attackers.includes(m.nation)));
            const mine = byId.get(me)?.alliance ?? null;
            const allied = mine !== null && target.alliance?.id === mine.id;
            const side: 0 | 1 = war && war.attackers.includes(me) ? 0 : 1;
            return (
              <NationMenu
                name={target.name}
                flagUrl={view && flagVersion >= 0 ? view.flags.urlOf(m.nation) : null}
                x={m.x}
                y={m.y}
                standing={me !== 0 ? standingOf(me, m.nation, (id) => byId.get(id), stats.wars) : null}
                nameOf={nameOfSide}
                war={war ? war.id : null}
                onWar={me !== 0 ? () => player.menuCommand({ kind: 'forceWar', attacker: me, defender: m.nation }) : null}
                player={
                  me !== 0 && me === played
                    ? {
                        allied,
                        allyWhy: allyWhy(me, m.nation, (id) => byId.get(id)),
                        peace: war ? peaceVerdict(war.score, war.exhaustion, war.toDeath, side) : null,
                        onPeace: (w) => player.menuCommand({ kind: 'offerPeace', war: w, from: me }),
                        onAlly: () => player.menuCommand({ kind: 'proposeAlliance', from: me, to: m.nation }),
                      }
                    : null
                }
                god={
                  god && me !== 0
                    ? {
                        allied,
                        toDeath: war ? war.toDeath[side] : null,
                        onAlly: () => player.menuCommand(mine ? { kind: 'joinAlliance', nation: m.nation, alliance: mine.id } : { kind: 'createAlliance', leader: me, members: [m.nation], nameKey: 'alliance.defensive' }),
                        onPuppet: () => player.menuCommand({ kind: 'createPuppet', overlord: me, subject: m.nation, autonomy: 50 }),
                        onAnnex: () => player.menuCommand({ kind: 'annexNation', annexer: me, target: m.nation }),
                        onPeace: () => war && player.menuCommand({ kind: 'forcePeace', war: war.id }),
                        onToDeath: () => war && player.menuCommand({ kind: 'setWarFightToDeath', war: war.id, side, value: !war.toDeath[side] }),
                        onLeave: () => player.menuCommand({ kind: 'leaveAlliance', nation: me }),
                      }
                    : null
                }
                control={
                  m.nation === played
                    ? { release: true, onClick: () => (player.closeMenu(), player.release()) }
                    : { release: false, onClick: () => (player.closeMenu(), player.take(m.nation)) }
                }
                front={(() => {
                  // The played nation's land front with this enemy (R285), as the Actions tab has it.
                  const fr = me !== 0 && me === played && war ? stats.fronts?.find((f) => f.enemy === m.nation) : undefined;
                  if (!fr) return null;
                  return {
                    stance: fr.stance,
                    why: (stats.playerAi & 1) === 0 ? t('act.frontsArmy') : '',
                    onOrder: (stance: FrontStance) => player.menuCommand({ kind: 'setFrontOrder', nation: me, target: m.nation, stance }),
                  };
                })()}
                onGoTo={
                  m.chip
                    ? () => {
                        player.closeMenu();
                        hud.onGoToNation(m.nation);
                      }
                    : null
                }
                onDetails={
                  m.details
                    ? () => {
                        player.closeMenu();
                        hud.onSelectNation(m.nation);
                      }
                    : null
                }
              />
            );
          })()
        : null}
      {player && player.menuNotice.value ? (
        <NationMenuNotice name={byId.get(player.menuNotice.value.nation)?.name ?? `#${player.menuNotice.value.nation}`} x={player.menuNotice.value.x} y={player.menuNotice.value.y} reason={player.menuNotice.value.reason} />
      ) : null}
      <MapTooltip hover={hud.hover} nameOf={(id) => byId.get(id)?.name ?? deadName(id)} goneOf={(id) => !byId.has(id) && deadName(id) !== null} unrestOf={(p) => hud.sim.unrest?.[p] ?? null} bySea={hud.hoverBySea} seaNeutral={hud.hoverSeaNeutral} seaOpen={hud.hoverSeaOpen} seaAshore={hud.hoverSeaAshore} seaPlain={hud.hoverSeaPlain} landing={hud.hoverLanding} tapAgain={hud.tapAgain} corridors={hud.hoverCorridors} />
      <MapLegend
        mode={hud.mapMode.value}
        corridors={hud.corridors.value.length > 0}
        forts={(hud.sim.mapLayers?.forts?.length ?? 0) > 0}
        grounds={hud.grounds.value}
        phone={phone}
        fold={narrowDesk}
        groundShown={hud.groundShown.value}
        selected={hud.selected.value ? nameOf(hud.selected.value) : null}
        seaHolders={hud.seaHolders.value.map((h) => ({ name: displayName(byId.get(h.id)?.name ?? `#${h.id}`), color: byId.get(h.id)?.color ?? 0x777777, zones: h.zones }))}
        seaHover={hud.seaHover.value ? { name: hud.seaHover.value.name, holder: hud.seaHover.value.holder ? displayName(byId.get(hud.seaHover.value.holder)?.name ?? `#${hud.seaHover.value.holder}`) : null } : null}
        airHolders={hud.airHolders.value.map((h) => (h.id === AIR_CONTESTED ? { name: null, color: AIR_CONTESTED_COLOR, zones: h.zones } : { name: displayName(byId.get(h.id)?.name ?? `#${h.id}`), color: byId.get(h.id)?.color ?? 0x777777, zones: h.zones }))}
        airHover={hud.airHover.value ? { holder: hud.airHover.value.holder === AIR_CONTESTED ? 'contested' : hud.airHover.value.holder ? displayName(byId.get(hud.airHover.value.holder)?.name ?? `#${hud.airHover.value.holder}`) : null } : null}
      />
    </>
  );
}

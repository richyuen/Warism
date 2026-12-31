import { askCue } from '../ui/FirstCue';
import { randomSeed } from '../ui/NewGameForm';
import { ROLL_NATIONS } from '../shared/suggested';
import { render } from 'preact';
import { unpackSave } from '../shared/saveCodec';
import { sameStateFormat } from '../shared/saveFormat';
import type { GameOptions } from '../shared/gameOptions';
import type { ScenarioId } from '../shared/protocol';
import { LISTED_SCENARIOS, SCENARIO_INFO, scenarioIdOf, scenarioPreviewPath, WORLDS } from '../shared/scenarios';
import { TitleScreen } from '../ui/TitleScreen';
import { readAutosave, type SaveRecord } from './autosave';
import { fetchAhead } from './fetchAhead';
import { startGame } from './game';
import { continueUrl, newGameUrl, sizeOf, stagedScenarioUrl } from './gameUrl';
import { replayYears, yearPreviewUrl } from './replayStart';
import { checkScenarioFile, stageScenarioFile } from './scenarioFiles';
import { missingSections } from '../shared/stateCheck';
import { applyUiScale } from './settings';
import { titleBallUrl } from './titleBalls';
import { startTitleMusic } from './titleMusic';
import { installTitleApi } from './testApi';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/900.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './style.css';

const canvas = document.getElementById('map');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Warism: #map canvas missing from index.html');
}
const uiRoot = document.getElementById('ui');
// No text selection outside a text field (the user's report: on mobile Safari a touch-drag
// selected the whole game); `user-select: none` in the style sheet is the first guard.
document.addEventListener('selectstart', (e) => {
  const at = e.target instanceof Element ? e.target : e.target instanceof Node ? e.target.parentElement : null;
  if (!at?.closest('input, textarea, [contenteditable]')) e.preventDefault();
});

/** What a game from a world's card starts with: its heroes, or the commanders of its time, where it has them (R86f, R553). */
const cardOptions = (id: ScenarioId): GameOptions => (SCENARIO_INFO[id].heroes ? { heroes: 'on' } : {});

// A game is its URL: ?scenario=1938 (or toy, the test world) with the options `startGame` reads.
// Without a scenario, or with an unknown one, the page is the title screen (PLAN 1.43): no sim
// worker and no map, and starting or loading a game there navigates to the game's URL.
const params = new URLSearchParams(location.search);
const scenarioId = scenarioIdOf(params.get('scenario'));
if (scenarioId !== null) {
  await startGame(canvas, uiRoot, params, scenarioId);
} else {
  canvas.remove();
  applyUiScale();
  // The title's music (R321b), and every way to a game from here: the music is let go, then the game's page opens.
  const music = startTitleMusic();
  installTitleApi(music);
  // Once the title stands, what the next page will ask for (R510): 1938's; that of a start of Europe alone when somebody comes to its card, or has a game of it kept (R532).
  if (document.readyState === 'complete') void fetchAhead('1938');
  else window.addEventListener('load', () => void fetchAhead('1938'), { once: true });
  const open = (url: string): void => {
    music.leave();
    location.assign(url);
  };
  // The autosave the title screen offers; an autosave of a scenario this version lacks is not offered.
  let save: SaveRecord | undefined;
  const readSave = async () => {
    save = await readAutosave();
    const id = save ? scenarioIdOf(save.scenario) : null;
    if (!save || id === null) return null;
    void fetchAhead(id, sizeOf(save));
    // Older: of another state format, or lacking a part this version reads (PLAN 7.168: a save
    // labelled with this format by a tool, from run 10's version, was offered and failed once started).
    const older = !sameStateFormat(save.format) || missingSections(await unpackSave(save.bytes).catch(() => new Uint8Array())).length > 0;
    return { info: SCENARIO_INFO[id], tick: save.tick, savedAt: save.savedAt, older };
  };
  if (uiRoot) {
    render(
      <TitleScreen
        scenarios={LISTED_SCENARIOS.map((id) => ({ id, info: SCENARIO_INFO[id] }))}
        previewUrl={(id) => new URL(scenarioPreviewPath(id), document.baseURI).href}
        onStart={(id, seed, options, start) => {
          askCue();
          open(newGameUrl(id, seed, options, start));
        }}
        ballUrl={titleBallUrl}
        worlds={WORLDS.map((id) => ({
          id,
          tags: SCENARIO_INFO[id].livingTags,
          // 1938 is watched as it happened, from the year chosen; the others as they go this time.
          onWatch: (year) => {
            askCue('watch');
            open(id === '1938' ? newGameUrl('1938h', SCENARIO_INFO['1938h'].fixedSeed ?? 0, { after: randomSeed() || 1 }, !year || year === 1938 ? undefined : { year, free: false }, { watch: true }) : newGameUrl(id, randomSeed(), cardOptions(id), undefined, { watch: true }));
          },
          onPlay: (tag) => {
            askCue('play');
            open(newGameUrl(id, randomSeed(), cardOptions(id), undefined, { play: tag }));
          },
          onNear: () => void fetchAhead(id),
        }))}
        onRandom={() => {
          askCue('watch');
          open(newGameUrl('random', randomSeed(), { nations: ROLL_NATIONS }, undefined, { watch: true }));
        }}
        onChoose={(id) => void fetchAhead(id)}
        replays={{ '1938': { id: '1938h', info: SCENARIO_INFO['1938h'] } }}
        startYears={replayYears}
        yearPreviewUrl={yearPreviewUrl}
        readSave={readSave}
        onContinue={() => {
          if (save) open(continueUrl(save));
        }}
        checkScenarioFile={async (file) => {
          const { header, scenario, upgraded } = await checkScenarioFile(new Uint8Array(await file.arrayBuffer()));
          return { name: header.name, scenario, startDay: SCENARIO_INFO[scenario].startDay, tick: header.tick, upgraded };
        }}
        onScenarioFile={async (file) => open(stagedScenarioUrl(await stageScenarioFile(new Uint8Array(await file.arrayBuffer()))))}
        loadFailed={params.get('failed') === 'scenario'}
        saveFailed={params.get('failed') === 'save'}
        startFailed={params.get('failed') === 'start' ? (params.get('year') ?? '') : undefined}
        startFailedFree={params.get('failed') === 'start' && params.get('mode') === 'free'}
      />,
      uiRoot,
    );
  }
}

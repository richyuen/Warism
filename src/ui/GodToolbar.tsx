import { SPAWN_NATION_MAX } from '../shared/commands';
import type { Refusal } from '../shared/commands';
import { REFUSAL_KEY, type GodToolId as GodTool } from './GodTab';
import { ofItsTime } from '../shared/arms';
import { t, touchKey, type MessageKey } from './i18n';
import { useTouch } from './usePhone';
import { dateOfTick } from '../shared/calendar';

/**
 * The tools in their groups (ROADMAP R443): what remakes the map and its armies, then the disasters. Undo is a
 * group of its own after them.
 */
export const TOOL_GROUPS: readonly { id: 'map' | 'disasters'; tools: readonly GodTool[] }[] = [
  { id: 'map', tools: ['nation', 'brush', 'city', 'move', 'battle'] },
  { id: 'disasters', tools: ['revolt', 'nuke', 'raze', 'pancake', 'halve'] },
];

/**
 * Each tool's mark (ROADMAP R443): a few strokes on a 16 × 16 field, in the button's own ink. Drawn here, of lines
 * and arcs: a flag, a brush, a house, an arrow down onto the ground, two arrows meeting; a raised fist, a mushroom
 * cloud, a house broken, a stack of pancakes, a disc cut in half.
 */
const MARKS: Record<GodTool, string> = {
  nation: 'M4 14V2M4 3h8l-2 2.5 2 2.5H4',
  brush: 'M10 2l4 4-6 6-4-4zM4 8l-2 6 6-2',
  city: 'M2 14V8l6-5 6 5v6zM6.5 14v-4h3v4',
  move: 'M8 2v8M4.5 6.5L8 10l3.5-3.5M2 14h12',
  battle: 'M2 8h4M3.8 5.8L6 8 3.8 10.2M14 8h-4M12.2 5.8L10 8l2.2 2.2M8 3v10',
  revolt: 'M5 14V9l-1-1V6h1V4.5h2V4h2v.5h2V6h1v3l-1 1v4z',
  nuke: 'M3 6a5 3 0 0110 0c0 1.6-2 2-3.5 2v3l1.5 3h-6l1.5-3V8C5 8 3 7.600 3 6z',
  raze: 'M2 14V8l4-3.500 2 2.500 2-4 4 5v6M2 14h12M7 14l1-3-1.500-2',
  pancake: 'M2 5.5a6 2 0 0112 0a6 2 0 01-12 0zM2 5.5v2.500a6 2 0 0012 0V5.5M2 8v2.500a6 2 0 0012 0V8',
  halve: 'M8 2a6 6 0 000 12zM10.5 2.600v1.500M12.800 4.500l-1 1M14 8h-1.500M12.800 11.500l-1-1M10.500 13.400v-1.500',
};

/** A tool's mark, for its button. */
function Mark({ tool }: { tool: GodTool }) {
  return (
    <svg class="god-mark" data-testid={`god-mark-${tool}`} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
      <path d={MARKS[tool]} />
    </svg>
  );
}
/** The tools that act for the selected nation. */
const OF_NATION: ReadonlySet<GodTool> = new Set(['battle', 'brush']);

export interface GodToolbarProps {
  tool: GodTool | null;
  onTool: (tool: GodTool) => void;
  /** The Spawn nation tool's provinces (PLAN 7.4f26). */
  spawnSize: number;
  onSpawnSize: (n: number) => void;
  /** The Nuke tool's size (PLAN 7.16a): a fission bomb or a thermonuclear one. */
  thermonuclear: boolean;
  onThermonuclear: (on: boolean) => void;
  /** A nation is selected (Breakthrough and Territory act for it). */
  nationSelected: boolean;
  /** The played nation's formations selected (ROADMAP R289): Set down acts on them. */
  troops?: number;
  /** Why the last command of a tool's click was refused (R34d; 0: none). */
  refused?: number;
  /** While the historical track runs (ROADMAP R64a): any act ends it, said on the bar. */
  endsTrack?: boolean;
  /** The tick the last God Mode act was made at, while it can be undone (ROADMAP R81b); absent: nothing to undo. */
  undoTo?: number | undefined;
  /** The tick the last Undo went back to, until the next act; null: none. */
  undone?: number | null;
  /** The game's first day, for the dates. */
  startDay?: number;
  onUndo?: (tick: number) => void;
  /** The Halve tool's own button (ROADMAP R429): the act itself, asked for a second time before half the world goes. */
  onHalve?: () => void;
}

/**
 * God Mode's map tools (PLAN 7.16b; critic run 7: "the tools are hidden. Pressing God Mode changes
 * nothing on screen … at 1600 × 900 the map tools are below the fold"): a row on the bottom bar,
 * shown as soon as God Mode is on, a nation selected or not. A nation's own God powers stay in the
 * God tab of its panel.
 */
export function GodToolbar({ tool, onTool, spawnSize, onSpawnSize, thermonuclear, onThermonuclear, nationSelected, troops = 0, refused = 0, endsTrack = false, undoTo, undone = null, startDay = 0, onUndo, onHalve }: GodToolbarProps) {
  const touch = useTouch();
  const dateOf = (tick: number): string => {
    const d = dateOfTick(startDay, tick);
    return t('date.format', { day: d.day, month: t(`month.${d.month}` as MessageKey), year: d.year });
  };
  return (
    <div class="god-tools" data-testid="god-tools">
      <span class="god-tools-name">{t('god.tools')}</span>
      {endsTrack ? (
        <span class="god-tools-hint panel-warn" data-testid="god-ends-track">
          {t('track.anyGodActWars')}
        </span>
      ) : null}
      {TOOL_GROUPS.map((g) => (
        <span key={g.id} class={`god-group god-group-${g.id}`} data-testid={`god-group-${g.id}`} role="group" aria-label={t(`god.group.${g.id}` as MessageKey)}>
          {g.tools.filter(ofItsTime).map((k) => (
            <button key={k} type="button" class={tool === k ? 'bar-btn active' : 'bar-btn'} data-testid={`god-tool-${k}`} aria-pressed={tool === k} onClick={() => onTool(k)}>
              <Mark tool={k} />
              {t(`god.tool.${k}` as MessageKey)}
            </button>
          ))}
        </span>
      ))}
      {undoTo !== undefined && onUndo ? (
        <span class="god-group god-group-undo" data-testid="god-group-undo">
          <button type="button" class="bar-btn" data-testid="god-undo" title={t('god.undoTitle', { date: dateOf(undoTo) })} onClick={() => onUndo(undoTo)}>
            <svg class="god-mark" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7h7a3.500 3.500 0 010 7H6M3 7l3.500-3.500M3 7l3.500 3.500" />
            </svg>
            {t('god.undo')}
          </button>
        </span>
      ) : null}
      {undone !== null && undoTo === undefined ? (
        <span class="god-tools-hint" data-testid="god-undone" role="status">
          {t('god.undone', { date: dateOf(undone) })}
        </span>
      ) : null}
      {tool === 'nuke' ? (
        <select class="god-tools-pick" data-testid="god-nuke-size" value={thermonuclear ? 'thermonuclear' : 'fission'} onChange={(e) => onThermonuclear((e.currentTarget as HTMLSelectElement).value === 'thermonuclear')}>
          <option value="fission">{t('god.nuke.fission')}</option>
          <option value="thermonuclear">{t('god.nuke.thermonuclear')}</option>
        </select>
      ) : null}
      {tool === 'nation' ? (
        <label class="god-tools-pick" data-testid="god-nation-size-row">
          <span>{t('god.nationSize', { n: spawnSize })}</span>
          <input type="range" data-testid="god-nation-size" min={1} max={SPAWN_NATION_MAX} step={1} value={spawnSize} onInput={(e) => onSpawnSize(Number((e.currentTarget as HTMLInputElement).value))} />
        </label>
      ) : null}
      {tool === 'halve' ? (
        <button type="button" class="bar-btn god-halve-do" data-testid="god-halve-do" onClick={() => onHalve?.()}>
          {t('god.halve.do')}
        </button>
      ) : null}
      {tool ? (
        <span class="god-tools-hint" data-testid="god-tool-hint">
          {tool === 'move' ? (troops === 0 ? t(touchKey('god.hint.moveNone', touch)) : t(touchKey('god.hint.move', touch), { n: troops })) : t(touchKey(OF_NATION.has(tool) && !nationSelected ? 'god.hint.pickNation' : (`god.hint.${tool}` as MessageKey), touch))}
        </span>
      ) : null}
      {refused !== 0 ? (
        <span class="god-tools-hint panel-warn" data-testid="god-tool-refusal" role="status">
          {t('refusal.lead')} {t(REFUSAL_KEY[refused as Exclude<Refusal, 0>] ?? 'refusal.noEffect')}
        </span>
      ) : null}
    </div>
  );
}

import { SPAWN_NATION_MAX } from '../shared/commands';
import type { Refusal } from '../shared/commands';
import { REFUSAL_KEY, type GodToolId as GodTool } from './GodTab';
import { t, touchKey, type MessageKey } from './i18n';
import { useTouch } from './usePhone';
import { dateOfTick } from '../shared/calendar';

const TOOLS: readonly GodTool[] = ['revolt', 'nation', 'battle', 'brush', 'nuke', 'city', 'raze', 'move', 'pancake', 'halve'];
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
      {TOOLS.map((k) => (
        <button key={k} type="button" class={tool === k ? 'bar-btn active' : 'bar-btn'} data-testid={`god-tool-${k}`} aria-pressed={tool === k} onClick={() => onTool(k)}>
          {t(`god.tool.${k}` as MessageKey)}
        </button>
      ))}
      {undoTo !== undefined && onUndo ? (
        <button type="button" class="bar-btn" data-testid="god-undo" title={t('god.undoTitle', { date: dateOf(undoTo) })} onClick={() => onUndo(undoTo)}>
          {t('god.undo')}
        </button>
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

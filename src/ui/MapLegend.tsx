import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { legendFor, type MapMode } from '../shared/mapModes';
import type { Ground } from './grounds';
import { t, type MessageKey } from './i18n';
import { zonesOf } from './legendText';
import { starPath } from '../render/units/sieges';

/** The outline of a fortress's star of reach `r` as an SVG path: the map's own (`starPath`). */
function starOutline(r: number): string {
  const at: string[] = [];
  const point = (x: number, y: number): void => void at.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  starPath({ beginPath: () => {}, moveTo: point, lineTo: point, closePath: () => {} }, 0, 0, r);
  return `M${at.join('L')}Z`;
}

/** The holders the sea-control legend lists at most (PLAN 4.10c), and the air superiority's (PLAN 5.10). */
const SEA_HOLDERS_SHOWN = 8;

/**
 * Legend for the current map mode (PLAN 1.30): swatches and notes, bottom right. In the
 * sea-control mode (PLAN 4.10c) also who holds the seas, in their colours, with their zones, and
 * the zone under the cursor named with its holder. In the air-superiority mode (PLAN 5.10) the
 * same of the air: who holds how many zones (the contested as one row), and the zone under the
 * cursor.
 * `phone` (a phone's width; the user's choice of 2026-10-29, ADR-760): folded to its title, top
 * left, and a tap on the title opens it. A narrow desk's (`fold`, R200) the same, in the same place (R203, ADR-1140 (b):
 * opened in the bottom band it lay over the war row).
 */
export function MapLegend({
  mode,
  groundShown = false,
  selected,
  seaHolders = [],
  seaHover = null,
  airHolders = [],
  airHover = null,
  phone = false,
  fold = false,
  corridors = false,
  forts = false,
  grounds = [],
}: {
  mode: MapMode;
  /** The ground of T2 and T3 shown (PLAN 7.4f3): occupied land is a tint in the occupier's colour, not hatched. */
  groundShown?: boolean;
  selected: string | null;
  seaHolders?: { name: string; color: number; zones: number }[];
  seaHover?: { name: string; holder: string | null } | null;
  /** A null name: the contested zones. */
  airHolders?: { name: string | null; color: number; zones: number }[];
  /** 'contested', a nation's name, or null for no one. */
  airHover?: { holder: string | null } | null;
  /** A phone's width: folded to its title until tapped. */
  phone?: boolean;
  /** A narrow desk (R200): folded to its title until clicked; at the top left as a phone's (R203, ADR-1140 (b)). */
  fold?: boolean;
  /** A breakthrough corridor in force somewhere (ROADMAP R286): its line, on every mode. */
  corridors?: boolean;
  /** The world has fortresses (ROADMAP R528): their star, on every mode. */
  forts?: boolean;
  /** The map's grounds and their colours (ROADMAP R493): the terrain mode's rows; none for a world with no terrain layer, whose key has a note. */
  grounds?: Ground[];
}) {
  const folds = phone || fold;
  const [open, setOpen] = useState(false);
  // What the units' signs say (ROADMAP R111): behind a "?" in the title, so the legend covers no more of the map until asked.
  const [signs, setSigns] = useState(false);
  // How high it is, for the ranking over it on a desk (ROADMAP R494): each mode's rows are its own.
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const root = document.documentElement;
    const put = (): void => root.style.setProperty('--key-h', `${el.offsetHeight}px`);
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--key-h');
    };
  }, []);
  const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
  const listed = mode === 'terrain' && grounds.length > 0;
  const rows = (listed ? grounds : legendFor(mode)).map(([color, key]) => (
    <div class="legend-row" key={key}>
      {color !== null ? <span class="legend-swatch" style={{ background: hex(color) }} /> : null}
      <span>{t((key === 'legend.occupied' && groundShown ? 'legend.occupiedTint' : key) as MessageKey)}</span>
    </div>
  ));
  return (
    <aside ref={box} class={folds ? 'map-legend foldable' : 'map-legend'} data-testid="map-legend" data-mode={mode} data-open={folds ? String(open) : undefined}>
      {folds ? (
        <button type="button" class="legend-title legend-toggle" data-testid="legend-toggle" aria-expanded={open} title={t(open ? 'legend.fold' : 'legend.unfold')} onClick={() => setOpen(!open)}>
          {open ? '▾' : '▸'} {t(`mapMode.${mode}` as MessageKey)}
        </button>
      ) : (
        <div class="legend-title">
          {t('legend.key', { mode: t(`mapMode.${mode}` as MessageKey) })}
          <button type="button" class="legend-signs" data-testid="legend-signs" aria-expanded={signs} title={t('legend.signs')} onClick={() => setSigns(!signs)}>
            ?
          </button>
        </div>
      )}
      {folds && !open ? null : (
        <>
      {mode === 'diplomacy' && selected ? <div class="legend-selected">{selected}</div> : null}
      {listed ? <div class="legend-grounds">{rows}</div> : rows}
      {corridors ? (
        <div class="legend-row" data-testid="legend-corridor" title={t('legend.corridorHint')}>
          <span class="legend-swatch legend-corridor" />
          <span>{t('legend.corridor')}</span>
        </div>
      ) : null}
      {forts ? (
        <div class="legend-row" data-testid="legend-fort">
          <svg class="legend-star" viewBox="-7 -7 14 14" aria-hidden="true">
            <path d={starOutline(6)} />
          </svg>
          <span>{t('legend.fort')}</span>
        </div>
      ) : null}
      {/* What the units' signs say (ROADMAP R111): on every mode, the counters and markers are the same. A phone's opened legend has it. */}
      {signs || folds ? (
        <div class="legend-row legend-units" data-testid="legend-units">
          <span>{t(groundShown ? 'legend.unitsClose' : 'legend.units')}</span>
        </div>
      ) : null}
      {mode === 'seaControl' ? (
        <>
          {seaHolders.slice(0, SEA_HOLDERS_SHOWN).map((h) => (
            <div class="legend-row" key={`sea-${h.name}`} data-testid="sea-holder">
              <span class="legend-swatch" style={{ background: hex(h.color) }} />
              <span>{zonesOf(h.name, h.zones)}</span>
            </div>
          ))}
          {seaHolders.length > SEA_HOLDERS_SHOWN ? <div class="legend-row">{t('legend.seaMore', { n: seaHolders.length - SEA_HOLDERS_SHOWN })}</div> : null}
          {seaHover ? (
            <div class="legend-selected" data-testid="sea-hover">
              {seaHover.holder ? t('legend.seaHoverHeld', { sea: seaHover.name || t('legend.seaUnnamed'), name: seaHover.holder }) : t('legend.seaHoverOpen', { sea: seaHover.name || t('legend.seaUnnamed') })}
            </div>
          ) : null}
        </>
      ) : null}
      {mode === 'airControl' ? (
        <>
          {airHolders.slice(0, SEA_HOLDERS_SHOWN).map((h) => (
            <div class="legend-row" key={`air-${h.name ?? 'contested'}`} data-testid="air-holder">
              <span class="legend-swatch" style={{ background: hex(h.color) }} />
              <span>{zonesOf(h.name, h.zones)}</span>
            </div>
          ))}
          {airHolders.length > SEA_HOLDERS_SHOWN ? <div class="legend-row">{t('legend.seaMore', { n: airHolders.length - SEA_HOLDERS_SHOWN })}</div> : null}
          {airHolders.length === 0 ? <div class="legend-row" data-testid="air-holder-none">{t('legend.airNone')}</div> : null}
          {airHover ? (
            <div class="legend-selected" data-testid="air-hover">
              {airHover.holder === 'contested' ? t('legend.airHoverContested') : airHover.holder ? t('legend.airHoverHeld', { name: airHover.holder }) : t('legend.airHoverOpen')}
            </div>
          ) : null}
        </>
      ) : null}
        </>
      )}
    </aside>
  );
}

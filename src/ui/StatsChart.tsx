import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { chartColours } from '../shared/color';
import { ofItsTime } from '../shared/arms';
import { CHART_METRICS, seriesOf, topNations, type ChartMetric } from '../shared/statSeries';
import { t, type MessageKey } from './i18n';
import { displayName } from './NationPanel';

/** Its width and its words' size before they are measured, and its height to its width. */
const WIDTH = 576;
const WORD = 11;
const ASPECT = 220 / 520;
/** The room about the lines for the figures and the dates, in px as shown at words of `WORD` px (more with larger ones); a chart
 *  narrower than `NARROW` has less for the figures. */
const PAD = { l: 58, r: 9, t: 9, b: 22 };
const NARROW = 440;
const PAD_NARROW = 38;
const TOP = 5;
/** Gridlines of the value axis and dated ticks of the time axis (PLAN 7.4f12, the critic's N14). */
const Y_TICKS = 4;
const X_TICKS = 5;
/** Dates with room beside each other on a narrow chart (R484). */
const X_TICKS_NARROW = 3;
/** Ticks nearer than the longest month give the day too (R477): five in January all read "January 1938". */
const MONTH_HOURS = 24 * 31;

/** The sample of `pts` nearest tick `tk`, or null (PLAN 7.4f12: the value under the cursor). */
export function sampleAt(pts: readonly (readonly [number, number])[], tk: number): readonly [number, number] | null {
  let best: readonly [number, number] | null = null;
  for (const p of pts) if (!best || Math.abs(p[0] - tk) < Math.abs(best[0] - tk)) best = p;
  return best;
}

export interface StatsChartProps {
  load: () => Promise<Float32Array>;
  /** Changes when the sim advanced (refetch). */
  refreshKey: number;
  /** Nations (living and dead) with names and colours. */
  nations: { id: number; name: string; color: number }[];
  /** The selected nation is always charted. */
  selected: number;
  /** Month and year of a tick (x-axis labels), and its day where `day` asks for it. */
  labelOf: (tick: number, day: boolean) => string;
  onClose: () => void;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const short = (v: number): string => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(0)}k` : v.toFixed(0));

/**
 * Statistics charts (PLAN 1.34b): one metric (land, income, treasury, army men, casualties) over
 * the monthly samples, for the top 5 nations at the latest sample plus the selected one. SVG lines
 * in the nations' colours, with a legend. Gridlines at the quarters of the value axis and five
 * dates on the time axis (three on a narrow chart); under the cursor, the month and each line's value
 * then (PLAN 7.4f12). Drawn at the size it is shown, a unit a px (R484).
 */
export function StatsChart({ load, refreshKey, nations, selected, labelOf, onClose }: StatsChartProps) {
  const [rows, setRows] = useState<Float32Array>(new Float32Array(0));
  const [metric, setMetric] = useState<ChartMetric>('land');
  /** The tick under the cursor, or null. */
  const [hoverTick, setHoverTick] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void load().then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [refreshKey]);
  const ids = topNations(rows, metric, TOP);
  if (selected !== 0 && !ids.includes(selected)) ids.push(selected);
  const lines = ids.map((id) => ({ id, pts: seriesOf(rows, id, metric) })).filter((l) => l.pts.length > 0);
  let t0 = Infinity;
  let t1 = -Infinity;
  let vMax = 0;
  for (const l of lines) {
    for (const [tk, v] of l.pts) {
      t0 = Math.min(t0, tk);
      t1 = Math.max(t1, tk);
      vMax = Math.max(vMax, v);
    }
  }
  // Drawn at the size it is shown (R484): one drawing scaled to every screen had its dates 6 px high on a phone.
  const svg = useRef<SVGSVGElement>(null);
  const [{ width, word }, setSize] = useState({ width: WIDTH, word: WORD });
  const empty = lines.length === 0 || t1 <= t0;
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const put = (): void => {
      const [w, f] = [Math.round(el.getBoundingClientRect().width) || WIDTH, parseFloat(getComputedStyle(el).fontSize) || WORD];
      setSize((s) => (s.width === w && s.word === f ? s : { width: w, word: f }));
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    return () => ro.disconnect();
  }, [empty]);
  const height = Math.round(width * ASPECT);
  // A larger interface's words want more of it, and its panel may be no wider: 1400 px at 130 %.
  const k = word / WORD;
  const narrow = width < NARROW * k;
  const left = (narrow ? PAD_NARROW : PAD.l) * k;
  const top = PAD.t * k;
  const dates = narrow ? X_TICKS_NARROW : X_TICKS;
  const day = (t1 - t0) / (dates - 1) < MONTH_HOURS;
  const w = width - left - PAD.r * k;
  const h = height - top - PAD.b * k;
  const sx = (tk: number): number => left + (t1 > t0 ? ((tk - t0) / (t1 - t0)) * w : w / 2);
  const sy = (v: number): number => top + h - (vMax > 0 ? (v / vMax) * h : 0);
  const byId = new Map(nations.map((n) => [n.id, n]));
  // Each line told apart from those above it (R82h: France's and the United States' blues, ΔE 19), in the legend too.
  const drawn = chartColours(lines.map((l) => byId.get(l.id)?.color ?? 0x999999));
  const colourOf = new Map(lines.map((l, i) => [l.id, hex(drawn[i]!.color)]));
  const dashedOf = new Set(lines.filter((_, i) => drawn[i]!.dashed).map((l) => l.id));
  return (
    <aside class="history-panel stats-chart" data-testid="stats-chart" data-metric={metric}>
      <header class="ranking-head">
        <span>{t('chart.title')}</span>
        <select data-testid="chart-metric" value={metric} onChange={(e) => setMetric((e.currentTarget as HTMLSelectElement).value as ChartMetric)}>
          {CHART_METRICS.filter(ofItsTime).map((m) => (
            <option key={m} value={m}>
              {t(`chart.${m}` as MessageKey)}
            </option>
          ))}
        </select>
        <button type="button" class="panel-close" data-testid="chart-close" aria-label={t('panel.close')} onClick={onClose}>
          ×
        </button>
      </header>
      {empty ? (
        <div class="panel-note" data-testid="chart-empty">
          {t('chart.empty')}
        </div>
      ) : (
        <svg
          ref={svg}
          viewBox={`0 0 ${width} ${height}`}
          class="chart-svg"
          data-testid="chart-svg"
          onPointerMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width) * width;
            setHoverTick(x < left || x > left + w ? null : t0 + ((x - left) / w) * (t1 - t0));
          }}
          onPointerLeave={() => setHoverTick(null)}
        >
          {Array.from({ length: Y_TICKS + 1 }, (_, i) => {
            const v = (vMax * i) / Y_TICKS;
            return (
              <g key={`y${i}`} data-testid="chart-ytick">
                <line x1={left} y1={sy(v)} x2={left + w} y2={sy(v)} class={i === 0 ? 'chart-axis' : 'chart-grid'} />
                <text x={left - 4} y={sy(v)} dy="0.35em" class="chart-label" text-anchor="end">
                  {short(v)}
                </text>
              </g>
            );
          })}
          <line x1={left} y1={top} x2={left} y2={top + h} class="chart-axis" />
          {Array.from({ length: dates }, (_, i) => {
            const tk = t0 + ((t1 - t0) * i) / (dates - 1);
            return (
              <g key={`x${i}`} data-testid="chart-xtick">
                <line x1={sx(tk)} y1={top + h} x2={sx(tk)} y2={top + h + 3} class="chart-axis" />
                <text x={sx(tk)} y={height - 4 * k} class="chart-label" text-anchor={i === 0 ? 'start' : i === dates - 1 ? 'end' : 'middle'}>
                  {labelOf(tk, day)}
                </text>
              </g>
            );
          })}
          {hoverTick !== null ? <line x1={sx(hoverTick)} y1={top} x2={sx(hoverTick)} y2={top + h} class="chart-cursor" /> : null}
          {lines.map((l) => (
            <polyline
              key={l.id}
              data-testid="chart-line"
              data-nation={l.id}
              data-points={l.pts.length}
              class={l.id === selected ? 'chart-line selected' : 'chart-line'}
              stroke={colourOf.get(l.id)}
              stroke-dasharray={dashedOf.has(l.id) ? '6 3' : undefined}
              data-dashed={dashedOf.has(l.id) ? '1' : undefined}
              points={l.pts.map(([tk, v]) => `${sx(tk).toFixed(1)},${sy(v).toFixed(1)}`).join(' ')}
            />
          ))}
        </svg>
      )}
      {hoverTick !== null && lines.length > 0 ? (
        <div class="chart-hover" data-testid="chart-hover">
          <span class="chart-hover-date">{labelOf(sampleAt(lines[0]!.pts, hoverTick)?.[0] ?? hoverTick, day)}</span>
          {lines.map((l) => {
            const s = sampleAt(l.pts, hoverTick);
            return s ? (
              <span key={l.id} class="nation-chip" data-testid="chart-hover-value" data-nation={l.id} data-value={s[1]}>
                <span class="chip-swatch" style={{ background: colourOf.get(l.id) }} />
                {Math.round(s[1]).toLocaleString('en-US')}
              </span>
            ) : null;
          })}
        </div>
      ) : null}
      <div class="chips chart-legend">
        {lines.map((l) => (
          <span key={l.id} class="nation-chip" data-testid="chart-legend" data-nation={l.id} data-colour={colourOf.get(l.id)}>
            {/* A dashed line's swatch dashed as its line (R82h). */}
            <span
              class="chip-swatch"
              style={{ background: dashedOf.has(l.id) ? `repeating-linear-gradient(90deg, ${colourOf.get(l.id)} 0 4px, transparent 4px 6px)` : colourOf.get(l.id) }}
            />
            {byId.has(l.id) ? displayName(byId.get(l.id)!.name) : `#${l.id}`}
          </span>
        ))}
      </div>
    </aside>
  );
}

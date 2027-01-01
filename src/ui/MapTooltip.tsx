import type { ReadonlySignal } from '@preact/signals';
import type { SeaHint } from '../shared/protocol';
import type { FortHover, MapHover } from './mapHover';
import type { CorridorHere } from '../render/fx/corridors';
import { displayName } from './NationPanel';
import { fullName, t } from './i18n';
import { sameText } from './seaHintText';

/**
 * What is under the mouse (PLAN 7.4f7, the critic's "no tooltip on hover"): the nation's name by
 * the cursor, and who holds the land when another does; over a city's dot (PLAN 7.4f13, the
 * critic's N6, "no city panel") the city first, "capital" when it is one, and its province's
 * unrest. No pointer events: it never takes a click. Given the signal, not its value: a mouse
 * move re-renders this, not the whole HUD.
 */
/** Where the tooltip goes: right of and below the mouse, its width within the screen (ROADMAP R38c; critic run 46,
 * R46-N2: a note 546 px wide on a 390-px phone). At least 200 px wide: nearer the right edge it moves left. Within
 * FLIP_PX of the screen's bottom it stands above the mouse (ROADMAP R39c; critic run 47, R47-N2: 871-957 px on a
 * 900-px screen, over the bottom bar). */
function place(x: number, y: number): Record<string, string> {
  const screen = typeof window === 'undefined' ? 1600 : window.innerWidth;
  const tall = typeof window === 'undefined' ? 900 : window.innerHeight;
  const room = Math.min(360, screen - 16);
  let left = x + 14;
  if (screen - left - 8 < Math.min(200, room)) left = Math.max(8, screen - 8 - Math.min(200, room));
  const at = y + 16 + FLIP_PX > tall ? { bottom: `${Math.max(8, tall - y + 8)}px` } : { top: `${y + 16}px` };
  return { left: `${left}px`, ...at, maxWidth: `${Math.min(room, screen - left - 8)}px` };
}

/** The room below the mouse the tooltip needs, else it stands above (R39c): its tallest, a city with notes. */
const FLIP_PX = 180;

/** A siege in words (ROADMAP R528): who, for how long, with how many against how many; and when the fortress falls. */
function SiegeNote({ siege, by }: { siege: NonNullable<FortHover['siege']>; by: string }) {
  const men = (v: number, to = Math.round): string => (to(v / 100) * 100).toLocaleString('en-US');
  // Too few before it: rounded apart, or they could read as many as are in it.
  const few = siege.left === -1;
  const days = Math.floor(siege.days);
  const left = Math.max(1, Math.ceil(siege.left));
  return (
    <div class="map-tooltip-note" data-testid="tooltip-siege" data-left={siege.left < 0 ? siege.left : left}>
      {t(days <= 1 ? 'tooltip.siege.new' : 'tooltip.siege', { name: by, days, men: men(siege.men, few ? Math.floor : Math.round), inside: men(siege.inside, few ? Math.ceil : Math.round) })}{' '}
      {siege.left < 0 ? t(few ? 'tooltip.siege.rests' : siege.left === -3 ? 'tooltip.siege.sea' : 'tooltip.siege.fed') : t(left === 1 ? 'tooltip.siege.left.one' : 'tooltip.siege.left', { days: left })}
    </div>
  );
}

export function MapTooltip({ hover: signal, nameOf, goneOf, unrestOf, bySea, seaNeutral, seaOpen, seaAshore, seaPlain, landing, tapAgain, corridors }: { hover: ReadonlySignal<MapHover | null>; nameOf: (id: number) => string | null; goneOf?: (id: number) => boolean; unrestOf: (province: number) => number | null; bySea?: ReadonlySignal<number>; seaNeutral?: ReadonlySignal<boolean>; seaOpen?: ReadonlySignal<boolean>; seaAshore?: ReadonlySignal<boolean>; seaPlain?: ReadonlySignal<boolean>; landing?: ReadonlySignal<SeaHint | null>; tapAgain?: ReadonlySignal<boolean>; corridors?: ReadonlySignal<CorridorHere[]> }) {
  const hover = signal.value;
  const sea = bySea !== undefined && hover !== null && hover.cell >= 0 && bySea.value === hover.cell;
  if (!hover) return null;
  const owner = hover.owner !== 0 ? nameOf(hover.owner) : null;
  const holder = hover.holder !== 0 ? nameOf(hover.holder) : null;
  const name = owner ?? holder;
  // The sea, with a landing at sea selected (ROADMAP R36b): why a click there is refused.
  const open = sea && seaOpen?.value === true;
  if (!name && !hover.city && !open) return null;
  const unrest = hover.city && hover.province !== 0 ? unrestOf(hover.province) : null;
  return (
    <div class="map-tooltip" data-testid="map-tooltip" style={place(hover.x, hover.y)}>
      {hover.city ? (
        <div class="map-tooltip-name" data-testid="tooltip-city">
          {hover.city.name}
          {hover.city.capital ? <span class="map-tooltip-note"> · {t('tooltip.capital')}</span> : null}
        </div>
      ) : null}
      {name ? <div class={hover.city ? 'map-tooltip-nation' : 'map-tooltip-name'}>{fullName(name)}</div> : null}
      {/* A nation gone by now, on the time-lapse's map (R165, critic run 78): said so, and why a click picks nothing. */}
      {name && goneOf?.(owner ? hover.owner : hover.holder) ? (
        <div class="map-tooltip-note" data-testid="tooltip-gone">
          {t('tooltip.gone')}
        </div>
      ) : null}
      {owner && holder && hover.holder !== hover.owner ? <div class="map-tooltip-note">{t('tooltip.occupiedBy', { name: displayName(holder) })}</div> : null}
      {/* A fortress, and its siege (ROADMAP R528). */}
      {hover.city?.fort ? (
        <div class="map-tooltip-note" data-testid="tooltip-fort">
          {t(hover.city.fort.sea ? 'tooltip.fort.sea' : 'tooltip.fort', { men: hover.city.fort.men.toLocaleString('en-US'), days: hover.city.fort.holds })}
        </div>
      ) : null}
      {hover.city?.fort?.siege ? <SiegeNote siege={hover.city.fort.siege} by={displayName(nameOf(hover.city.fort.siege.by) ?? `#${hover.city.fort.siege.by}`)} /> : null}
      {/* A breakthrough corridor here (ROADMAP R286): whose, and for how long. */}
      {(corridors?.value ?? []).map((c) => (
        <div key={c.nation} class="map-tooltip-note map-tooltip-corridor" data-testid="tooltip-corridor" data-nation={c.nation}>
          {Math.ceil(c.days) <= 1 ? t('tooltip.corridorLast', { name: displayName(nameOf(c.nation) ?? `#${c.nation}`) }) : t('tooltip.corridor', { name: displayName(nameOf(c.nation) ?? `#${c.nation}`), n: Math.ceil(c.days) })}
        </div>
      ))}
      {unrest !== null ? <div class="map-tooltip-nation" data-testid="tooltip-unrest">{t('tooltip.unrest', { n: Math.round(unrest) })}</div> : null}
      {open ? (
        <div class="map-tooltip-note" data-testid="tooltip-sea-open">
          {t(seaPlain?.value === true ? 'tooltip.bySeaOpenPlain' : seaAshore?.value === true ? 'tooltip.bySeaOpenAshore' : 'tooltip.bySeaOpen')}
        </div>
      ) : sea && seaNeutral?.value === true ? (
        <div class="map-tooltip-note" data-testid="tooltip-sea-refused">
          {t('tooltip.bySeaNeutral')}
        </div>
      ) : sea && landing?.value?.rejoin !== undefined ? (
        <div class="map-tooltip-note" data-testid="tooltip-by-sea" data-rejoin="1">
          {t('tooltip.bySeaRejoin', { port: landing.value.rejoin })}
        </div>
      ) : sea && (landing?.value?.marks.length ?? 0) > 1 ? (
        <div class="map-tooltip-note" data-testid="tooltip-by-sea" data-landings={landing!.value!.marks.length}>
          {t('tooltip.bySeaMany', { n: landing!.value!.marks.length })}
        </div>
      ) : sea && landing?.value?.marks[0]?.same === true ? (
        <div class="map-tooltip-note" data-testid="tooltip-by-sea" data-same="1" data-days={landing.value.sails?.days}>
          {sameText(landing.value)}
        </div>
      ) : sea ? (
        <div class="map-tooltip-note" data-testid="tooltip-by-sea">
          {t('tooltip.bySea')}
        </div>
      ) : null}
      {sea && landing?.value?.part ? (
        // Some of the selection only (ROADMAP R34l): how many go by sea, and the rest march.
        <div class="map-tooltip-note" data-testid="tooltip-by-sea-part" data-sea={landing.value.part.sea} data-all={landing.value.part.all}>
          {t('tooltip.bySeaPart', { n: landing.value.part.sea, m: landing.value.part.all })}
        </div>
      ) : null}
      {sea && tapAgain?.value ? (
        // A tap's (ROADMAP R34k3, ADR-849): the first shows, a second there orders.
        <div class="map-tooltip-note" data-testid="tooltip-tap-again">
          {t('tooltip.tapAgain')}
        </div>
      ) : null}
    </div>
  );
}

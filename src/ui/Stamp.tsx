import { useEffect } from 'preact/hooks';
import { t } from './i18n';

/** From the stamp's coming to its landing, ms: `stamp-slam` in `style.css` lands so long after it begins. */
export const STAMP_MS = 420;
/** Those that have landed (by `of`): shown again, a stamp is there and does not come down twice. */
const landed = new Set<string>();

/**
 * A rubber stamp on a card (ROADMAP R460, ADR-1387): how a war of the player's ended, brought down at a tilt; `onLand` as
 * it lands (its thud). With reduced motion it is there at once.
 */
export function Stamp({ kind, of, onLand }: { kind: 'victory' | 'defeat' | 'peace' | 'over' | 'fallen'; of: string; onLand: () => void }) {
  const fresh = !landed.has(of);
  useEffect(() => {
    if (landed.has(of)) return;
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      landed.add(of);
      onLand();
    }, still ? 0 : STAMP_MS);
    return () => clearTimeout(timer);
  }, [of]);
  return (
    <span class={fresh ? `stamp stamp-${kind} stamp-new` : `stamp stamp-${kind}`} data-testid="stamp" data-stamp={kind}>
      {t(`stamp.${kind}`)}
    </span>
  );
}

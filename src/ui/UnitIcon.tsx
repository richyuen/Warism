import type { TemplateInfo } from '../shared/protocol';
import type { Worn } from '../shared/unitLooks';
import { iconOf, PATHS } from './unitIcons';

const DOMAIN_CLASS = ['land', 'sea', 'air'] as const;

/**
 * A template's icon tile, for a list row. With `onClick` it is a button (ADR-767: a wing's selects
 * it, God Mode's arms its placing), `label` its name for a screen reader and `pressed` its state;
 * without, a picture beside the row's name, which says what it is.
 */
export function UnitIcon({ template, hat, onClick, label, pressed, testId }: { template: Pick<TemplateInfo, 'nameKey' | 'symbol' | 'domain' | 'look'> | undefined; hat?: Worn | undefined; onClick?: () => void; label?: string; pressed?: boolean; testId?: string }) {
  if (!template) return null;
  const icon = iconOf(template, hat);
  const cls = `unit-icon unit-icon-${DOMAIN_CLASS[template.domain] ?? 'land'}`;
  const svg = (
    <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
      <path d={PATHS[icon]} />
    </svg>
  );
  return onClick ? (
    <button type="button" class={pressed ? `${cls} unit-icon-btn on` : `${cls} unit-icon-btn`} data-icon={icon} data-testid={testId} aria-label={label} aria-pressed={pressed} title={label} onClick={onClick}>
      {svg}
    </button>
  ) : (
    <span class={cls} data-icon={icon} aria-hidden="true">
      {svg}
    </span>
  );
}

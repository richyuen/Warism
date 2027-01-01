import type { TechInfo } from '../shared/protocol';
import type { TraitInfo } from '../shared/traits';
import { t, type MessageKey } from './i18n';
import en from './i18n/en.json';

/** What a trait does, in words. In a world of the century's inventions (`techs` with an `arm`, ROADMAP R559) the research it speeds or slows is an army's new arms: `<key>.arms`. */
export function traitText(trait: Pick<TraitInfo, 'descKey'>, techs: readonly TechInfo[]): string {
  const own = `${trait.descKey}.arms`;
  return t((own in en && techs.some((k) => k.arm) ? own : trait.descKey) as MessageKey);
}

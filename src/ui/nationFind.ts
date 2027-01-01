import { displayName, fullName, listName } from './i18n';

/** A name for the filter: lower case, its accents dropped ("São Tomé" holds "sao"). */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Other names a nation is typed by, by its tag (ROADMAP R55h; critic run 55: "uk" and "ussr" found nothing): one held
 * when it starts with the filter (two letters at least); its tag held whole. Its own name is matched as before.
 */
const ALIASES: Record<string, readonly string[]> = {
  ENG: ['uk', 'britain', 'great britain', 'england', 'gb'],
  USA: ['us', 'usa', 'america'],
  SOV: ['ussr', 'soviet', 'russia', 'cccp'],
  NED: ['holland', 'dutch'],
  IRN: ['persia'],
  SIA: ['thailand'],
  CZS: ['czech'],
  JAP: ['nippon'],
};

/** Whether nation `name` (an i18n key, "nation.ENG", or a spawned one's "=Name") is held by filter `key`, folded. */
export function nationMatches(name: string, key: string): boolean {
  if (key === '') return true;
  // By the name it is called by and by its whole one (ROADMAP R558).
  if (fold(listName(name)).includes(key)) return true;
  const tag = name.startsWith('nation.') ? name.slice(7) : '';
  if (tag === '') return false;
  if (tag.toLowerCase() === key) return true;
  return key.length >= 2 && (ALIASES[tag] ?? []).some((a) => a.startsWith(key));
}

/** Whether filter `key` is nation `name`'s own name, tag or one of its other names whole: the one chosen first. */
export function nationIs(name: string, key: string): boolean {
  const tag = name.startsWith('nation.') ? name.slice(7) : '';
  return fold(displayName(name)) === key || fold(fullName(name)) === key || (tag !== '' && (tag.toLowerCase() === key || (ALIASES[tag] ?? []).includes(key)));
}

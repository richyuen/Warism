/**
 * i18n (PROMPT.md "i18n from day one, English first"; PLAN 0.21).
 *
 * - Catalogs are flat JSON maps of message keys; `en.json` is the source of truth and its keys
 *   type `MessageKey`, so a missing key is a compile error.
 * - `t(key, params)` interpolates `{name}` placeholders. Reading `locale.value` inside `t`
 *   makes every Preact component that renders text re-render on a locale change.
 * - `qps` is a generated pseudo-locale (accented and bracketed): it reveals hard-coded strings
 *   and truncation in the UI without needing a translator.
 * - The choice persists in localStorage; the first visit follows navigator.language.
 * - The pseudo-locale is offered in a dev build only, or where localStorage has
 *   `warsim.testLocale` = 1 (the e2e specs; PLAN 7.16c, critic run 7: "'Pseudo-locale (i18n test)'
 *   is still in the player's language list"). A release build that finds it saved speaks English.
 */
import { signal } from '@preact/signals';
import { lacksArms } from '../../shared/arms';
import en from './en.json';

export type MessageKey = keyof typeof en;
export const LOCALES = ['en', 'qps'] as const;
export type Locale = (typeof LOCALES)[number];

const STORAGE_KEY = 'warsim.locale';
const TEST_LOCALE_KEY = 'warsim.testLocale';

/** Whether the pseudo-locale is offered (module comment). */
function testLocaleOn(): boolean {
  if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV) return true;
  try {
    return localStorage.getItem(TEST_LOCALE_KEY) === '1';
  } catch {
    return false;
  }
}

/** The locales the language picker offers: `qps` only where `testLocaleOn`. */
export const OFFERED_LOCALES: readonly Locale[] = LOCALES.filter((l) => l !== 'qps' || testLocaleOn());

const ACCENTS: Record<string, string> = {
  a: 'å', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ',
  n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'û', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ',
  N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
};

/** Pseudo-localises a message: accents letters outside {placeholders}, pads ~30% and brackets. */
export function pseudo(msg: string): string {
  let out = '';
  let depth = 0;
  for (const ch of msg) {
    if (ch === '{') depth++;
    if (depth === 0) out += ACCENTS[ch] ?? ch;
    else out += ch;
    if (ch === '}') depth = Math.max(0, depth - 1);
  }
  const pad = '·'.repeat(Math.ceil(msg.length * 0.3));
  return `⟦${out}${pad}⟧`;
}

const catalogs: Record<Locale, Record<string, string>> = {
  en,
  qps: Object.fromEntries(Object.entries(en).map(([k, v]) => [k, pseudo(v)])),
};

function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (OFFERED_LOCALES as readonly string[]).includes(v);
}

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    /* storage unavailable (private mode): fall through */
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'en';
  return isLocale(nav) ? nav : 'en';
}

export const locale = signal<Locale>(initialLocale());
// The page's language from the start, not only after a change (a stored pseudo-locale, ADR-763).
if (typeof document !== 'undefined') document.documentElement.lang = locale.value === 'qps' ? 'en-XA' : locale.value;

export function setLocale(l: Locale): void {
  locale.value = l;
  try {
    localStorage.setItem(STORAGE_KEY, l);
  } catch {
    /* not persisted */
  }
  document.documentElement.lang = l === 'qps' ? 'en-XA' : l;
}

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  // A message that names an arm the game's scenario has not got (ROADMAP R522) has words without it, `<key>.without`.
  const own = lacksArms() && `${key}.without` in en ? (`${key}.without` as MessageKey) : key;
  const msg = catalogs[locale.value][own] ?? en[own];
  if (!params) return msg;
  const states = short ? ARTICLED : null;
  // A name ending in s takes a bare apostrophe: "United States' air force", not "United States's" (ROADMAP R55h;
  // critic run 55). Only a filled {name}'s; text written in a message keeps its own.
  return msg.replace(/\{(\w+)\}('s\b)?/g, (m, name: string, poss: string | undefined, at: number) => {
    if (!(name in params)) return m;
    const plain = String(params[name]);
    const v = states?.has(plain) ? inSentence(states.get(plain)!, plain, msg, at, at + m.length) : plain;
    return poss ? (/s$/.test(v) ? `${v}'` : `${v}'s`) : v;
  });
}

/** A message's words for a finger where it has them (`<key>.touch`: tap, one finger, two fingers), else its own. */
export function touchKey(key: MessageKey, touch: boolean): MessageKey {
  const k = `${key}.touch`;
  return touch && k in en ? (k as MessageKey) : key;
}

/**
 * Whether the game's world calls its states by their short names (`nation.<TAG>.short`, ROADMAP R558, ADR-1458): "Austria beat France at Wagram", where
 * the map and the head of its panel have the Austrian Empire. Set once, as a game's page starts, from its scenario's file (`shortNames`).
 */
let short = false;
export function callShort(on: boolean): void {
  short = on;
}

const THE = 'the ';
/** The states with an article in a sentence ("the Papal States"), by their short name alone, as a list has it. */
const ARTICLED: ReadonlyMap<string, string> = new Map(Object.entries(en).filter(([k, v]) => k.startsWith('nation.') && k.endsWith('.short') && v.startsWith(THE)).map(([, v]) => [v.slice(THE.length), v]));

/** A state's name put into a message from `at` to `end`: with its article, a capital's at a sentence's start; without where it stands as a label ("Papal States: 3 zones", "Dossier · Papal States"). */
function inSentence(full: string, plain: string, msg: string, at: number, end: number): string {
  if ((at === 0 && (end === msg.length || msg[end] === ':' || msg.startsWith(' (', end))) || msg.endsWith(' · ', at)) return plain;
  return at === 0 || /[.!?] $/.test(msg.slice(0, at)) ? full.charAt(0).toLocaleUpperCase() + full.slice(1) : full;
}

/** A state's short name ("Austria"), whatever game is on; its own where it has none. In a sentence of the title's, `the` keeps its article. */
export function shortName(key: string, the = false): string {
  const k = `${key}.short`;
  if (!(k in en)) return fullName(key);
  const v = t(k as MessageKey);
  return !the && v.startsWith(THE) ? v.slice(THE.length) : v;
}

/** The whole name of an i18n key, or of a '=' + literal name (spawned nations): what the map and the head of its panel call a state. */
export function fullName(key: string): string {
  return key.startsWith('=') ? key.slice(1) : t(key as MessageKey);
}

/** Display name of an i18n key, or of a '=' + literal name: a state's short one where its world has them (`callShort`). */
export function displayName(key: string): string {
  return short ? shortName(key) : fullName(key);
}

/** A state in a list it is looked for in: "Austria (Austrian Empire)", to be found by either. */
export function listName(key: string, byShort = short): string {
  const full = fullName(key);
  const name = byShort ? shortName(key) : full;
  return name === full ? full : `${name} (${full})`;
}

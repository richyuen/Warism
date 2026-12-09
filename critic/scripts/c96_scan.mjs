// Critic run 96: scan every output of this run (critic/c96* and the older-named probes' c85_/c88_/c90_/c91_ json and logs
// written since SINCE) for page errors ("pageerror"), console errors kept in an `errors` array, and non-empty `ok` / `bad`
// lists; one line per file with something, and a count. Usage: [SINCE=iso] node critic/scripts/c96_scan.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
const dir = path.resolve(import.meta.dirname, '..');
const since = new Date(process.env.SINCE ?? '2026-12-08T23:25:00').getTime();
const files = readdirSync(dir).filter((f) => /^c(8[0-9]|9[0-6]).*\.(json|log)$/.test(f) && statSync(path.join(dir, f)).mtimeMs >= since);
let hits = 0, audio = 0;
for (const f of files) {
  // Run 96: Chrome's own warning of an audio context made before a gesture (the page makes one at its start) is counted apart, not as an error.
  const raw = readFileSync(path.join(dir, f), 'utf8');
  audio += (raw.match(/AudioContext was not allowed to start/g) ?? []).length;
  const t = raw.replace(/"warning: The AudioContext was not allowed to start[^"]*",?\s*/g, '');
  const pe = (t.match(/pageerror/g) ?? []).length;
  const errs = [...t.matchAll(/"errors\d?":\s*\[\s*"([^"]{0,160})/g)].map((m) => m[1]);
  const ok = [...t.matchAll(/"ok":\s*\[\s*"([^"]{0,120})/g)].map((m) => m[1]);
  const okLog = [...t.matchAll(/\bok \[([^\]]+)\]/g)].map((m) => m[1].slice(0, 120));
  if (pe || errs.length || ok.length || okLog.length) {
    hits++;
    console.log(`${f}: pageerror ${pe}; errors ${errs.slice(0, 2).join(' | ')}; ok ${[...ok, ...okLog].slice(0, 2).join(' | ')}`);
  }
}
console.log(`files ${files.length}, with something ${hits}; Chrome's audio-context warnings ${audio}`);

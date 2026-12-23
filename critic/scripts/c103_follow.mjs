// Critic run 103 (new; uiUxPolish, tanks: R499's camera): the diorama's own page, auto-battle, no hand on it: every half second how many of the player's are in the page's view and under no card, where the camera looks, and
// how often it turns back (a move of over 2 units against the last one). Sea: the same of the ships. Usage: BASE=... node critic/scripts/c103_follow.mjs <W> <H> <touch|desk> <land|sea> "<query>" [seconds=70]
import { chromium } from '@playwright/test';
const [W, H] = [+process.argv[2], +process.argv[3]], touch = process.argv[4] === 'touch', sea = process.argv[5] === 'sea', q = process.argv[6], S = +(process.argv[7] ?? 70), L = `c103fol_${W}x${H}_${(process.env.TAG ?? q).replace(/\W+/g, '_').slice(0, 40)}`;
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] }), p = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage(), er = [];
p.on('pageerror', (e) => er.push(e.message)); await p.goto(`${process.env.BASE}/diorama.html?${sea ? 'sea=1&' : ''}${q}`); const K = sea ? '__sea' : '__diorama'; await p.waitForFunction((k) => window[k]?.ready === true, K, { timeout: 180000 });
const rows = []; const shots = new Set([10, 30, 60]);
for (let i = 0; i < S * 2; i++) {
  await p.waitForTimeout(500);
  const r = await p.evaluate(([k, sea]) => { const d = window[k], s = d.state(), of = (sea ? s.ships : s.balls).filter((x) => x.side === 0 && !x.out && !x.sunk && !x.gone && !x.fled); const see = of.filter((x) => { const [a, c] = sea ? d.screenOf(x.id) : d.screenOf({ ball: x.id }); return a >= 0 && a <= innerWidth && c >= 0 && c <= innerHeight; }); const clear = see.filter((x) => { const [a, c] = sea ? d.screenOf(x.id) : d.screenOf({ ball: x.id }); return document.elementFromPoint(a, c)?.tagName === 'CANVAS'; }); const t = s.camera?.target ?? null; return { n: of.length, see: see.length, clear: clear.length, t: t ? [+t[0].toFixed(1), +t[2].toFixed(1)] : null, over: s.over != null && s.over !== false }; }, [K, sea]);
  rows.push(r); if (shots.has(i / 2)) await p.screenshot({ path: `critic/shots/${L}_${i / 2}s.png` }); if (r.over) break;
}
await p.waitForTimeout(500); await p.screenshot({ path: `critic/shots/${L}_end.png` });
let turns = 0, last = null; for (let i = 1; i < rows.length; i++) { if (!rows[i].t) break; const d = [rows[i].t[0] - rows[i - 1].t[0], rows[i].t[1] - rows[i - 1].t[1]]; const m = Math.hypot(...d); if (m > 1.2) { if (last && d[0] * last[0] + d[1] * last[1] < 0) turns++; last = d; } }
const empty = rows.filter((r) => r.n > 0 && r.see === 0).length, hid = rows.filter((r) => r.n > 0 && r.clear === 0).length;
console.log(JSON.stringify({ W, H, q, samples: rows.length, n0: rows[0]?.n, emptyHalfSeconds: empty, noneClearHalfSeconds: hid, turnsBack: turns, over: rows.at(-1)?.over, series: rows.filter((_, i) => i % 6 === 0).map((r) => `${r.see}/${r.n}@${r.t}`), errors: er })); await b.close(); console.log('done:');

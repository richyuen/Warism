# Critic run 92: the builder's census of the replay's stages (tools/diag/trackFronts.ts) on HEAD and on 21b070eb (before
# Batches 60 and 61), own seed: the large land fronts (>= 200 cells), the men within 120 km of each side at the stage's date and
# at its window's opening, both engaged samples; the smaller side's men summed over the Eastern Front's (ADR-968, ADR-970).
import json, sys
A, B = sys.argv[1], sys.argv[2]
def load(f):
    d = json.load(open(f, encoding='utf-8'))
    return d if isinstance(d, list) else d.get('rows', d)
a, b = load(A), load(B)
key = lambda r: (r['date'], r['by'], (r.get('note') or '')[:28])
bk = {key(r): r for r in b}
men = lambda s: s['men'] if isinstance(s, dict) and 'men' in s else s
tot = {'A': 0, 'B': 0}; tot43 = {'A': 0, 'B': 0}; op = {'A': 0, 'B': 0}; op43 = {'A': 0, 'B': 0}; s43 = {'A': [0, 0], 'B': [0, 0]}
print(list(a[0].keys()))
for r in a:
    if r.get('left', 0) < 200 and r.get('cells', 0) < 200: continue
    q = bk.get(key(r))
    note = r.get('note') or ''
    if not ((r['by'] == 'SOV' and r['date'] < '1945-05-01' and any(w in note for w in ('Moscow', 'Uranus', 'Caucasus', 'Kursk', 'Smolensk', 'Leningrad', 'Bagration', 'Vistula', 'Hungary', 'Memel'))) or (r['by'] == 'GER' and any(w in note for w in ('Kharkov', 'Stalingrad')))): continue
    if not r.get('landFront', r.get('front')): continue
    f = lambda x: None if x is None else (round(men(x['attacker']) / 1000), round(men(x['defender']) / 1000), round(x['opening']['attacker'] / 1000), round(x['opening']['defender'] / 1000), x['window']['both'], x['window']['samples'])
    fa, fb = f(r), f(q)
    print(r['date'], r['by'], (r.get('note') or '')[:44], '| HEAD', fa, '| before', fb)
    for k, v in (('A', fa), ('B', fb)):
        if v is None: continue
        tot[k] += min(v[0], v[1]); op[k] += min(v[2], v[3])
        if r['date'] >= '1943-06': tot43[k] += min(v[0], v[1]); op43[k] += min(v[2], v[3]); s43[k][0] += v[4]; s43[k][1] += v[5]
print('smaller side, men (k) at the date, all Eastern fronts: HEAD', tot['A'], 'before', tot['B'], '; from June 1943: HEAD', tot43['A'], 'before', tot43['B'])
print('smaller side, men (k) at the window opening: HEAD', op['A'], 'before', op['B'], '; from June 1943: HEAD', op43['A'], 'before', op43['B'])
print('samples of the windows with both sides engaged, from June 1943: HEAD', s43['A'], 'before', s43['B'])

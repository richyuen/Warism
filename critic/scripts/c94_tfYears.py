# Critic run 94: the builder's census (trackFronts.ts JSON) of two codes by year: the smaller side's men at the opening and at the date,
# samples with both engaged, lost by takers and by defenders, over the large land stages (200 cells or more at the opening of either).
# Usage: python critic/scripts/c94_tfYears.py <head.json> <old.json> [min cells=200] [SOV,GER...: only stages by these]
import json, sys
def load(f):
    d = json.load(open(f, encoding='utf-8'))
    return d if isinstance(d, list) else d.get('rows', d)
a, b = load(sys.argv[1]), load(sys.argv[2])
mn = int(sys.argv[3]) if len(sys.argv) > 3 else 200
by = set(sys.argv[4].split(',')) if len(sys.argv) > 4 else None
key = lambda r: (r['date'], r['by'], (r.get('note') or '')[:28], r.get('kind'))
bk = {}
for r in b: bk.setdefault(key(r), r)
men = lambda s: s['men'] if isinstance(s, dict) and 'men' in s else s
def f(x):
    if x is None: return None
    o, w, l = x['opening'], x['window'], x['lost']
    return dict(cells=x.get('left', 0), oa=o['attacker'] / 1e3, od=o['defender'] / 1e3, a=men(x['attacker']) / 1e3, d=men(x['defender']) / 1e3, both=w['both'], n=w['samples'], la=l['attacker'] / 1e3, ld=l['defender'] / 1e3)
Y = {}
for r in a:
    if by and r['by'] not in by: continue
    q = bk.get(key(r)); A, B = f(r), f(q)
    if max(A['cells'], B['cells'] if B else 0) < mn: continue
    y = r['date'][:4]
    for k, x in (('H', A), ('O', B)):
        if x is None: continue
        s = Y.setdefault(y, {}).setdefault(k, [0] * 7); s[0] += min(x['oa'], x['od']); s[1] += min(x['a'], x['d']); s[2] += x['both']; s[3] += x['n']; s[4] += x['la']; s[5] += x['ld']; s[6] += 1
for y in sorted(Y):
    H, O = Y[y].get('H', [0] * 7), Y[y].get('O', [0] * 7)
    print(f"{y}: {H[6]} stages | HEAD openings {H[0]:.0f}k dates {H[1]:.0f}k both {H[2]}/{H[3]} lost {H[4]:.0f}k/{H[5]:.0f}k | OLD openings {O[0]:.0f}k dates {O[1]:.0f}k both {O[2]}/{O[3]} lost {O[4]:.0f}k/{O[5]:.0f}k")

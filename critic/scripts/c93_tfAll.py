# Critic run 93: the builder's census of the replay's stages (tools/diag/trackFronts.ts, 1938-01-01 to 1954-01-01) on two codes: every large
# land stage (200 cells or more at its opening): both sides' men near at the opening and at the date, both engaged samples, what each side
# lost in the window; and the sums. Usage: python critic/scripts/c93_tfAll.py <head.json> <old.json> [min cells=200]
import json, sys
def load(f):
    d = json.load(open(f, encoding='utf-8'))
    return d if isinstance(d, list) else d.get('rows', d)
a, b = load(sys.argv[1]), load(sys.argv[2])
mn = int(sys.argv[3]) if len(sys.argv) > 3 else 200
key = lambda r: (r['date'], r['by'], (r.get('note') or '')[:28], r.get('kind'))
bk = {}
for r in b: bk.setdefault(key(r), r)
men = lambda s: s['men'] if isinstance(s, dict) and 'men' in s else s
def f(x):
    if x is None: return None
    o, w, l = x['opening'], x['window'], x['lost']
    return dict(cells=x.get('left', 0), oa=o['attacker'] / 1e3, od=o['defender'] / 1e3, a=men(x['attacker']) / 1e3, d=men(x['defender']) / 1e3, both=w['both'], n=w['samples'], la=l['attacker'] / 1e3, ld=l['defender'] / 1e3)
S = {'H': [0] * 6, 'O': [0] * 6}
for r in a:
    q = bk.get(key(r)); A, B = f(r), f(q)
    if max(A['cells'], B['cells'] if B else 0) < mn: continue
    fm = lambda x: 'none' if x is None else f"opening {x['oa']:.0f}k/{x['od']:.0f}k, at date {x['a']:.0f}k/{x['d']:.0f}k, both engaged {x['both']}/{x['n']}, lost {x['la']:.0f}k/{x['ld']:.0f}k"
    print(r['date'], r['by'], (r.get('note') or '')[:46], f"({A['cells']} cells) | HEAD", fm(A), '| OLD', fm(B))
    for k, x in (('H', A), ('O', B)):
        if x is None: continue
        s = S[k]; s[0] += min(x['oa'], x['od']); s[1] += min(x['a'], x['d']); s[2] += x['both']; s[3] += x['n']; s[4] += x['la']; s[5] += x['ld']
for k, n in (('H', 'HEAD'), ('O', 'OLD')): print(f"{n}: smaller side's men, sum: opening {S[k][0]:.0f}k, at date {S[k][1]:.0f}k; both engaged {S[k][2]} of {S[k][3]}; lost by takers {S[k][4]:.0f}k, by defenders {S[k][5]:.0f}k")

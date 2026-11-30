# Critic run 94 (new): R266 off the builder's test: every ring of the 1938h timeline (any key whose value is a list of [lon, lat] pairs), whether
# two of its sides cross. Usage: python critic/scripts/c94_rings.py
import json
d = json.load(open(r'C:\Git\Warism\data\scenarios\1938h\timeline.json', encoding='utf-8'))
def rings(o, path):
    if isinstance(o, list):
        if len(o) >= 3 and all(isinstance(p, list) and len(p) == 2 and all(isinstance(v, (int, float)) for v in p) for p in o): yield path, o
        else:
            for i, x in enumerate(o): yield from rings(x, path + [i])
    elif isinstance(o, dict):
        for k, x in o.items(): yield from rings(x, path + [k])
def cr(a, b, c, e):
    f = lambda p, q, r: (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
    return f(a, b, c)*f(a, b, e) < 0 and f(c, e, a)*f(c, e, b) < 0
n = bad = 0
for p, r in rings(d, []):
    if r[0] == r[-1]: r = r[:-1]
    n += 1; m = len(r)
    for i in range(m):
        for j in range(i+2, m):
            if i == 0 and j == m-1: continue
            if cr(r[i], r[(i+1) % m], r[j], r[(j+1) % m]):
                bad += 1; print('cross', p, i, j, r[i], r[j]); break
print('rings', n, 'crossings', bad)

# Critic run 94: reads c94_hunger.ts's logs: per nation the year's and January to June's men lost to hunger and in fights, and the mean of the
# formations unfed. Usage: python critic/scripts/c94_hgRead.py <log>...
import re, sys
def rd(f):
    out = {}; m = None
    for l in open(f, encoding='utf-8', errors='replace'):
        a = re.match(r'== (\d{4}-\d\d)', l)
        if a: m = a.group(1); continue
        a = re.match(r'\s+([A-Z]{3}): (\d+) formations, unfed ([\d.]+).*longest unfed ([\d.]+) d; men lost: hunger ([\d.]+)k, fights ([\d.]+)k, other ([\d.]+)k; formations gone (\d+) \(([\d.]+)k men, unfed and unengaged ([\d.]+)k\)', l)
        if a: out[(m, a.group(1))] = [float(x) for x in a.groups()[1:]]
    return out
for f in sys.argv[1:]:
    d = rd(f); print(f)
    for t in ('GER', 'ITA', 'ROM', 'HUN', 'SOV'):
        s = [0] * 4; h = [0] * 4; u = []
        for (m, n), v in d.items():
            if n != t: continue
            for i, j in ((0, 3), (1, 4), (2, 5), (3, 7)): s[i] += v[j]
            u.append(v[1])
            if m[5:] <= '06':
                for i, j in ((0, 3), (1, 4), (2, 5), (3, 7)): h[i] += v[j]
        if u: print('  %s year: hunger %.0fk fights %.0fk gone %.0fk; Jan-Jun: hunger %.0fk fights %.0fk gone %.0fk; unfed a month (mean) %s' % (t, s[0], s[1], s[3], h[0], h[1], h[3], ' '.join('%.0f' % x for x in u)))

# Critic run 93: sums c93_hunger.ts's logs: per nation and year, men lost to hunger and in fights, HEAD and f2bd4862.
# Usage: python critic/scripts/c93_hgSum.py <years> [min k]
import re, sys, collections
years = sys.argv[1].split(','); mn = float(sys.argv[2]) if len(sys.argv) > 2 else 20
tot = {}
for code in ('head', 'old'):
    for y in years:
        try: t = open(f'critic/c93_hg_{code}_{y}.log', encoding='utf-8').read()
        except FileNotFoundError: continue
        mon = None
        for l in t.splitlines():
            m = re.match(r'== (\d{4})-(\d\d)', l)
            if m: mon = m.group(0)[3:]
            m = re.match(r'\s+(\w+): \d+ formations.*hunger ([\d.]+)k, fights ([\d.]+)k', l)
            if m:
                k = (m.group(1), y)
                tot.setdefault(k, {}).setdefault(code, [0, 0])
                tot[k][code][0] += float(m.group(2)); tot[k][code][1] += float(m.group(3))
for k in sorted(tot, key=lambda k: (k[1], -max(v[0] for v in tot[k].values()))):
    v = tot[k]
    if max(x[0] for x in v.values()) < mn: continue
    print(k[1], k[0], '| HEAD hunger %.0fk fights %.0fk' % tuple(v.get('head', [0, 0])), '| f2bd4862 hunger %.0fk fights %.0fk' % tuple(v.get('old', [0, 0])))

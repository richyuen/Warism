# Critic run 94: c94_bulkcmp.sh's comparison in one process: the bulk sets on HEAD against run 93's, file by file with the seconds stripped.
import os, re, glob
os.chdir(r'C:\Git\Warism\critic')
def strip(f):
    out = []
    for l in open(f, encoding='utf-8', errors='replace').read().splitlines():
        l = re.sub(r'[, ]+[0-9.]+ ?s$', '', l, count=1); l = re.sub(r'[0-9.]+ s,', ' s,', l); l = re.sub(r'[0-9.]+ ?ms', '', l); out.append(l)
    return out
brk = re.compile(r'[1-9][0-9]* broken|^broken [1-9]', re.M)
for old, new in (('c93_li', 'c94_li'), ('c93_sr', 'c94_sr'), ('c93_nv', 'c94_nv')):
    same, diff, miss, b, bo = 0, [], 0, [], []
    fs = sorted(glob.glob(new + '/*.log'))
    for f in fs:
        n = os.path.basename(f); o = os.path.join(old, n)
        if brk.search(open(f, encoding='utf-8', errors='replace').read()): b.append(n)
        if not os.path.exists(o): miss += 1; continue
        if brk.search(open(o, encoding='utf-8', errors='replace').read()): bo.append(n)
        if strip(o) == strip(f): same += 1
        else: diff.append(n)
    print(f'{new} vs {old}: finished {len(fs)} of {len(glob.glob(old + "/*.log"))}; same {same}, differ {len(diff)}, no old file {miss}; broken in {new} {b}, in {old} {bo}')
    if diff: print('  differ:', ' '.join(diff)[:900])

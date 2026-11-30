# Critic run 94: makes this run's copies of run 93's scripts (c93_ -> c94_, seeds 93xxx -> 94xxx, ports 5494 -> 5496, 5495 -> 5497,
# the old code f2bd4862 -> 17b43be8 with run 93's starts). Those that re-run a named case of run 93 keep its seeds: written by hand.
import io, os, re, glob
D = r'C:\Git\Warism\critic\scripts'
skip = {'c93_mk.py', 'c93_abl.py', 'c93_jobsE.txt', 'c93_jobsN.txt', 'c93_hgAll.sh', 'c93_hgSeeds.sh', 'c93_fpSeeds.sh', 'c93_fpSeedsOld.sh', 'c93_fpAll.sh', 'c93_laneK.sh'}
fs = [f for f in sorted(glob.glob(os.path.join(D, 'c93_*'))) if os.path.basename(f) not in skip]
fs += [os.path.join(D, 'c92_laneD.sh')]
for f in fs:
    b = os.path.basename(f)
    t = io.open(f, encoding='utf-8', newline='').read()
    old = 'c93' if b.startswith('c93') else 'c92'
    t = t.replace('c92_starts', 'c@@_starts').replace('c92_dist', 'c@@_dist')
    t = t.replace(old, 'c94').replace('run 93', 'run 94').replace('run 92', 'run 93').replace('c@@', 'c93')
    t = re.sub(r'(?<![0-9.])9[23](\d{3})(?![0-9])', r'94\1', t)
    t = t.replace('5494', '5496').replace('5495', '5497').replace('5492', '5496').replace('5493', '5497')
    t = t.replace('f2bd4862', '17b43be8')
    o = os.path.join(D, 'c94_' + b[4:])
    if os.path.exists(o):
        print('exists', o)
        continue
    io.open(o, 'w', encoding='utf-8', newline='').write(t)
    print(os.path.basename(o), 'other refs:', sorted(set(re.findall(r'c9[0-3]_\w+', t))))

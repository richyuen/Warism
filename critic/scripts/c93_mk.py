# Critic run 93: makes this run's copies of run 92's scripts (c92_ -> c93_, seeds 92xxx -> 93xxx, ports 5492 -> 5494, 5493 -> 5495).
# Those that re-run a named case of run 92 keep its seeds: they are written by hand.
import io, os, re, glob
D = r'C:\Git\Warism\critic\scripts'
skip = {'c92_abl236.sh', 'c92_group3.sh', 'c92_laneR.sh', 'c92_runH.sh', 'c92_forNow.ts', 'c92_forNowWhy.ts', 'c92_bisect.sh', 'c92_fpSeeds.sh', 'c92_laneD.sh', 'c92_laneW.sh', 'c92_laneX.sh', 'c92_laneA.sh', 'c92_laneB.sh', 'c92_laneE.sh', 'c92_chainPerf.sh'}
for f in sorted(glob.glob(os.path.join(D, 'c92_*'))):
    b = os.path.basename(f)
    if b in skip:
        continue
    t = io.open(f, encoding='utf-8', newline='').read()
    t = t.replace('c92', 'c93').replace('run 92', 'run 93')
    t = re.sub(r'(?<![0-9.])92(\d{3})(?![0-9])', r'93\1', t)
    t = t.replace('5492', '5494').replace('5493', '5495')
    o = os.path.join(D, b.replace('c92_', 'c93_'))
    if os.path.exists(o):
        print('exists', o)
        continue
    io.open(o, 'w', encoding='utf-8', newline='').write(t)
    print(os.path.basename(o))

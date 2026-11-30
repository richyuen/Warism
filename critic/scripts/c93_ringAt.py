# Critic run 93: the timeline's events whose ring holds a point (lon, lat), between two dates.
# Usage: python critic/scripts/c93_ringAt.py <lon> <lat> <from> <to>
import json, sys
lon, lat, a, b = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3], sys.argv[4]
d = json.load(open('data/scenarios/1938h/timeline.json', encoding='utf-8'))
ev = d['events'] if isinstance(d, dict) else d
def inside(r):
    n, c, j = len(r), False, len(r) - 1
    for i in range(n):
        (xi, yi), (xj, yj) = r[i], r[j]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi: c = not c
        j = i
    return c
for e in ev:
    if a <= e['date'] <= b and e.get('ring') and inside(e['ring']):
        print(e['date'], e.get('hour'), e['kind'], e.get('by') or e.get('to') or e.get('nation'), 'of', e.get('of') or e.get('from'), '|', e.get('note'))

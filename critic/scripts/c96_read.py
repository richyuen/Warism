# Critic run 96: a probe's JSON printed in its log, read back short. Usage: python c96_read.py <log> [key ...]
import json, sys
t = open(sys.argv[1], encoding='utf-8').read()
i = t.index('{'); j = json.loads(t[i:t.rindex('}', 0, t.rindex('done:')) + 1]) if 'done:' in t else json.loads(t[i:t.rindex('}') + 1])
def cut(o): s = json.dumps(o); return s if len(s) < int(sys.argv[0] and 1800) else s[:1800] + '...'
keys = sys.argv[2:] or list(j)
for k in keys:
    o = j
    for part in k.split('.'): o = o.get(part) if isinstance(o, dict) else None
    print(k, cut(o))

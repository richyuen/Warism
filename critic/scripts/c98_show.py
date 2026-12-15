# Critic run 98: print chosen keys of the JSON a probe's log holds (its last {...} block). Usage: python c98_show.py <log> [key ...]
import json, sys
t = open(sys.argv[1], encoding='utf-8', errors='replace').read()
i = t.find('{'); j = t.rfind('}')
try:
    d = json.loads(t[i:j+1])
except Exception as e:
    print('no json', e, t[-800:]); sys.exit()
keys = sys.argv[2:] or list(d.keys())
for k in keys:
    v = d.get(k)
    s = json.dumps(v, ensure_ascii=False)
    print(f'{k}: {s[:1500]}')

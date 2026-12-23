# Critic run 102: the frames A/B side by side (c85_pf_lookfps logs of HEAD and run 101's build).
import json,glob,re
for f in sorted(glob.glob('critic/c102_ab_*_*.log')):
    t=open(f,encoding='utf8').read(); i=t.find('{')
    try: d=json.JSONDecoder().raw_decode(t[i:])[0]
    except Exception as e: print(f,e); continue
    def walk(x,p=''):
        if isinstance(x,dict):
            if 'meanFps' in x: print(f[-9:-4],p,x['fps'],x['meanFps'],'p95',x['p95'],'worst',x['worst'])
            else:
                for k,v in x.items(): walk(v,k)
    walk(d)

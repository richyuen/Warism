# Critic run 102: the fights' JSON read (critic/c102_fight_*.json).
import json,glob
for f in sorted(glob.glob('critic/c102_fight_*.json')):
    j=json.load(open(f,encoding='utf-8')); print('==',f[13:],j.get('error'),j['errors'])
    g=lambda *k: __import__('functools').reduce(lambda o,x:(o or {}).get(x) if isinstance(o,dict) else None,k,j)
    o=j.get('opening') or {}; print(' opening first',o.get('first'),'last',o.get('last'),'far',o.get('fartherBy'))
    print(' C fps',g('C','fps'),'field',g('C','fieldShare'),'balls',g('C','balls'),'small',g('C','layout','small'),'out',g('C','layout','outside'),'bar',g('C','layout','underBar'),'own',(g('C','afterOrder') or {}).get('own'))
    print(' GOD',j.get('GOD')); print(' D',(g('D','endCard','text') or '')[:420].encode('ascii','replace').decode(),g('D','endCard','inside'))
    print(' E',(g('E','summary','text') or '')[:260].encode('ascii','replace').decode(),g('E','summary','inside'),'after',g('E','menAfter'),'over',g('E','card','overlaps'),'bg',g('E','card','bg'))
    print(' F',g('F','hashHeldOnLeave'),'H',g('H','offered'),'found',g('found','units'),g('found','sides'))

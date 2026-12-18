# Critic run 101: the figures of a c101_fight_*.json the report reads, on a few lines.
import json,sys,io
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
for p in sys.argv[1:]:
    j=json.load(open(p,encoding='utf-8')); print('=====',p)
    print(' errors',j['errors'],'error',(j.get('error') or '')[:300])
    f=j.get('found') or {}; print(' found',f.get('id'),f.get('place'),f.get('units'),[(s['tag'],s['formations'],s['wings'],s['men']) for s in f.get('sides',[])])
    a2=j.get('A2'); 
    if a2: print(' A2',a2.get('at'),a2.get('selected'),a2.get('fellBack'),a2.get('error'),(a2.get('panel') or {}).get('compact'),(a2.get('panel') or {}).get('box'),[(b['id'],b['box'],b['onTop']) for b in (a2.get('panel') or {}).get('buttons',[])])
    print(' A button',(j.get('A',{}).get('button') or {}).get('box'),(j.get('A',{}).get('button') or {}).get('text'),'men',j.get('A',{}).get('menBefore'))
    B=j.get('B',{}); tl=B.get('timeline') or []
    print(' B',{k:v for k,v in B.items() if k not in('timeline','battle')})
    key=[t for i,t in enumerate(tl) if i==0 or t['clouds']!=tl[i-1]['clouds'] or t['shown']!=tl[i-1]['shown'] or t['btn']!=tl[i-1]['btn'] or t['paused']!=tl[i-1]['paused']]
    for t in key: print('    ',t['ms'],t['clouds'],t['shown'],t['prep'],t['btn'],t['paused'],t['scale'])
    print(' opening',json.dumps(j.get('opening')))
    C=j.get('C',{}); lay=C.get('layout',{})
    print(' C fieldShare',C.get('fieldShare'),'fps',C.get('fps'),'balls',C.get('balls'),'title',C.get('title'),'small',lay.get('small'),'outside',lay.get('outside'),'under',lay.get('underBar'),'cut',lay.get('cut'))
    print(' C order sel',C.get('selectedAfterPress'),'after',C.get('afterOrder'))
    D=j.get('D',{}); print(' D result',json.dumps(D.get('result'))[:700]); ec=D.get('endCard') or {}; print(' D end',ec.get('box'),ec.get('inside'),ec.get('text')); print(' D btns',[(b['id'],b['box'],b['inside']) for b in ec.get('buttons',[])],'hashHeld',D.get('hashHeld'))
    E=j.get('E',{}); print(' E summary',(E.get('summary') or {}).get('box'),(E.get('summary') or {}).get('inside'),(E.get('summary') or {}).get('onTop')); c=E.get('card') or {}; print(' E card bg',c.get('bg'),c.get('opacity'),'overlaps',c.get('overlaps'),'scroll',c.get('scroll')); print(' E text',(c.get('text') or '').replace('\n',' | ')); print(' E menAfter',E.get('menAfter'),'tickSame',E.get('tickSame'),'paused',E.get('paused'),'refusal',E.get('refusal'))
    F=j.get('F') or {}; print(' F',{k:(v if k!='again' else (v or {}).get('id')) for k,v in F.items() if k!='rounds'}); 
    for r in F.get('rounds',[]): print('   round',json.dumps(r)[:500])
    print(' H',json.dumps(j.get('H'))[:300],'G',j.get('G'))

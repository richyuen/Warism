# Critic run 101: the figures of the c101_strip_*.json files on a few lines.
import json,glob,sys,io
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
for p in sorted(glob.glob('critic/c101_strip_*.json')):
    j=json.load(open(p,encoding='utf-8')); S=j.get('S',{})
    print('==',p,'err',j['errors'],(j.get('error') or '')[:200])
    print(' S ids',[(b['id'],b['box']) for b in S.get('buttons',[])])
    print(' S small',S.get('small'),'covered',S.get('covered'),'outside',S.get('outside'),'cut',S.get('cut'),'overlap',S.get('overlap'),'field',S.get('fieldShare'),'mine',S.get('mineInView'),S.get('mineX'))
    print(' hint',S.get('hint'))
    print(' Q',{k:v for k,v in j.get('Q',{}).items() if k!='sample'})
    print(' P',j.get('P')); print(' L',j.get('L'))
    T=j.get('T') or {}
    if T: print(' T bearing',T['before'].get('bearing'),T['afterTurn'].get('bearing'),'dist',T['afterTurn'].get('distance'),T['afterPinch'].get('distance'))
    print(' D',j.get('D'))

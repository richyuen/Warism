# Critic run 97: a probe's JSON (printed in its log before "done:") read back short. Usage: python c97_show.py <fight|sea|tb|ended> <log>
import json, sys
kind, path = sys.argv[1], sys.argv[2]
t = open(path, encoding='utf-8').read()
j = json.loads(t[t.index('{'):t.rindex('}', 0, t.rindex('done:')) + 1])
def p(k, v): print(k, json.dumps(v, ensure_ascii=True)[:int(sys.argv[3]) if len(sys.argv) > 3 else 600])
p('errors', j.get('errors')); p('error', j.get('error'))
if kind == 'fight':
    p('found', j.get('found')); p('A.button', (j.get('A') or {}).get('button')); B = j.get('B') or {}; p('B', {k: B.get(k) for k in ['press', 'secondsToShown', 'paused', 'pausedAfterSpace']})
    C = j.get('C') or {}; L = C.get('layout') or {}
    p('C', {'fps': C.get('fps'), 'fieldShare': C.get('fieldShare'), 'frameWin': L.get('frameWin'), 'outside': L.get('outside'), 'cut': L.get('cut'), 'underBar': L.get('underBar'), 'small': L.get('small'), 'hints': C.get('hints'), 'selected': C.get('selectedAfterPress'), 'afterOrder': C.get('afterOrder'), 'balls': C.get('balls')})
    D = j.get('D') or {}; p('D', {'result': D.get('result'), 'end': {k: (D.get('endCard') or {}).get(k) for k in ['box', 'inside', 'buttons']}, 'left': D.get('leftToGame'), 'outside': (D.get('layout') or {}).get('outside'), 'hashHeld': D.get('hashHeld')})
    p('E', j.get('E')); F = j.get('F') or {}; p('F', {k: F.get(k) for k in ['button', 'press', 'sameTick', 'leave', 'overlayGone', 'hashHeldOnLeave', 'pausedAfterLeave']})
    for r in F.get('rounds', []): p(' round', {k: r.get(k) for k in ['round', 'winner', 'formations', 'tick', 'refusal']})
    p('G', j.get('G'))
elif kind == 'sea':
    p('A', j.get('A')); p('B', j.get('B')); C = j.get('C') or {}; p('C', {k: C.get(k) for k in ['press', 'secondsToShown', 'noticeGone', 'fieldShare', 'hint', 'fps', 'state', 'hashHeld', 'leavingAtOpen']}); p('C.layout', {k: (C.get('layout') or {}).get(k) for k in ['frameWin', 'outside', 'underBar', 'small']})
    D = j.get('D') or {}; p('D', {'afterAll': (D.get('afterAll') or {}).get('picked'), 'pickedAfterPress': (D.get('afterPressOnEnemy') or {}).get('picked'), 'aimedAtIt': D.get('aimedAtIt'), 'targets': (D.get('afterPressOnEnemy') or {}).get('targets')})
    E = j.get('E') or {}; f = E.get('fought') or {}; r = f.get('result') or {}
    p('E.fought', {'over': f.get('over'), 'left': f.get('left'), 'leavingBySide': f.get('leavingBySide'), 'fleets': [(x['id'], x['breaks'], sum(s['ships'] for s in x['ships']), len(x['ships'])) for x in r.get('fleets', [])]})
    p('E', {k: E.get(k) for k in ['end', 'take', 'overlayGone', 'summary', 'refusal', 'hashMoved', 'tickSame']}, ); p('F', j.get('F'))
elif kind == 'tb':
    for k in ['card', 'secondsToReady', 'gl', 'state', 'fpsOpen', 'fpsFight', 'fieldShare', 'outside', 'small', 'links', 'hints', 'selected', 'afterOrder', 'fought', 'endCard']: p(k, j.get(k))
else:
    for k in ['paused', 'screen', 'small', 'under', 'press', 'after', 'options', 'picked']: p(k, j.get(k))
    p('parts', [(x['id'], x['box'], x['inside'], x['onTop']) for x in j.get('parts', [])])

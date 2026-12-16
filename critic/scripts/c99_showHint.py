# Critic run 99: summarises critic/c99_hint.log (c99_hint.mjs) one line a step.
import json, sys
t = open(sys.argv[1], encoding='utf8').read(); t = t[:t.rindex(']') + 1]
for r in json.loads(t):
    print(f"== {r['page']} {r['W']}x{r['H']} touch={r['touch']} err={r.get('err')} errs={r['errs']}")
    for k in ['A_open', 'B_afterTapHint', 'C_afterHelp', 'D_afterAll', 'E_afterOrder']:
        m = r.get(k)
        if not m: continue
        print(f"  {k}: disp={m['display']} box={m['box']} top={m['onTop']} cut={m['cut']} topIn={m['topInside']} cover={m['hintCoversField']} field={m['fieldPts']} units={m['units']}/{m['onScreen']} under={m['underHint']} own={m['ownUnder']} help={m['help']}")
    print('  text:', r.get('A_open', {}).get('text'), '| after:', r.get('E_afterOrder', {}).get('text'), '| ground', r.get('D_ground'), r.get('B_helpErr'), r.get('D_allErr'))

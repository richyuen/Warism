# Critic run 94: writes critic/CRITIC_REPORT.json.
import json, io, subprocess, datetime
d = json.load(io.open(r'C:\Git\Warism\critic\CRITIC_REPORT.json', encoding='utf-8'))
C = '49b8eb0d496c4ea539cd9221e6b31781194c43b6'
for k in ('diplomacyWarDepth', 'emergentDynamics', 'stability', 'naval', 'tanks', 'aircraft', 'aiNukes', 'editorScenarios', 'statsHistory'):
    d['fresh'][k] = {'run': 94, 'commit': C}
d['commit'] = C; d['mode'] = 'focused'
d['scores'] = {k: 8 for k in d['scores']}; d['scores']['emergentDynamics'] = 7
d['blocking'] = [{'id': 'R94-B1', 'title': "diploInvariants reports the rule `mass` broken on new seed 94003 (random diplomacy), where nothing is wrong: the checker asks at the hour's end of a border taken later in the hour (diplomacyWarDepth; not a regression, the same on 17b43be8)",
 'evidence': "npx tsx tools/diag/diploInvariants.ts 94003 random 1826: 'day 50: mass: LIT began a massing on POL with no man on its border's lands', 1 broken (critic/c94_diploinv_94003r.log, c94_dip94003_60.log; 17b43be8 the same, c94_dip94003_old60.log). Traced (critic/scripts/c94_mass.ts, c94_mass2.ts): at the hour's start (tick 1200) Lithuania's three divisions stand on the border's land and Poland holds one border cell, borderOnLands true; the Soviet Union takes Poland's last border cell in the same hour; massBreaks reads after the tick and finds massPoints empty. No massing is told, it is gone within days. Blocking by the brief's letter (ADR-914: every rule a checker reports broken stays blocking, slowClick excepted).",
 'fix': "Ask `mass` in tests/helpers/diploInvariants.ts of the border as the hour opened, or only where a border is still there; the rule stays. Fixed when: 94003 random 1826 reads 0 broken with the rule able to fire (a unit case red on the code before R217) and 94001, 94005, 94007, 94009, 94011 stay 0."}]
d['timestamp'] = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
io.open(r'C:\Git\Warism\critic\CRITIC_REPORT.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(d, indent=1) + '\n')

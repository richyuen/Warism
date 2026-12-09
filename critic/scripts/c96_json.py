# Critic run 96: CRITIC_REPORT.json from run 95's, every dimension scored afresh (the diff since 330f9149 touches all but performance;
# performance by the rotation). Usage (from critic/): python scripts/c96_json.py
import json, datetime
j = json.load(open('CRITIC_REPORT.json')); c = open('c96_commit.txt').read().strip()
scores = {
    'mapVisuals': 8, 'diplomacyWarDepth': 8, 'emergentDynamics': 8, 'godMode': 8, 'editorScenarios': 8, 'statsHistory': 8,
    'uiUxPolish': 7, 'performance': 8, 'stability': 8, 'semanticZoom': 8, 'naval': 8, 'tanks': 8, 'aircraft': 8, 'aiNukes': 8,
}
j['commit'] = c; j['mode'] = 'focused'; j['scores'] = scores
j['fresh'] = {d: {'run': 96, 'commit': c} for d in scores}
j['blocking'] = []
j['timestamp'] = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
open('CRITIC_REPORT.json', 'w', newline='\n').write(json.dumps(j, indent=1) + '\n')

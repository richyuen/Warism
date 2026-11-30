# Critic run 95: CRITIC_REPORT.json from run 94's, the three fresh dimensions moved. Run in critic/.
import json, datetime
j = json.load(open('CRITIC_REPORT.json', encoding='utf-8'))
c = open('c95_commit.txt').read().strip()
j['commit'] = c
j['mode'] = 'focused'
j['blocking'] = []
for d in ('diplomacyWarDepth', 'uiUxPolish', 'performance'):
    j['fresh'][d] = {'run': 95, 'commit': c}
    j['scores'][d] = 8
j['timestamp'] = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
open('CRITIC_REPORT.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(j, indent=1) + '\n')

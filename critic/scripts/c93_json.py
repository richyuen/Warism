# Critic run 93: writes critic/CRITIC_REPORT.json from the scores here and the blocking text.
# Fresh this run: nine dimensions; the other five carried from run 92 (f2bd4862). Usage: python critic/scripts/c93_json.py
import json, datetime
C = open('critic/c93_commit.txt').read().strip()
OLD = 'f2bd4862c99728c477bcf5a9b651d3f9554756c4'
ORDER = ['mapVisuals', 'diplomacyWarDepth', 'emergentDynamics', 'godMode', 'editorScenarios', 'statsHistory', 'uiUxPolish', 'performance', 'stability',
         'semanticZoom', 'naval', 'tanks', 'aircraft', 'aiNukes']
scores = {k: 8 for k in ORDER}
scores['emergentDynamics'] = 7
FRESH = {'mapVisuals', 'diplomacyWarDepth', 'emergentDynamics', 'godMode', 'stability', 'naval', 'tanks', 'aircraft', 'aiNukes'}
fresh = {k: (dict(run=93, commit=C) if k in FRESH else dict(run=92, commit=OLD)) for k in ORDER}
blocking = [dict(
    id='R93-B1',
    title="In the replay 1.45 million Axis men starve in the first half of 1942 with no fight, in a pocket the planner mans and the timeline cuts off (emergentDynamics; a regression of R257a)",
    evidence=("Own seed (the run every player sees), critic/scripts/c93_hunger.ts, men lost while unfed (supply under 0.05) and out of any fight, January to June 1942, GER+ITA+ROM+HUN: HEAD 1,451k (GER 998k, ITA 372k), f2bd4862 44k, 21b070eb (the last release's "
              "sim) 128k; the year 1,977k / 45k / 148k against 591k / 2,057k / 568k lost in fights. Germans on seeds 1, 2, 3, 93711, 93713: 506k, 887k, 506k, 913k, 857k (f2bd4862 48k, 908k, 12k, 166k, 29k). The German army 1,903k on 1 January 1942 -> 954k on 1 July "
              "(f2bd4862 1,886k). The page's chart of the armies falls off a cliff with no battle and no news: critic/shots/c93chart_1941_1943-01-01_panel.png (run 92's build: c93chart_old_...); panels 'Supply 0%' critic/shots/c93starve_*.png; stacks marching round Lake Ladoga into the "
              "pocket critic/shots/c93rs_1942_03-01_37_61_1500_2560x1305.png (old: c93old_...). Cause, traced: R257a's held sectors weigh and man their cells whether a network reaches them or not (77 of the line's 238 Axis cells have none from 2 January 1942, "
              "118 of 228 on 1 July 1944); 80 Axis formations stand in the bulge between Ladoga and Onega on 1 January (f2bd4862 none); the stage of 2 January cuts it off and sets 56 more down in it in its first hour; the planner then orders 40 to 70 a month in (f2bd4862 0). "
              "HEAD with R257a's held sectors off (c93_abl.py, ablA): GER 22k, ITA 103k. ADR-968 wrote the set-down because 120k men starved. critic/c93_hg_*.log, c93_hgs_*.log, c93_pocket*.log, c93_line_*.log, c93_boxMen*.log"),
    fix=("Count and man only those cells of a held sector that a network reaches, have formations march out of a sector with none, and set a stage's left-behind down on fed land (a draft of the first half, c93_abl.py ablB: German army 1,555k on 1 July 1942, R92-B1's four coverages kept); "
         "or let the timeline's stages take the pockets too (that of 2 January 1942 the land between Ladoga and Onega; Leningrad, Estonia and the Kuban on their dates); and a checker rule for an army unfed where the AI keeps it. Fixed when, on rebuilt starts: (1) own seed, "
         "c93_hunger.ts <starts> 1942 1 12 GER,ITA,ROM,HUN,SOV 4 (sums by c93_hgRead.py) reads Axis hunger (GER + ITA + ROM + HUN) of at most 250k in January to June and 300k in the year (HEAD 1,451k, 1,977k; f2bd4862 44k, 45k; 21b070eb 128k, 148k; HEAD without R257a's held sectors 146k, 147k), and 1943 and 1944 at most 60k and 100k German "
         "(HEAD 234k, 282k); (2) seeds 1, 3, 93711, 93713 (SEED=n c93_hunger.ts none 1942 1 12 GER,ITA,ROM,HUN,SOV 4) at most 400k in January to June each (HEAD 888k, 806k, 1,314k, 1,430k; f2bd4862 190k, 66k, 260k, 111k); (3) own seed, c93_boxMen.ts <starts> 1942-01-03,1942-02-01,1942-03-01 'pocket:32.5,41.5,59.9,62.6' "
         "at most 25 Axis formations unfed on each date (HEAD 133, 77, 77; f2bd4862 10, 1, 0; without R257a's held sectors 13 on each); (4) own seed, c93_frontPresence.ts <starts> 1942 07-01 'All Germans on land' at least 1.4M men (HEAD 954k; the draft 1,555k); (5) R92-B1's cases (1) to (4), Normandy's 173 of 200 samples, "
         "Uranus's 27 of 28 and the checker's six seeds stay."))]
out = dict(commit=C, mode='focused', scores=scores, fresh=fresh, blocking=blocking,
           timestamp=datetime.datetime.now().astimezone().isoformat(timespec='seconds'))
open('critic/CRITIC_REPORT.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
print('written', len(blocking[0]['evidence']), len(blocking[0]['fix']))

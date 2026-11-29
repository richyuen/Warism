# Critic run 92: writes critic/CRITIC_REPORT.json from the scores here (performance from argv[1]) and the blocking text.
import json, sys, datetime
C = open('critic/c92_commit.txt').read().strip()
perf = int(sys.argv[1]) if len(sys.argv) > 1 else 8
scores = dict(mapVisuals=8, diplomacyWarDepth=8, emergentDynamics=7, godMode=8, editorScenarios=8, statsHistory=8, uiUxPolish=8,
              performance=perf, stability=8, semanticZoom=8, naval=8, tanks=8, aircraft=8, aiNukes=8)
blocking = [dict(
    id='R92-B1',
    title="In the replay the Eastern Front is hardly manned from 1943 and by the summer of 1944 has almost no Germans on it: the claimed battles of 1943 to 1945 have one army (emergentDynamics)",
    evidence=("CHANGELOG release-2026-11-13 and ADR-958 claim armies standing and fighting on the replay's fronts. Own seed (the run every player sees), coverage of the front's Axis cells by an Axis (Soviet) formation "
              "within 100 km, 21b070eb (before Batch 60) -> HEAD: 15 Jan 1944 64 (62) -> 21 (30) %, 15 June 67 (65) -> 15 (24) %, 1 July 65 (60) -> 20 (27) %, 1 Oct 49 (81) -> 4 (40) %; German formations within 200 km on 1 July 82 -> 5; "
              "seeds 1 to 4 lower too (Axis men near the line 444k -> 162k in the mean of five). The builder's census (tools/diag/trackFronts.ts), five Eastern stages June 1943 to Jan 1945: weaker side 1,950k -> 964k at the openings, "
              "1,049k -> 300k at the dates, both engaged 134 -> 101 of 140 samples; Bagration 148k in 44 formations -> 6k in 3 against 2.0M. Germany's army on 1 Jan 1944 429k in 98 formations -> 128k in 34 with 4M men in the pool and 13k gold idle. "
              "First lower at R236's commit (d184c065: 50 (21) % on 1 July 1944); a lead, not a cause: HEAD with passageOf's holdsPlan clause taken out reads 57 (54) % on 15 Jan 1944. The user's bar (ADR-969, fronts with both sides near) passes: 19 of 24. "
              "critic/shots/c92_east_pair_28may1944.png, c92_east_pair_1jul1944.png, c92_east_pair_26aug1944.png; critic/c92_fp_*.log, c92_fps_*.log, c92_fpb_*.log, c92_tfcmp.log, c92_ga_head.log, c92_ga_wt.log, c92_fpb_abl236.log"),
    fix=("Trace what the planners' orders along a frozen front meet since R236 (passageOf closes the held foe's ground to every way; formations stay in the stacks a stage set them down in, and a window takes the stack) and man the front along "
         "its length again, or set the armies of the Eastern stages down as Normandy's are; and give the census a bar that counts men. Fixed when: (1) on rebuilt starts, own seed, c92_frontPresence.ts 1944 01-15,06-15,07-01,10-01 reads at least "
         "50 (50) % at the first three dates and 40 (60) % at the last (before 64 (62), 67 (65), 65 (60), 49 (81); HEAD 21 (30), 15 (24), 20 (27), 4 (40)); (2) on seeds 1 to 4 at least 350k Axis men within 200 km of the line on 1 July 1944 "
         "(before 410k to 476k; HEAD 129k to 247k; c92_bisect.sh, then c92_fpSeeds.sh 1 2 3 4); (3) trackFronts.ts 1938 1943-06-01 1945-02-01 reads the five Eastern stages with at least 1.8M at the openings, 0.9M at the dates and 130 of 140 samples; "
         "(4) the pages of 28 May, 1 July and 26 August 1944 show both sides along the line; and D-Day, Uranus, 19 of 24 fronts near, the checker's six seeds and R236's stand check stay as now."))]
out = dict(commit=C, mode='focused', scores=scores, fresh={k: dict(run=92, commit=C) for k in scores}, blocking=blocking,
           timestamp=datetime.datetime.now().astimezone().isoformat(timespec='seconds'))
open('critic/CRITIC_REPORT.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
print('written', len(blocking[0]['evidence']))

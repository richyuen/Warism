#!/bin/bash
# Critic run 93 , lane D: editorScenarios and statsHistory (touched: style.css, App.tsx, i18n): run 88's lane C editor,
# scenario, time-lapse and History probes on new seeds 90xxx, at the probes' own size, at 2560 x 1305 and on the phones.
. /c/Git/Warism/critic/scripts/c97_r.sh
r g_editor 97921
r x_editor 97443
r os2_scen critic/c26_critic_standoff.warsim-scenario c94
r timeLapse 97941 400 head 2560 1305
r timeLapse 97945 400 head 393 852
r timeLapse 97945 400 head 734 343
r tlMonths 97947
r histPlace 97961 300 2560 1305
r histPlace 97961 300 393 659
export VW=2560 VH=1305 TAGL=qhd_
r g_editor 97925
r x_editor 97445
echo done > /c/Git/Warism/critic/c97_laneD.done

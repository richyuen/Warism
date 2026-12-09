#!/bin/bash
# Critic run 96: the performance chain alone, once the prep has ended, pinned to the performance cores (logical 0 to 15: R328's finding that
# Windows may keep a session's work on the efficiency cores), then the sound arms of the frames (c96_musicFps) while the machine is still quiet.
cd /c/Git/Warism
until grep -q PREPDONE critic/c96_prep.status 2>/dev/null; do sleep 5; done
sleep 10
powershell -NoProfile -Command "(Get-CimInstance Win32_Processor).LoadPercentage" > critic/c96_pf_loadbefore.txt
cmd //c "start /affinity FFFF /b /wait C:\PROGRA~1\Git\bin\bash.exe critic/scripts/c96_chainPerf.sh"
until [ -f critic/scripts/c96_musicFps.mjs ]; do sleep 5; done
cmd //c "start /affinity FFFF /b /wait C:\PROGRA~1\Git\bin\bash.exe critic/scripts/c96_chainSound.sh"
echo CHAINDONE >> critic/c96_pf.status

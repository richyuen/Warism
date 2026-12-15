#!/bin/bash
# Critic run 97: end every job of this run: the queue's flag, then the run's node and bash processes by command line (c96_, the 5297 preview),
# leaving any other session's (the builder's preview on 4174) alone.
cd /c/Git/Warism
touch critic/c97_stop.flag
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { (\$_.Name -in 'node.exe','bash.exe','sh.exe','xargs.exe','timeout.exe','sleep.exe') -and (\$_.CommandLine -match 'c97_|c96_|c97_dist|5297|c85_|c86_|c88_|c90_|c91_|c92_|c94_|c95_|c77_|landingInvariants|diploInvariants|worldInvariants|workerDeterminism|warOpening|fewNationWars|frontArrivals|heroCeiling|trackFronts') -and (\$_.CommandLine -notmatch '4174') } | ForEach-Object { Write-Output (\"kill \" + \$_.ProcessId + \" \" + \$_.CommandLine.Substring(0, [Math]::Min(90, \$_.CommandLine.Length))); Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }"

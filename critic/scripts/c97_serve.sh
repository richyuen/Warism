#!/bin/bash
# Critic run 97: HEAD's build (critic/c97_dist, with the replay's yearly starts of HEAD's sim) served on 5297 (no script of run 96's starts its
# server). Its process id is kept in critic/c97_serve.pid for the end of the run.
cd /c/Git/Warism
until [ -f critic/c97_starts.done ]; do sleep 3; done
npx vite preview --outDir critic/c97_dist --port 5297 --strictPort --host 127.0.0.1 > critic/c97_serve.log 2>&1 &
echo $! > critic/c97_serve.pid
wait

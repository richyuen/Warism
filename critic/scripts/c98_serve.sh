#!/bin/bash
# Critic run 98: HEAD's build (critic/c98_dist, with the replay's yearly starts of HEAD's sim) served on 5298; pid in critic/c98_serve.pid.
cd /c/Git/Warism
# (started before the starts are in: vite preview serves files added later; the replay probes wait for c98_starts.done)
npx vite preview --outDir critic/c98_dist --port 5298 --strictPort --host 127.0.0.1 > critic/c98_serve.log 2>&1 &
echo $! > critic/c98_serve.pid
wait

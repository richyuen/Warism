#!/bin/bash
# Critic run 99: HEAD's build (critic/c99_dist) served on 5299; pid in critic/c99_serve.pid. (No replay starts this run: statsHistory not due.)
cd /c/Git/Warism
npx vite preview --outDir critic/c99_dist --port 5299 --strictPort --host 127.0.0.1 > critic/c99_serve.log 2>&1 &
echo $! > critic/c99_serve.pid
wait

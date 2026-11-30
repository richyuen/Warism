#!/bin/bash
# Critic run 93, lane Ctx: the lost WebGL context (ADR-1151, ADR-1153) at the supported sizes, off the builder's cases.
cd /c/Git/Warism
export BASE=http://127.0.0.1:5494
for c in phone_rel side_god side_settings desk_running phone_running_max random editor twice booting zoomed; do
  echo "== ctx $c $(date +%T)"; timeout 400 node critic/scripts/c93_ctxLost.mjs $c > critic/c93_ctx_$c.log 2>&1; echo "   exit $?"
done
until [ -f critic/c93_starts.done ]; do sleep 10; done
echo "== ctx desk_replay $(date +%T)"; timeout 400 node critic/scripts/c93_ctxLost.mjs desk_replay > critic/c93_ctx_desk_replay.log 2>&1; echo "   exit $?"
echo done > critic/c93_laneCtx.done

#!/bin/bash
# Critic run 95, lane Ctx: the lost WebGL context (ADR-1151, ADR-1153) at the supported sizes, off the builder's cases.
cd /c/Git/Warism
export BASE=http://127.0.0.1:5495
for c in phone_rel side_god side_settings desk_running phone_running_max random editor twice booting zoomed; do
  echo "== ctx $c $(date +%T)"; timeout 400 node critic/scripts/c95_ctxLost.mjs $c > critic/c95_ctx_$c.log 2>&1; echo "   exit $?"
done
until [ -f critic/c95_starts.done ]; do sleep 10; done
echo "== ctx desk_replay $(date +%T)"; timeout 400 node critic/scripts/c95_ctxLost.mjs desk_replay > critic/c95_ctx_desk_replay.log 2>&1; echo "   exit $?"
echo done > critic/c95_laneCtx.done

#!/bin/bash
# Critic run 100: the probes fixed for the drawer (c100_seaMeet: the sea's "All" behind ☰ on a phone) and the drawer itself (c100_drawer) at the phone sizes.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c100_${s#c100_}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
n c100_seaMeet 97413 393 852 touch 4; n c100_seaMeet 97417 734 343 touch 4; n c100_seaMeet 100415 852 393 touch 4
n c100_drawer 852 393 sea; n c100_drawer 393 852 land; n c100_drawer 393 659 sea; n c100_drawer 852 393 land
echo EXTRADONE

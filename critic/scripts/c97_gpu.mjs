// Critic run 97: a preload (NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs) that adds --force_high_performance_gpu to
// every Chromium a probe launches. This machine is a laptop with two adapters (Intel UHD and an RTX 3070); headless Chromium takes the Intel
// one by default (critic/scripts/c97_glTry.mjs), which is not the supported 1440p desk. No probe is edited.
import { chromium } from '@playwright/test';
const launch = chromium.launch.bind(chromium);
chromium.launch = (o = {}) => launch({ ...o, args: [...(o.args ?? []), '--force_high_performance_gpu'] });

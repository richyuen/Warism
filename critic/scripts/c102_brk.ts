// Critic run 102: the broken lines of setup 30041 3517 with one group, called as c77_nvtrue.ts calls it (its log prints only the count).
import { landingBreaks } from '../../tests/helpers/landingInvariants';
const br = landingBreaks({ seed: 30041, setup: 3517, days: 120, orders: 30041, probeDays: [30, 90], groups: 1, notes: [] });
console.log(JSON.stringify(br, null, 1)); console.log('done:');

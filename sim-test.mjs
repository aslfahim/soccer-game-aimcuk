// Headless play-test: simulate full matches with both teams AI-driven.
// Run: node sim-test.mjs  (from the repo root; not part of the entry)
import { createMatch, resetPositions, stepMatch } from './game/src/world.js';
import { decideActions } from './game/src/ai.js';

function sim(seed) {
  const state = createMatch(seed);
  resetPositions(state, 0);
  const dt = 1 / 60;
  let steps = 0;
  const maxSteps = 60 * 260; // 260 s of simulated time, plenty for a 180 s match
  while (state.phase !== 'fulltime' && steps < maxSteps) {
    const actions = decideActions(state, null); // nobody is human: all AI
    stepMatch(state, actions, dt);
    steps++;
  }
  return { seed, score: state.score, steps, phase: state.phase, stats: state.stats, events: state.events.length };
}

let ok = true;
let totalGoals = 0;
for (const seed of [11, 23, 47, 91]) {
  const r = sim(seed);
  console.log(JSON.stringify(r));
  totalGoals += r.score[0] + r.score[1];
  if (r.phase !== 'fulltime') { console.error('FAIL: match did not reach full time, seed', seed); ok = false; }
  if (r.stats.passes < 5) { console.error('FAIL: too few passes, seed', seed); ok = false; }
  if (r.stats.shots < 5) { console.error('FAIL: too few shots, seed', seed); ok = false; }
}
// A 0-0 can happen in real soccer; what must hold is that goals happen
// across matches, the match always ends, and play keeps flowing.
if (totalGoals < 1) { console.error('FAIL: no goals at all across seeds'); ok = false; }
console.log(ok ? 'SIM OK: matches end, goals happen, passing and shooting flow' : 'SIM FAILED');
process.exit(ok ? 0 : 1);

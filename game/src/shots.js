// Monsoon Cup — shots: staged scenes for the entry's screenshots.
// One job: turn ?shot=cover|pass|goal into a fixed, readable match state.
// The game itself is unchanged; only positions, score and clock are set.

import { PITCH, PITCH_CY, DRIBBLE_OFFSET } from './config.js';
import { createMatch, resetPositions } from './world.js';

function place(state, team, idx, x, y) {
  const p = state.players.find((q) => q.team === team && q.idx === idx);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.sliding = 0;
  return p;
}

function setBall(state, x, y, vx, vy, owner) {
  const b = state.ball;
  b.vx = vx; b.vy = vy; b.vz = 0;
  b.owner = owner || null;
  for (const p of state.players) p.hasBall = false;
  if (owner) {
    owner.hasBall = true;
    // The ball sits at the carrier's feet, ahead of them — staged scenes
    // never run the physics step, so place it there explicitly.
    b.x = owner.x + Math.cos(owner.face) * DRIBBLE_OFFSET;
    b.y = owner.y + Math.sin(owner.face) * DRIBBLE_OFFSET;
  } else {
    b.x = x; b.y = y;
  }
  b.z = 0;
}

export function applyShotPreset(state, shot) {
  const cx = PITCH.x + PITCH.w / 2;
  if (shot === 'pass') {
    // A pass travelling between two Mariners, a Storm presser sliding in.
    state.phase = 'play';
    state.clock = 112;
    state.score = [1, 0];
    const passer = place(state, 0, 3, cx - 180, PITCH_CY + 40);
    const mate = place(state, 0, 4, cx + 190, PITCH_CY - 90);
    place(state, 0, 1, cx - 320, PITCH_CY - 130);
    place(state, 0, 2, cx - 260, PITCH_CY + 170);
    place(state, 0, 0, PITCH.x + 60, PITCH_CY);
    place(state, 1, 3, cx - 60, PITCH_CY + 10);
    place(state, 1, 4, cx + 330, PITCH_CY + 60);
    place(state, 1, 1, cx + 60, PITCH_CY - 160);
    place(state, 1, 2, cx + 120, PITCH_CY + 180);
    place(state, 1, 0, PITCH.x + PITCH.w - 60, PITCH_CY);
    const slider = state.players.find((q) => q.team === 1 && q.idx === 3);
    slider.sliding = 0.4;
    slider.vx = -300; slider.vy = 60;
    setBall(state, cx - 40, PITCH_CY - 20, 470, -160, null);
    state.crowdExcitement = 0.25;
    return;
  }
  if (shot === 'goal') {
    // Full time after a late winner: confetti, jumping crowd, final score.
    state.phase = 'fulltime';
    state.phaseT = 1.2;
    state.clock = 0;
    state.score = [2, 1];
    state.lastGoalTeam = 0;
    state.goals = [
      { team: 0, clock: 131, score: [1, 0] },
      { team: 1, clock: 88, score: [1, 1] },
      { team: 0, clock: 4, score: [2, 1] },
    ];
    resetPositions(state, 1);
    const scorer = place(state, 0, 4, cx + 260, PITCH_CY - 60);
    place(state, 0, 3, cx + 180, PITCH_CY + 90);
    place(state, 0, 1, cx - 120, PITCH_CY - 150);
    place(state, 1, 0, PITCH.x + PITCH.w - 60, PITCH_CY + 20);
    place(state, 1, 4, cx + 320, PITCH_CY + 140);
    setBall(state, PITCH.x + PITCH.w - 12, PITCH_CY - 18, 0, 0, null);
    scorer.face = Math.PI;
    state.crowdExcitement = 1;
    return;
  }
  // Default: 'cover' — a live mid-match moment, the full checklist in view.
  state.phase = 'play';
  state.clock = 107;
  state.score = [1, 0];
  const carrier = place(state, 0, 3, cx - 90, PITCH_CY + 30);
  place(state, 0, 4, cx + 210, PITCH_CY - 110);
  place(state, 0, 1, cx - 300, PITCH_CY - 140);
  place(state, 0, 2, cx - 240, PITCH_CY + 160);
  place(state, 0, 0, PITCH.x + 60, PITCH_CY);
  place(state, 1, 3, cx + 40, PITCH_CY + 60);
  place(state, 1, 4, cx + 300, PITCH_CY + 40);
  place(state, 1, 1, cx - 40, PITCH_CY - 150);
  place(state, 1, 2, cx + 90, PITCH_CY + 180);
  place(state, 1, 0, PITCH.x + PITCH.w - 60, PITCH_CY);
  carrier.face = 0.2;
  setBall(state, 0, 0, 0, 0, carrier);
  state.crowdExcitement = 0.2;
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot') || null;
}

export function freshStagedState(shot) {
  const state = createMatch(shot === 'goal' ? 7 : shot === 'pass' ? 5 : 3);
  applyShotPreset(state, shot);
  return state;
}

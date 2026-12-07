// Monsoon Cup — main: the game loop, wiring input, AI, audio and render.
// One job: run the match. The human drives one Mariner; the AI drives
// everyone else, and both teams play themselves when nobody touches a key.

import { CANVAS_W, CANVAS_H, PITCH, PITCH_CY } from './config.js';
import {
  createMatch, resetPositions, stepMatch, dist, goalLineX,
} from './world.js';
import { decideActions, pickControlled } from './ai.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawGame } from './render.js';
import { shotFromUrl, freshStagedState } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const audio = createAudio();
const input = createInput(canvas);
const shot = shotFromUrl();
const staged = shot !== null;

const state = staged ? freshStagedState(shot) : createMatch(11);
if (!staged) resetPositions(state, 0);
state.humanPlayer = state.players.find((p) => p.team === 0 && p.idx === 3);

let lastGoalCount = 0;
let lastPhase = state.phase;
let lastEventCount = 0;

function humanAction() {
  const raw = input.read();
  const human = state.humanPlayer;
  if (!human) return { move: null, sprint: false };
  const action = { move: raw.move, sprint: raw.sprint, slide: raw.slide };
  if (raw.shoot && human.hasBall) action.shoot = true;
  if (raw.pass && human.hasBall) {
    // Mouse click: pass toward the pointer's nearest mate; X key: best mate.
    let best = null, bestD = Infinity;
    for (const m of state.players) {
      if (m.team !== 0 || m === human) continue;
      const d = dist(m.x, m.y, raw.aim.x, raw.aim.y);
      if (d < bestD) { bestD = d; best = m; }
    }
    if (best) { action.pass = true; action.passTarget = best; }
  }
  if (raw.shoot && human.hasBall) audio.kick();
  if (action.pass) audio.pass();
  if (raw.slide) audio.tackle();
  return action;
}

function playEventSounds() {
  for (let i = lastEventCount; i < state.events.length; i++) {
    const e = state.events[i];
    if (e.type === 'goal') audio.crowdCheer();
    if (e.type === 'save') audio.bounce();
  }
  lastEventCount = state.events.length;
  if (state.phase === 'goal' && lastPhase !== 'goal') audio.whistle(false);
  if (state.phase === 'fulltime' && lastPhase !== 'fulltime') audio.whistle(true);
  lastPhase = state.phase;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = 1 / 60;
  if (!staged) {
    // Auto-switch the human's player to the Mariner nearest the ball.
    const pick = pickControlled(state);
    if (pick && pick !== state.humanPlayer) state.humanPlayer = pick;
    const actions = decideActions(state, state.humanPlayer);
    actions.set(state.humanPlayer, humanAction());
    const prevGoals = state.score[0] + state.score[1];
    stepMatch(state, actions, dt);
    if (state.score[0] + state.score[1] !== prevGoals) lastGoalCount++;
    playEventSounds();
  } else {
    // Staged screenshot scenes stay frozen; only the rain moves.
    state.rainT += dt;
  }
  drawGame(ctx, state);
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.code === 'KeyR' && state.phase === 'fulltime') {
    const fresh = createMatch(11);
    resetPositions(fresh, 0);
    Object.assign(state, fresh);
    state.humanPlayer = state.players.find((p) => p.team === 0 && p.idx === 3);
    lastGoalCount = 0; lastEventCount = 0; lastPhase = 'kickoff';
  }
  if (e.code === 'KeyM') audio.toggleMute();
});
window.addEventListener('mousedown', () => audio.unlock());

drawGame(ctx, state);
requestAnimationFrame(frame);

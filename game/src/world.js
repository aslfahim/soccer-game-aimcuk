// Monsoon Cup — world: match state and the physics step.
// Pure logic only: no canvas, no DOM, no audio. Node can import this file
// directly, which is how the headless match simulation play-tests the game.

import {
  PITCH, GOAL_MOUTH, GOAL_DEPTH, PITCH_CY, MATCH_SECONDS, GOAL_CELEBRATION_SECONDS,
  PLAYER_ACCEL, PLAYER_MAX_SPEED, PLAYER_IDLE_DECEL, PLAYER_TURN_RATE,
  SPRINT_MULTIPLIER, SLIDE_SPEED, SLIDE_COOLDOWN, SLIDE_STAMINA_COST,
  TACKLE_RADIUS, CONTROL_RADIUS, BALL_RADIUS, BALL_FRICTION,
  BALL_MAX_SPEED, PASS_SPEED, SHOT_SPEED, SHOT_LIFT, DRIBBLE_OFFSET,
  STAMINA_MAX, STAMINA_SPRINT_DRAIN, STAMINA_RAIN_MULTIPLIER,
  STAMINA_REGEN_IDLE, STAMINA_REGEN_MOVE, STAMINA_TIRED_BELOW,
  STAMINA_TIRED_SPEED, TEAMS, FORMATION, PLAYER_NUMBERS,
} from './config.js';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function goalLineX(teamId) {
  // The goal a team attacks: team 0 attacks right, team 1 attacks left.
  return teamId === 0 ? PITCH.x + PITCH.w : PITCH.x;
}
export function ownGoalLineX(teamId) {
  return teamId === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

export function makePlayer(teamId, idx) {
  const f = FORMATION[idx];
  const baseX = teamId === 0
    ? PITCH.x + f.x * PITCH.w
    : PITCH.x + PITCH.w - f.x * PITCH.w;
  return {
    team: teamId, idx, role: f.role, number: PLAYER_NUMBERS[idx],
    x: baseX, y: PITCH.y + f.y * PITCH.h,
    vx: 0, vy: 0, face: teamId === 0 ? 0 : Math.PI,
    stamina: STAMINA_MAX, sliding: 0, slideCooldown: 0, passCooldown: 0,
    tackleCooldown: 0, hasBall: false, homeX: baseX,
    homeY: PITCH.y + f.y * PITCH.h,
  };
}

export function createMatch(seed = 1) {
  const players = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) players.push(makePlayer(t, i));
  return {
    seed, rngState: seed >>> 0 || 1,
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: [0, 0],
    goals: [],
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    players,
    controlled: 3, // index into the home team's players (the midfielder)
    rainT: 0,
    crowdExcitement: 0,
    lastGoalTeam: null,
    stats: { passes: 0, shots: 0, tackles: 0, saves: 0 },
    events: [],
  };
}

export function rand(state) {
  // Small deterministic PRNG so staged scenes and sims reproduce.
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

export function resetPositions(state, kickoffTeam) {
  for (const p of state.players) {
    const f = FORMATION[p.idx];
    p.x = p.team === 0 ? PITCH.x + f.x * PITCH.w : PITCH.x + PITCH.w - f.x * PITCH.w;
    p.y = PITCH.y + f.y * PITCH.h;
    p.vx = 0; p.vy = 0; p.sliding = 0; p.hasBall = false;
    p.face = p.team === 0 ? 0 : Math.PI;
  }
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = PITCH_CY;
  state.ball.z = 0; state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  state.ball.owner = null;
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (kicker) { state.ball.owner = kicker; kicker.hasBall = true; }
  state.controlled = 3;
}

export function playerSpeedFactor(p) {
  return p.stamina < STAMINA_TIRED_BELOW ? STAMINA_TIRED_SPEED : 1;
}

export function kickBall(state, player, tx, ty, speed, lift) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.vz = lift || 0;
  state.ball.owner = null;
  player.hasBall = false;
  state.ball.lastTouch = player.team;
}

export function passTo(state, passer, mate) {
  const lead = 26;
  const mx = mate.x + mate.vx * 0.06 + lead * Math.sign(mate.x - passer.x || 1) * 0;
  kickBall(state, passer, mate.x, mate.y, PASS_SPEED, 0);
  passer.passCooldown = 2.0; // no ping-pong: a passer must move before passing again
  state.stats.passes++;
  state.events.push({ type: 'pass', team: passer.team, t: state.clock });
}

export function shootAtGoal(state, shooter) {
  const gx = goalLineX(shooter.team);
  const spread = (rand(state) - 0.5) * 70;
  kickBall(state, shooter, gx, PITCH_CY + spread, SHOT_SPEED, SHOT_LIFT);
  state.stats.shots++;
  state.events.push({ type: 'shot', team: shooter.team, t: state.clock });
}

export function startSlideTackle(state, player) {
  if (player.slideCooldown > 0 || player.stamina < SLIDE_STAMINA_COST) return false;
  player.sliding = 0.55;
  player.slideCooldown = SLIDE_COOLDOWN;
  player.stamina -= SLIDE_STAMINA_COST;
  const sp = Math.hypot(player.vx, player.vy);
  const dir = sp > 20 ? Math.atan2(player.vy, player.vx) : player.face;
  player.vx = Math.cos(dir) * SLIDE_SPEED;
  player.vy = Math.sin(dir) * SLIDE_SPEED;
  return true;
}

// ---------------------------------------------------------------- step ----

function stepPlayer(state, p, action, dt) {
  p.slideCooldown = Math.max(0, p.slideCooldown - dt);
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  p.passCooldown = Math.max(0, p.passCooldown - dt);
  const tired = playerSpeedFactor(p);
  const sprinting = action.sprint && p.stamina > 1 && p.sliding <= 0;
  const maxSpeed = PLAYER_MAX_SPEED * (sprinting ? SPRINT_MULTIPLIER : 1) * tired
    * (p.hasBall ? 0.95 : 1); // dribbling on wet grass is slower than running free
  // Keepers plant their feet: they turn and stop far quicker than outfielders,
  // or a single wrong step would leave the goal open on a slippery pitch.
  const turnRate = p.role === 'GK' ? 9.5 : PLAYER_TURN_RATE;
  const idleDecel = p.role === 'GK' ? 420 : PLAYER_IDLE_DECEL;

  if (p.sliding > 0) {
    p.sliding -= dt; // a slide keeps gliding on the wet turf
  } else if (action.move) {
    const want = Math.atan2(action.move.y, action.move.x);
    let diff = want - p.face;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = clamp(diff, -turnRate * dt, turnRate * dt);
    p.face += turn; // slow turns on a slippery pitch
    const mag = Math.min(1, Math.hypot(action.move.x, action.move.y));
    p.vx += Math.cos(p.face) * PLAYER_ACCEL * mag * dt;
    p.vy += Math.sin(p.face) * PLAYER_ACCEL * mag * dt;
  } else {
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 0) {
      const dec = Math.min(sp, idleDecel * dt);
      p.vx -= (p.vx / sp) * dec;
      p.vy -= (p.vy / sp) * dec;
    }
  }

  const sp = Math.hypot(p.vx, p.vy);
  if (sp > maxSpeed && p.sliding <= 0) { p.vx *= maxSpeed / sp; p.vy *= maxSpeed / sp; }
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Keep players inside the pitch (goalkeepers may step into the goal mouth).
  p.x = clamp(p.x, PITCH.x - 8, PITCH.x + PITCH.w + 8);
  p.y = clamp(p.y, PITCH.y + 12, PITCH.y + PITCH.h - 12);

  // Stamina: sprinting in the rain drains fast, resting restores slowly.
  if (sprinting) p.stamina -= STAMINA_SPRINT_DRAIN * STAMINA_RAIN_MULTIPLIER * dt;
  else if (action.move) p.stamina += STAMINA_REGEN_MOVE * dt;
  else p.stamina += STAMINA_REGEN_IDLE * dt;
  p.stamina = clamp(p.stamina, 0, STAMINA_MAX);
}

function stepBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + Math.cos(o.face) * DRIBBLE_OFFSET;
    b.y = o.y + Math.sin(o.face) * DRIBBLE_OFFSET;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz * dt;
    b.vz -= 520 * dt; // gravity on a rising shot
    if (b.z < 0) { b.z = 0; b.vz = 0; }
  }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 0) {
    const dec = Math.min(sp, BALL_FRICTION * dt);
    b.vx -= (b.vx / sp) * dec;
    b.vy -= (b.vy / sp) * dec;
  }
  if (sp > BALL_MAX_SPEED) { b.vx *= BALL_MAX_SPEED / sp; b.vy *= BALL_MAX_SPEED / sp; }
}

function resolvePossession(state) {
  const b = state.ball;
  if (b.owner) return;
  if (b.z > 26) return; // a rising ball cannot be controlled yet
  let best = null, bestD = CONTROL_RADIUS;
  for (const p of state.players) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    // A sliding tackler wins a loose ball outright; a standing player traps it.
    b.owner = best; best.hasBall = true; b.vx = 0; b.vy = 0;
    state.events.push({ type: 'trap', team: best.team, t: state.clock });
  }
}

function resolveTackles(state) {
  const b = state.ball;
  if (!b.owner) return;
  const carrier = b.owner;
  for (const p of state.players) {
    if (p.team === carrier.team || p.tackleCooldown > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const reach = p.sliding > 0 ? TACKLE_RADIUS : 14;
    if (d < reach) {
      p.tackleCooldown = 1.4; // a mistimed tackle leaves the presser beaten
      state.stats.tackles++;
      carrier.hasBall = false;
      b.owner = null;
      const dir = Math.atan2(b.y - p.y, b.x - p.x) + (rand(state) - 0.5) * 1.2;
      const power = p.sliding > 0 ? 320 : 150;
      b.vx = Math.cos(dir) * power;
      b.vy = Math.sin(dir) * power;
      state.events.push({ type: 'tackle', team: p.team, t: state.clock });
      return;
    }
  }
}

function goalkeeperSave(state, gk) {
  // A keeper who gets a hand to a fast shot parries it wide.
  const b = state.ball;
  if (b.owner || b.z > 40) return;
  if (Math.hypot(b.vx, b.vy) < 250) return;
  const line = ownGoalLineX(gk.team);
  // Only a ball actually flying at this goal can be saved; a parried ball
  // flying away must not trigger a second save.
  const towardGoal = gk.team === 0 ? b.vx < 0 : b.vx > 0;
  if (!towardGoal) return;
  if (Math.abs(b.x - line) < 70 && Math.abs(b.y - gk.y) < 48) {
    b.vy = (rand(state) - 0.5) * 560 + (b.y > PITCH_CY ? 280 : -280);
    b.vx = -b.vx * 0.5;
    state.stats.saves++;
    state.events.push({ type: 'save', team: gk.team, t: state.clock });
  }
}

function checkGoals(state) {
  const b = state.ball;
  if (b.owner) return false;
  const inMouth = Math.abs(b.y - PITCH_CY) < GOAL_MOUTH / 2;
  if (!inMouth) return false;
  if (b.x > PITCH.x + PITCH.w + GOAL_DEPTH - 6) { awardGoal(state, 0); return true; }
  if (b.x < PITCH.x - GOAL_DEPTH + 6) { awardGoal(state, 1); return true; }
  return false;
}

function awardGoal(state, team) {
  state.score[team]++;
  state.lastGoalTeam = team;
  state.goals.push({ team, clock: state.clock, score: [...state.score] });
  state.phase = 'goal';
  state.phaseT = 0;
  state.crowdExcitement = 1;
  state.ball.owner = null;
  state.events.push({ type: 'goal', team, t: state.clock });
}

function bounceWalls(state) {
  const b = state.ball;
  if (b.owner) return;
  const inMouth = Math.abs(b.y - PITCH_CY) < GOAL_MOUTH / 2;
  if (b.y < PITCH.y + BALL_RADIUS) { b.y = PITCH.y + BALL_RADIUS; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y > PITCH.y + PITCH.h - BALL_RADIUS) { b.y = PITCH.y + PITCH.h - BALL_RADIUS; b.vy = -Math.abs(b.vy) * 0.55; }
  if (inMouth) return; // the goal mouth is open: the ball may cross the line
  if (b.x < PITCH.x + BALL_RADIUS) { b.x = PITCH.x + BALL_RADIUS; b.vx = Math.abs(b.vx) * 0.55; }
  if (b.x > PITCH.x + PITCH.w - BALL_RADIUS) { b.x = PITCH.x + PITCH.w - BALL_RADIUS; b.vx = -Math.abs(b.vx) * 0.55; }
}

// The clock runs through celebrations and kick-offs alike, so a match
// always ends at full time no matter how many goals go in.
function tickClock(state, dt) {
  if (state.phase === 'fulltime') return;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    state.phaseT = 0;
    state.events.push({ type: 'fulltime', team: -1, t: 0 });
  }
}

// actions: Map from player object -> { move, sprint, pass, shoot, slide, target }
export function stepMatch(state, actions, dt) {
  state.rainT += dt;
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.25);

  if (state.phase === 'kickoff') {
    state.phaseT += dt;
    tickClock(state, dt);
    if (state.phase === 'fulltime') return;
    if (state.phaseT > 0.9) { state.phase = 'play'; state.phaseT = 0; }
    return;
  }
  if (state.phase === 'goal') {
    state.phaseT += dt;
    tickClock(state, dt);
    if (state.phase === 'fulltime') return;
    stepBall(state, dt);
    bounceWalls(state);
    if (state.phaseT > GOAL_CELEBRATION_SECONDS) {
      resetPositions(state, state.lastGoalTeam === 0 ? 1 : 0);
      state.phase = 'kickoff'; state.phaseT = 0;
    }
    return;
  }
  if (state.phase === 'fulltime') return;

  tickClock(state, dt);
  if (state.phase === 'fulltime') return;

  // Two phases so no player gains from acting later in the same frame:
  // everyone moves first, then all shots and passes resolve together.
  for (const p of state.players) {
    const a = actions.get(p) || {};
    if (a.slide) startSlideTackle(state, p);
    stepPlayer(state, p, a, dt);
  }
  for (const p of state.players) {
    const a = actions.get(p) || {};
    if (a.shoot && p.hasBall) shootAtGoal(state, p);
    else if (a.pass && p.hasBall && a.passTarget && p.passCooldown <= 0) passTo(state, p, a.passTarget);
  }
  resolveTackles(state);
  stepBall(state, dt);
  bounceWalls(state);
  resolvePossession(state);
  for (const p of state.players) if (p.role === 'GK') goalkeeperSave(state, p);
  checkGoals(state);
}

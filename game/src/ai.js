// Monsoon Cup — ai: pressing, support runs, passing and shooting decisions.
// One job: given the match state, decide what every non-human player does.
// The human controls one home midfielder; everyone else thinks here.

import {
  PITCH, PITCH_CY, GOAL_MOUTH, FORMATION, PLAYER_MAX_SPEED,
} from './config.js';
import { clamp, dist, goalLineX, ownGoalLineX, rand } from './world.js';

function moveToward(p, tx, ty, sprint = false) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { move: null, sprint: false };
  return { move: { x: dx / d, y: dy / d }, sprint };
}

function nearestMate(state, p) {
  let best = null, bestD = Infinity;
  for (const m of state.players) {
    if (m.team !== p.team || m === p) continue;
    const d = dist(p.x, p.y, m.x, m.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  return best;
}

function laneBlocked(state, from, to) {
  // A foe standing on the passing lane will intercept the ball: don't
  // play the pass into their feet, pick another mate or dribble instead.
  for (const f of state.players) {
    if (f.team === from.team) continue;
    const dx = to.x - from.x, dy = to.y - from.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((f.x - from.x) * dx + (f.y - from.y) * dy) / len2;
    t = clamp(t, 0, 1);
    const px = from.x + dx * t, py = from.y + dy * t;
    if (dist(f.x, f.y, px, py) < 45) return true;
  }
  return false;
}

function bestPassTarget(state, carrier) {
  // Prefer a mate upfield with a clear lane and space around them.
  let best = null, bestScore = -Infinity;
  for (const m of state.players) {
    if (m.team !== carrier.team || m === carrier) continue;
    const forward = (m.x - carrier.x) * TEAMS_DIR(carrier.team);
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40 || d > 520) continue;
    if (laneBlocked(state, carrier, m)) continue;
    let nearestFoe = Infinity;
    for (const f of state.players) {
      if (f.team === carrier.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(m.x, m.y, f.x, f.y));
    }
    const score = forward * 0.6 + nearestFoe * 1.4 - d * 0.25;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function TEAMS_DIR(team) { return team === 0 ? 1 : -1; }

function decideCarrier(state, p) {
  const gx = goalLineX(p.team);
  const goalDist = dist(p.x, p.y, gx, PITCH_CY);

  // Shoot only when close and central; from distance, build the move.
  if (goalDist < 280 && Math.abs(p.y - PITCH_CY) < 180) {
    return { move: { x: TEAMS_DIR(p.team), y: 0 }, sprint: false, shoot: true };
  }
  // A defender breathing down your neck: lay it off to a mate.
  let nearestFoe = Infinity;
  for (const f of state.players) {
    if (f.team === p.team) continue;
    nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, f.x, f.y));
  }
  const mate = bestPassTarget(state, p);
  if (nearestFoe < 120 && mate) {
    return { move: null, sprint: false, pass: true, passTarget: mate };
  }
  // Far from goal with a mate open upfield: play the long ball, the monsoon way.
  if (goalDist > 400 && mate && p.passCooldown <= 0) {
    const forward = (mate.x - p.x) * TEAMS_DIR(p.team);
    if (forward > 200) return { move: null, sprint: false, pass: true, passTarget: mate };
  }
  // Dribble upfield, bending away from the nearest presser and drifting
  // toward the goal mouth — never straight into the corner flag.
  const aimY = PITCH_CY + (p.y - PITCH_CY) * 0.35;
  let ax = gx - p.x, ay = aimY - p.y;
  for (const f of state.players) {
    if (f.team === p.team) continue;
    const d = dist(p.x, p.y, f.x, f.y);
    if (d < 120 && d > 0.001) { // d === 0 would divide by zero and poison the state
      ax += (p.x - f.x) / d * 0.7;
      ay += (p.y - f.y) / d * 0.7;
    }
  }
  const d = Math.hypot(ax, ay) || 1;
  return { move: { x: ax / d, y: ay / d }, sprint: goalDist > 380 && p.stamina > 35 };
}

function decideSupport(state, p) {
  // Hold a shifted formation spot: pushed up when we have the ball, deep
  // and goal-side when we don't, so the shape breathes with the game.
  const f = FORMATION[p.idx];
  const ballX = state.ball.x;
  const shift = (ballX - (PITCH.x + PITCH.w / 2)) / PITCH.w * 190;
  const weHaveIt = state.ball.owner && state.ball.owner.team === p.team;
  const dir = TEAMS_DIR(p.team);
  let tx = p.homeX + shift * 0.55 + (weHaveIt ? dir * 70 : -dir * 40);
  let ty = p.homeY + (ballX - p.homeX) * 0;
  // Spread vertically away from the ball carrier so a pass has somewhere to go.
  const carrier = state.ball.owner;
  if (carrier && carrier.team === p.team && carrier !== p) {
    ty = p.homeY + (p.homeY < PITCH_CY ? -34 : 34);
  }
  tx = clamp(tx, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  ty = clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  return moveToward(p, tx, ty);
}

function decidePress(state, p) {
  const b = state.ball;
  const myDist = dist(p.x, p.y, b.x, b.y);
  let pressers = 0;
  for (const q of state.players) {
    if (q.team !== p.team || q.role === 'GK') continue;
    if (dist(q.x, q.y, b.x, b.y) < myDist) pressers++;
  }
  if (pressers < 1) {
    // One presser chases the ball's next spot, not where it is: cut the lane on wet grass.
    const tx = b.x + b.vx * 0.22;
    const ty = b.y + b.vy * 0.22;
    const a = moveToward(p, tx, ty, p.stamina > 30);
    // Slide in when close, fast and the ball is there to be won.
    if (myDist < 45 && Math.hypot(b.vx, b.vy) < 260 && p.slideCooldown <= 0) {
      a.slide = true;
    }
    return a;
  }
  // Everyone else falls goal-side, between the ball and our own goal.
  const line = ownGoalLineX(p.team);
  const tx = clamp((p.x + line) / 2, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  const ty = clamp(PITCH_CY + (p.homeY - PITCH_CY) * 0.7, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  return moveToward(p, tx, ty);
}

function decideGoalkeeper(state, p) {
  const b = state.ball;
  const line = ownGoalLineX(p.team);
  const dir = p.team === 0 ? 1 : -1;
  const gx = line + dir * 26;
  const gy = clamp(b.y, PITCH_CY - GOAL_MOUTH / 2 + 12, PITCH_CY + GOAL_MOUTH / 2 - 12);
  // Step out to smother a loose ball rolling into the box.
  if (!b.owner && dist(b.x, b.y, gx, gy) < 130 && Math.abs(b.x - line) < 150) {
    return moveToward(p, b.x, b.y, true);
  }
  if (b.owner && b.owner.team === p.team) {
    // Our keeper has it: clear it long upfield.
    const mate = state.players.find((m) => m.team === p.team && m.role === 'FW');
    return { move: null, sprint: false, pass: true, passTarget: mate };
  }
  // A fast ball flying at our goal: rush to where it will cross the line.
  if (!b.owner && Math.hypot(b.vx, b.vy) > 240) {
    const towardUs = (b.vx > 0) === (p.team === 1);
    if (towardUs) {
      const t = (line - b.x) / (b.vx || 1);
      if (t > 0 && t < 1.2) {
        const iy = clamp(b.y + b.vy * t, PITCH_CY - GOAL_MOUTH / 2, PITCH_CY + GOAL_MOUTH / 2);
        return moveToward(p, gx, iy, true);
      }
    }
  }
  return moveToward(p, gx, gy);
}

export function decideActions(state, humanPlayer) {
  const actions = new Map();
  for (const p of state.players) {
    if (p === humanPlayer) continue; // the human drives this one
    if (p.role === 'GK') { actions.set(p, decideGoalkeeper(state, p)); continue; }
    const b = state.ball;
    if (b.owner === p) { actions.set(p, decideCarrier(state, p)); continue; }
    if (b.owner && b.owner.team === p.team) { actions.set(p, decideSupport(state, p)); continue; }
    actions.set(p, decidePress(state, p));
  }
  return actions;
}

// The human's controlled player auto-switches to the home outfielder
// nearest the ball whenever the ball changes hands.
export function pickControlled(state) {
  const b = state.ball;
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

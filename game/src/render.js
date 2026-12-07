// Monsoon Cup — render: everything the eye sees, drawn on one canvas.
// One job: pitch, puddles, goals, crowd, players, ball, rain and the
// scoreboard. The match logic lives in world.js and never draws.

import {
  CANVAS_W, CANVAS_H, PITCH, GOAL_MOUTH, GOAL_DEPTH, PITCH_CY,
  TEAMS, RAIN_DROPS, RAIN_WIND, MATCH_SECONDS,
} from './config.js';
import { clamp } from './world.js';

const STRIPES = ['#2e7d46', '#2a7040'];
const LINE = 'rgba(255,255,255,0.85)';
const BALL_R = 7;

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function drawPitch(ctx, state) {
  // Wet grass: alternating mow stripes, darkened by the rain.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  // Puddles: still ellipses that mirror the floodlights.
  const puddles = [
    [0.18, 0.30, 90, 16], [0.42, 0.66, 120, 20], [0.63, 0.24, 80, 14],
    [0.80, 0.62, 110, 18], [0.55, 0.44, 70, 12], [0.30, 0.78, 95, 15],
  ];
  for (const [fx, fy, rx, ry] of puddles) {
    const px = PITCH.x + fx * PITCH.w, py = PITCH.y + fy * PITCH.h;
    ctx.fillStyle = 'rgba(180,210,235,0.20)';
    ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(px - rx * 0.25, py - ry * 0.35, rx * 0.4, ry * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Markings: boundary, halfway line, centre circle and spot, boxes, arcs.
  ctx.strokeStyle = LINE; ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y); ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, PITCH_CY, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, PITCH_CY, 4, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CY - 132, 150, 264);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH_CY - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH_CY, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x0 + dir * 108, PITCH_CY, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    const y0 = PITCH_CY - GOAL_MOUTH / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x0, y0, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4;
    ctx.strokeRect(x0, y0, GOAL_DEPTH, GOAL_MOUTH);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(x0 + (i * GOAL_DEPTH) / 5, y0); ctx.lineTo(x0 + (i * GOAL_DEPTH) / 5, y0 + GOAL_MOUTH); ctx.stroke();
    }
    for (let j = 1; j < 8; j++) {
      ctx.beginPath(); ctx.moveTo(x0, y0 + (j * GOAL_MOUTH) / 8); ctx.lineTo(x0 + GOAL_DEPTH, y0 + (j * GOAL_MOUTH) / 8); ctx.stroke();
    }
  }
}

function drawCrowd(ctx, state) {
  // Two stands of supporters along the touchlines, swaying in the rain.
  const colors = ['#f87171', '#fbbf24', '#60a5fa', '#a78bfa', '#34d399', '#f472b6', '#e5e7eb'];
  const jump = state.crowdExcitement;
  const t = state.rainT;
  for (const strip of [0, 1]) {
    const baseY = strip === 0 ? 34 : CANVAS_H - 34;
    for (let i = 0; i < 92; i++) {
      const x = 30 + i * 13.4;
      const wob = Math.sin(t * 2.2 + i * 1.7) * 2;
      const hop = jump > 0 ? Math.abs(Math.sin(t * 9 + i * 0.9)) * 14 * jump : 0;
      ctx.fillStyle = colors[(i * 5 + strip * 2) % colors.length];
      ctx.beginPath();
      ctx.arc(x + wob, baseY - hop, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // A few umbrellas in the rain.
      if (i % 9 === 0) {
        ctx.fillStyle = colors[(i * 3 + strip + 2) % colors.length];
        ctx.beginPath();
        ctx.arc(x + wob, baseY - 9 - hop, 9, Math.PI, 0);
        ctx.fill();
      }
    }
  }
  // Corner flags and the "MONSOON CUP" boards behind the goals.
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(40, PITCH_CY);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('MONSOON CUP', 0, -6);
  ctx.restore();
  ctx.save();
  ctx.translate(CANVAS_W - 40, PITCH_CY);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('MONSOON CUP', 0, -6);
  ctx.restore();
}

function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Shadow on the wet grass (players slide, so shadows stretch a little).
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 12, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // Sliding players lean low and kick up spray.
    const squash = p.sliding > 0 ? 0.62 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, squash);
    ctx.fillStyle = team.kit;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = team.trim;
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), 0, 0.5);
    ctx.restore();
    if (p.sliding > 0) {
      ctx.fillStyle = 'rgba(200,220,240,0.5)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(p.x - p.vx * 0.03 * i + (i - 2) * 3, p.y + 10 - i, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The human's player wears a bright ring and a stamina bar.
    if (state.humanPlayer === p) {
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.stroke();
      const w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, p.y - 30, w, 5);
      ctx.fillStyle = p.stamina < 22 ? '#ef4444' : '#4ade80';
      ctx.fillRect(p.x - w / 2 + 1, p.y - 29, (w - 2) * (p.stamina / 100), 3);
    }
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail: the ball reads at speed on a rainy night.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05 - b.z);
  ctx.lineTo(b.x, b.y - b.z);
  ctx.stroke();
  // Shadow stays on the grass while the ball rises.
  const scale = 1 + b.z / 300;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, 8 * scale, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z, BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(b.x - 2, b.y - b.z - 2, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 3, b.y - b.z + 2, 1.8, 0, Math.PI * 2); ctx.fill();
}

function drawRain(ctx, state) {
  // Diagonal streaks, blown left by the monsoon wind, with ground splashes.
  ctx.strokeStyle = 'rgba(190,215,245,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < RAIN_DROPS; i++) {
    const seed = i * 137.5;
    const x = ((seed * 1.7 + state.rainT * RAIN_WIND) % (CANVAS_W + 120) + CANVAS_W + 120) % (CANVAS_W + 120) - 60;
    const y = ((seed * 2.3 + state.rainT * 620) % (CANVAS_H + 40) + CANVAS_H + 40) % (CANVAS_H + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 22);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,215,245,0.35)';
  for (let i = 0; i < 24; i++) {
    const seed = i * 271.3;
    const x = (seed * 3.1 + state.rainT * 40) % CANVAS_W;
    const y = PITCH.y + ((seed * 1.9) % PITCH.h);
    const ph = (state.rainT * 3 + i) % 1;
    ctx.beginPath(); ctx.ellipse(x, y, 3 + ph * 9, 1.5 + ph * 3, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawScoreboard(ctx, state) {
  const w = 560, h = 52, x = (CANVAS_W - w) / 2, y = 8;
  ctx.fillStyle = 'rgba(8,20,28,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MARINERS', x + 105, y + h / 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('STORM', x + w - 105, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(state.score[0] + '  -  ' + state.score[1], x + w / 2, y + h / 2 - 1);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(formatClock(state.clock), x + w / 2, y + h - 12);
  // Rain gauge: the storm's mood, and the match label, below the board.
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MONSOON CUP  ·  5v5  ·  RAIN', 14, 82);
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · SPACE shoot · X pass · C slide · SHIFT sprint', CANVAS_W - 14, 82);
}

function drawBanners(ctx, state) {
  if (state.phase === 'goal') {
    const team = TEAMS[state.lastGoalTeam];
    ctx.save();
    ctx.globalAlpha = clamp(1 - Math.max(0, state.phaseT - 2.4), 0, 1);
    ctx.fillStyle = 'rgba(8,20,28,0.72)';
    ctx.fillRect(0, PITCH_CY - 66, CANVAS_W, 132);
    ctx.fillStyle = team.kit;
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', CANVAS_W / 2, PITCH_CY - 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(team.full + '  ' + state.score[0] + ' - ' + state.score[1], CANVAS_W / 2, PITCH_CY + 36);
    ctx.restore();
    drawConfetti(ctx, state);
  } else if (state.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(8,20,28,0.82)';
    ctx.fillRect(0, PITCH_CY - 92, CANVAS_W, 184);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', CANVAS_W / 2, PITCH_CY - 44);
    const [a, b] = state.score;
    const result = a > b ? 'MARINERS WIN THE MONSOON CUP'
      : b > a ? 'STORM WIN THE MONSOON CUP' : 'A RAIN-SOAKED DRAW';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('MARINERS ' + a + ' - ' + b + ' STORM', CANVAS_W / 2, PITCH_CY + 8);
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(result, CANVAS_W / 2, PITCH_CY + 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px sans-serif';
    ctx.fillText('Press R to play again', CANVAS_W / 2, PITCH_CY + 74);
    drawConfetti(ctx, state);
  } else if (state.phase === 'kickoff') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.goals.length === 0 ? 'KICK OFF — THE RAIN IS FALLING' : 'KICK OFF', CANVAS_W / 2, PITCH.y + PITCH.h / 2 - 120);
  }
}

function drawConfetti(ctx, state) {
  const colors = ['#facc15', '#5eead4', '#f472b6', '#f8fafc', '#f59e0b'];
  for (let i = 0; i < 90; i++) {
    const seed = i * 97.3;
    const x = (seed * 1.3 + state.rainT * 30) % CANVAS_W;
    const y = ((seed * 0.7 + state.rainT * 160 + state.phaseT * 120) % (CANVAS_H + 40)) - 20;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, y, 6, 4);
  }
}

export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#0b1c26';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPitch(ctx, state);
  drawGoals(ctx);
  drawCrowd(ctx, state);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawRain(ctx, state);
  drawScoreboard(ctx, state);
  drawBanners(ctx, state);
}

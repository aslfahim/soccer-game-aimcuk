// Monsoon Cup — Rain Soccer: tuning constants and team data.
// One job: every number the rest of the game reads. No DOM, no canvas here.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits between two crowd strips; goals sit on the short edges.
export const PITCH = { x: 70, y: 104, w: 1140, h: 512 };
export const GOAL_MOUTH = 150; // goal height in px, centred on mid-height
export const GOAL_DEPTH = 30;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

export const MATCH_SECONDS = 180; // 3:00 on the clock
export const GOAL_CELEBRATION_SECONDS = 3.2;

// Slippery-pitch physics: low grip, long slides, slow turns.
export const PLAYER_ACCEL = 760; // px/s^2, deliberately modest on wet grass
export const PLAYER_MAX_SPEED = 252;
export const PLAYER_IDLE_DECEL = 130; // wet grass barely slows a sliding player
export const PLAYER_TURN_RATE = 5.2; // rad/s cap on turning while running
export const SPRINT_MULTIPLIER = 1.32;
export const SLIDE_SPEED = 430;
export const SLIDE_COOLDOWN = 1.6;
export const SLIDE_STAMINA_COST = 22;
export const TACKLE_RADIUS = 30;
export const CONTROL_RADIUS = 21; // how close a player must be to own the ball

export const BALL_RADIUS = 7;
export const BALL_FRICTION = 58; // wet pitch: the ball rolls and rolls
export const BALL_MAX_SPEED = 980;
export const PASS_SPEED = 470;
export const SHOT_SPEED = 740;
export const SHOT_LIFT = 190; // shots rise off the wet turf
export const DRIBBLE_OFFSET = 21; // far enough that the ball reads beside its carrier

// Stamina drains faster in the rain; tired legs are slower legs.
export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 15;
export const STAMINA_RAIN_MULTIPLIER = 1.4;
export const STAMINA_REGEN_IDLE = 7;
export const STAMINA_REGEN_MOVE = 3.5;
export const STAMINA_TIRED_BELOW = 22;
export const STAMINA_TIRED_SPEED = 0.74;

export const RAIN_DROPS = 150;
export const RAIN_WIND = -140; // the monsoon blows left across the pitch

export const TEAMS = [
  {
    id: 0,
    name: 'Mariners',
    short: 'MAR',
    full: 'MONSOON MARINERS',
    kit: '#0fb5a6',
    trim: '#e8fffb',
    socks: '#0b7c74',
    attackDir: 1, // attacks the right-hand goal
    home: true,
  },
  {
    id: 1,
    name: 'Storm',
    short: 'STO',
    full: 'STORMBREAKERS',
    kit: '#f59e0b',
    trim: '#1f2937',
    socks: '#92400e',
    attackDir: -1, // attacks the left-hand goal
    home: false,
  },
];

// 5v5: goalkeeper + 2 defenders + 1 midfielder + 1 forward, per side.
export const FORMATION = [
  { role: 'GK', x: 0.055, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.26 },
  { role: 'DF', x: 0.26, y: 0.74 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.64, y: 0.5 },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];

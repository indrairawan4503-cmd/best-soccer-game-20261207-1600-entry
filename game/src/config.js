// config.js — every fixed number and name for Sunday League Tactics.
// One job: constants. Nothing here changes at runtime.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Pitch rectangle (crowd stands sit above and below it, scoreboard above that).
export const PITCH = { x: 60, y: 108, w: 1160, h: 504 };
export const GOAL_HALF = 62; // half-height of the goal mouth, in px
export const GOAL_DEPTH = 18;

export const HALF_SECONDS = 120; // 2 minutes a half, 2 x 2-minute match
export const TEAM_SIZE = 7;

export const TEAMS = [
  {
    id: 0,
    name: 'Northbank Rovers',
    short: 'ROVERS',
    kit: '#1d3f9e', // navy
    trim: '#ffffff',
    shorts: '#16294f',
    attacksRight: true,
  },
  {
    id: 1,
    name: 'Redcliffe Athletic',
    short: 'REDCLIFFE',
    kit: '#f2f2f2', // white
    trim: '#c8102e', // red trim
    shorts: '#c8102e',
    attacksRight: false,
  },
];

// 7v7 formation, 1-2-2-2: positions as fractions of the pitch (0..1 along
// the attacking direction, 0..1 across). Each role gets a home spot.
export const FORMATION = [
  { role: 'GK',  x: 0.04, y: 0.50 },
  { role: 'DEF', x: 0.22, y: 0.28 },
  { role: 'DEF', x: 0.22, y: 0.72 },
  { role: 'MID', x: 0.45, y: 0.25 },
  { role: 'MID', x: 0.45, y: 0.75 },
  { role: 'FWD', x: 0.68, y: 0.35 },
  { role: 'FWD', x: 0.68, y: 0.65 },
];

// Player numbers per team, in formation order.
export const NUMBERS = [1, 2, 3, 4, 5, 9, 10];

// Movement / physics tuning.
export const PLAYER_RADIUS = 12;
export const BALL_RADIUS = 6;
export const WALK_SPEED = 175; // px per second
export const SPRINT_SPEED = 258;
export const TIRED_SPEED_FACTOR = 0.72; // below 25 stamina
export const BALL_FRICTION = 1.15; // per-second damping while rolling
export const BALL_STOP = 12; // px/s below which the ball stops
export const SHOT_POWER = 640;
export const PASS_POWER = 460;
export const GRAVITY = 1500; // px/s^2 on the ball's height (shots rise)

// Stamina tuning (stamina.js owns the numbers' meaning).
export const SPRINT_DRAIN = 20; // per second while sprinting
export const RECOVER_RATE = 9; // per second while not sprinting
export const JOG_DRAIN = 2.5; // per second while moving at walk speed
export const HALFTIME_RECOVERY = 25;

// AI tuning.
export const PRESS_RADIUS = 260; // opponents start pressing inside this
export const SHOOT_RANGE = 330; // AI shoots inside this distance to goal
export const TACKLE_RANGE = 26;
export const TACKLE_COOLDOWN = 0.9; // seconds
export const FOUL_CHANCE = 0.3; // mistimed tackle becomes a free kick

// Crowd tuning.
export const CROWD_ROWS_TOP = 2;
export const CROWD_ROWS_BOTTOM = 2;
export const CROWD_COLS = 96;

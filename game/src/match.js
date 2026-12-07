// match.js — the match itself: clock, halves, goals, set pieces (corners,
// free kicks, goal kicks, throw-ins), and the screens between them.
// One job: rules and flow.

import {
  GOAL_HALF, HALF_SECONDS, PITCH, TEAMS,
} from './config.js';
import { resetPositions } from './state.js';
import { crowdGoal } from './crowd.js';
import { halftimeRecovery } from './stamina.js';
import { dist } from './ball.js';

export function goalmouthCenter(teamId) {
  // The goal the given team attacks.
  const x = teamId === 0 ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

function showMessage(state, text, seconds = 2.2) {
  state.match.message = text;
  state.match.messageTimer = seconds;
}

// Kick off after a goal, or start the match.
export function kickoff(state, team) {
  resetPositions(state, team);
  state.match.phase = 'playing';
  state.match.setPiece = null;
}

// A goal: score, crowd, banner, whistle, then kickoff for the other team.
export function onGoal(state, scoringTeam, audio) {
  const m = state.match;
  m.score[scoringTeam]++;
  m.scorer = scoringTeam;
  m.phase = 'goal';
  m.goalTimer = 3.0;
  // Freeze the ball in the back of the net for the celebration.
  const ball = state.ball;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  const cy = PITCH.y + PITCH.h / 2;
  ball.x = scoringTeam === 0 ? PITCH.x + PITCH.w + 4 : PITCH.x - 4;
  ball.y = Math.max(cy - GOAL_HALF + 8, Math.min(cy + GOAL_HALF - 8, ball.y));
  crowdGoal(state);
  showMessage(state, `GOAL! ${TEAMS[scoringTeam].name} score!`, 3.0);
  if (audio) {
    audio.cheer();
    audio.whistle();
  }
  state.controlled = 3; // back to the navy midfielder for the kickoff
}

// The ball crossed a goal line outside the mouth: corner or goal kick.
export function onGoalLineOut(state, audio) {
  const ball = state.ball;
  const m = state.match;
  const crossedLeft = ball.x < PITCH.x;
  // Team 0 (navy) defends the left goal, team 1 (white/red) the right goal.
  const defending = crossedLeft ? 0 : 1; // team defending the goal crossed
  const attacking = 1 - defending;
  // Corner if the defending team touched it last, goal kick otherwise.
  if (ball.lastTouch === defending) {
    const cornerY = ball.y < PITCH.y + PITCH.h / 2 ? PITCH.y : PITCH.y + PITCH.h;
    const cornerX = crossedLeft ? PITCH.x : PITCH.x + PITCH.w;
    setupSetPiece(state, 'corner', attacking, cornerX, cornerY);
    showMessage(state, 'CORNER — aim with the mouse, SPACE to cross');
  } else {
    const gx = defending === 0 ? PITCH.x + 90 : PITCH.x + PITCH.w - 90;
    setupSetPiece(state, 'goalkick', defending, gx, PITCH.y + PITCH.h / 2);
    showMessage(state, 'GOAL KICK — SPACE to clear');
  }
  if (audio) audio.whistle();
}

// Throw-in: quick restart to the nearest player of the team that did not
// touch it last, at the touchline spot.
export function onTouchlineOut(state) {
  const ball = state.ball;
  const throwTeam = 1 - ball.lastTouch;
  const x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, ball.x));
  const y = ball.y < PITCH.y ? PITCH.y + 4 : PITCH.y + PITCH.h - 4;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== throwTeam || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  best.x = x;
  best.y = y;
  best.hasBall = true;
  ball.owner = best;
  ball.loose = false;
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = throwTeam;
  state.match.phase = 'playing';
}

// A mistimed tackle: free kick for the fouled team, taken from the spot.
export function onFoul(state, fouledTeam, x, y, audio) {
  setupSetPiece(state, 'freekick', fouledTeam, x, y);
  showMessage(state, 'FOUL! Free kick — aim with the mouse, SPACE to shoot');
  state.match.stats.fouls[1 - fouledTeam]++;
  if (audio) audio.whistle();
}

function setupSetPiece(state, kind, team, x, y) {
  const m = state.match;
  m.phase = 'setpiece';
  m.setPiece = { kind, team, x, y };
  // Place the ball and a taker on the spot; everyone else holds shape.
  const ball = state.ball;
  ball.owner = null;
  ball.loose = true;
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  const taker = state.players
    .filter((p) => p.team === team && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
  if (taker) {
    taker.x = x + (team === 0 ? -18 : 18);
    taker.y = y;
    taker.hasBall = true;
    ball.owner = taker;
    ball.loose = false;
    ball.lastTouch = team;
    if (team === 0) state.controlled = state.players.indexOf(taker);
  }
  m.aimX = goalmouthCenter(team).x;
  m.aimY = goalmouthCenter(team).y;
}

// The clock: counts down, ends halves, ends the match.
export function updateClock(state, dt, audio) {
  const m = state.match;
  if (m.phase !== 'playing' && m.phase !== 'goal') return;
  m.timeLeft -= dt;
  if (m.timeLeft > 0) return;
  m.timeLeft = 0;
  if (m.half === 1) {
    m.half = 2;
    m.timeLeft = HALF_SECONDS;
    m.phase = 'halftime';
    halftimeRecovery(state.players);
    showMessage(state, 'HALF TIME — team talk: rest your legs, press Enter', 999);
    if (audio) audio.whistle(true);
  } else {
    m.phase = 'fulltime';
    showMessage(state, 'FULL TIME', 999);
    if (audio) audio.whistle(true);
  }
}

export function clockText(state) {
  const m = state.match;
  const total = Math.max(0, Math.ceil(m.timeLeft));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function halfText(state) {
  const m = state.match;
  if (m.phase === 'fulltime') return 'FULL TIME';
  if (m.phase === 'halftime') return 'HALF TIME';
  return m.half === 1 ? '1ST HALF' : '2ND HALF';
}

// Goal-celebration countdown: back to kickoff when the cheering ends.
export function updateGoalTimer(state, dt) {
  const m = state.match;
  if (m.phase !== 'goal') return;
  m.goalTimer -= dt;
  if (m.goalTimer <= 0) {
    kickoff(state, 1 - m.scorer);
  }
}

// players.js — movement, AI positioning, pressing, tackling, passing and
// shooting decisions. One job: what every player on the pitch does.

import {
  GOAL_HALF, PITCH, PLAYER_RADIUS, PRESS_RADIUS, SHOOT_RANGE,
  SPRINT_SPEED, TACKLE_COOLDOWN, TACKLE_RANGE, TEAMS, WALK_SPEED,
} from './config.js';
import { dist, passBall, shootBall } from './ball.js';
import { onFoul } from './match.js';
import { maxSpeed, updateStamina } from './stamina.js';

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, p.x));
  p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return false;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = dx / d;
  p.faceY = dy / d;
  clampToPitch(p);
  return true;
}

// Where a player should stand when their team has (or chases) the ball:
// formation spot shifted toward the ball, so the shape stretches and folds.
export function shapeTarget(state, p) {
  const ball = state.ball;
  const team = TEAMS[p.team];
  const attackDir = team.attacksRight ? 1 : -1;
  const ballBias = (ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2); // -1..1
  const shift = ballBias * 90 * attackDir * (p.role === 'FWD' ? 1.4 : 1);
  const defendShift = ball.lastTouch === p.team ? 0 : -40 * attackDir;
  let tx = p.home.x + shift + defendShift;
  let ty = p.home.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.18;
  if (p.role === 'GK') {
    // The keeper shuffles along their line with the ball.
    tx = team.attacksRight
      ? PITCH.x + 26
      : PITCH.x + PITCH.w - 26;
    ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.32;
  }
  return { x: tx, y: ty };
}

function nearestOpponent(state, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { player: best, d: bestD };
}

// Pick the best pass target: most open teammate roughly in the direction
// the passer is facing, weighted toward forward progress.
export function bestPassTarget(state, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const q of state.players) {
    if (q.team !== passer.team || q === passer) continue;
    const d = dist(passer.x, passer.y, q.x, q.y);
    if (d < 30 || d > 520) continue;
    const dx = q.x - passer.x;
    const dy = q.y - passer.y;
    const facing = (dx * passer.faceX + dy * passer.faceY) / Math.max(1, d);
    const opp = nearestOpponent(state, q);
    const openness = Math.min(1, opp.d / 160);
    const forward = TEAMS[passer.team].attacksRight ? dx : -dx;
    const score = facing * 2 + openness * 2 + forward / 300 - d / 600;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

function goalTarget(teamId) {
  const goalX = teamId === 0 ? PITCH.x + PITCH.w : PITCH.x;
  return { x: goalX, y: PITCH.y + PITCH.h / 2 };
}

// The AI ball carrier: dribble upfield, pass when pressed, shoot in range.
function aiCarrier(state, p, dt) {
  const ball = state.ball;
  const goal = goalTarget(p.team);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  const opp = nearestOpponent(state, p);
  if (dGoal < SHOOT_RANGE && Math.abs(p.y - goal.y) < 200) {
    shootBall(state, p);
    return;
  }
  if (opp.d < 70 && Math.random() < dt * 2.2) {
    const target = bestPassTarget(state, p);
    if (target) {
      passBall(state, p, target);
      return;
    }
  }
  // Dribble toward goal, veering away from the nearest opponent.
  let tx = goal.x;
  let ty = goal.y + (p.y - goal.y) * 0.4;
  if (opp.player && opp.d < 90) {
    const away = Math.sign(p.y - opp.player.y) || 1;
    ty = p.y + away * 90;
  }
  const moved = moveToward(p, tx, ty, WALK_SPEED * 0.92, dt);
  updateStamina(p, dt, false, moved);
  void ball;
}

// A defender's pressing run: close down the ball carrier, tackle in range.
function pressCarrier(state, p, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier) return false;
  const d = dist(p.x, p.y, carrier.x, carrier.y);
  if (d > PRESS_RADIUS && p.role !== 'FWD') return false;
  const sprint = d > 120;
  const speed = maxSpeed(p, sprint);
  const moved = moveToward(p, carrier.x, carrier.y, speed, dt);
  updateStamina(p, dt, sprint, moved);
  if (d < TACKLE_RANGE && p.tackleCooldown <= 0) {
    const result = attemptTackle(state, p, carrier);
    if (result === 'foul') {
      // A mistimed AI tackle is a free kick for the fouled team.
      onFoul(state, carrier.team, carrier.x, carrier.y, null);
    }
  }
  return true;
}

export function attemptTackle(state, tackler, carrier) {
  tackler.tackleCooldown = TACKLE_COOLDOWN;
  const d = dist(tackler.x, tackler.y, carrier.x, carrier.y);
  if (d > TACKLE_RANGE + 8) return 'miss';
  // A clean tackle wins the ball; a mistimed one is a foul (free kick).
  if (Math.random() < 0.72) {
    carrier.hasBall = false;
    tackler.hasBall = true;
    state.ball.owner = tackler;
    state.ball.loose = false;
    state.ball.lastTouch = tackler.team;
    return 'won';
  }
  return 'foul';
}

// One AI player's frame (not the user-controlled player, not the carrier).
export function updateAiPlayer(state, p, dt) {
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  const ball = state.ball;
  const ourBall = ball.owner && ball.owner.team === p.team;

  if (ball.owner === p) {
    aiCarrier(state, p, dt);
    return;
  }

  if (!ourBall && ball.owner) {
    // Pressing trigger: the two nearest outfielders close down.
    const pressers = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
      .slice(0, 2);
    if (pressers.includes(p) && pressCarrier(state, p, dt)) return;
  }

  if (!ball.owner && ball.loose) {
    // Loose ball: nearest two chase it.
    const chasers = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
      .slice(0, 2);
    if (chasers.includes(p)) {
      const moved = moveToward(p, ball.x, ball.y, maxSpeed(p, false), dt);
      updateStamina(p, dt, false, moved);
      return;
    }
  }

  // Otherwise hold the shape, drifting back to the formation spot.
  const t = shapeTarget(state, p);
  const d = dist(p.x, p.y, t.x, t.y);
  if (d > 14) {
    const moved = moveToward(p, t.x, t.y, WALK_SPEED * 0.8, dt);
    updateStamina(p, dt, false, moved);
  } else {
    p.vx = 0;
    p.vy = 0;
    updateStamina(p, dt, false, false);
  }
}

// The user-controlled player: WASD/arrows + sprint, pass, shoot, tackle.
export function updateControlled(state, p, input, dt) {
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  let dx = 0;
  let dy = 0;
  if (input.keys.has('up')) dy -= 1;
  if (input.keys.has('down')) dy += 1;
  if (input.keys.has('left')) dx -= 1;
  if (input.keys.has('right')) dx += 1;
  const len = Math.hypot(dx, dy);
  const sprinting = input.keys.has('sprint') && len > 0 && p.stamina > 0;
  const speed = maxSpeed(p, sprinting);
  let moved = false;
  if (len > 0) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.faceX = dx / len;
    p.faceY = dy / len;
    clampToPitch(p);
    moved = true;
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  updateStamina(p, dt, sprinting, moved);
  return moved;
}

// Switch control to the teammate nearest the ball (Tab / Q / auto-switch).
export function switchControl(state) {
  const ball = state.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 0) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) state.controlled = state.players.indexOf(best);
}

export { SPRINT_SPEED };

// ball.js — ball physics: rolling, rising shots, passes that lead the
// receiver, and who wins a loose ball. One job: the ball.

import {
  BALL_FRICTION, BALL_RADIUS, BALL_STOP, GOAL_HALF, GRAVITY, PASS_POWER,
  PITCH, PLAYER_RADIUS, SHOT_POWER,
} from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Kick the ball toward a point. `power` in px/s, `rise` in px/s of height.
export function kickBall(ball, fromX, fromY, toX, toY, power, rise = 0) {
  const d = Math.max(1, dist(fromX, fromY, toX, toY));
  ball.vx = ((toX - fromX) / d) * power;
  ball.vy = ((toY - fromY) / d) * power;
  ball.vz = rise;
  ball.loose = true;
  ball.owner = null;
}

// Pass to a teammate, leading them: aim where they will be, not where they are.
export function passBall(state, passer, receiver) {
  const ball = state.ball;
  const lead = 0.35; // seconds of the receiver's run to lead by
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const d = dist(passer.x, passer.y, tx, ty);
  const power = Math.min(PASS_POWER * 1.35, PASS_POWER + d * 0.9);
  kickBall(ball, passer.x, passer.y, tx, ty, power, 0);
  ball.lastTouch = passer.team;
  state.match.stats.passes[passer.team]++;
}

// Shoot at the opponent's goal: a rising shot with power and a little spread.
export function shootBall(state, shooter) {
  const ball = state.ball;
  const goalX = shooter.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const spread = (Math.random() - 0.5) * GOAL_HALF * 1.5;
  const d = dist(shooter.x, shooter.y, goalX, cy);
  const power = Math.min(SHOT_POWER * 1.25, SHOT_POWER * (0.75 + d / 500));
  kickBall(ball, shooter.x, shooter.y, goalX, cy + spread, power, 380);
  ball.lastTouch = shooter.team;
  state.match.stats.shots[shooter.team]++;
}

// Move the ball one frame. Returns 'goal-home' | 'goal-away' | 'out' | null.
export function updateBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's facing direction.
    const o = ball.owner;
    const fx = o.faceX;
    const fy = o.faceY;
    const len = Math.hypot(fx, fy) || 1;
    ball.x = o.x + (fx / len) * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.y = o.y + (fy / len) * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= GRAVITY * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  // Rolling friction only bites while the ball is on the turf.
  if (ball.z === 0) {
    const damp = Math.max(0, 1 - BALL_FRICTION * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < BALL_STOP) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL_HALF;

  // Goal lines (left = away goal, right = home goal).
  if (ball.x < PITCH.x - 6 && inMouth && ball.z < 40) return 'goal-away';
  if (ball.x > PITCH.x + PITCH.w + 6 && inMouth && ball.z < 40) return 'goal-home';
  // Out over a goal line but outside the mouth: corner or goal kick.
  if (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.w) return 'out-goal-line';
  // Out over a touchline: throw-in (quick restart, ball to nearest player).
  if (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.h) return 'out-touchline';
  return null;
}

// A loose ball on the ground is won by the nearest player who can reach it.
export function contestLooseBall(state) {
  const ball = state.ball;
  if (ball.owner || ball.z > 26) return;
  let best = null;
  let bestD = PLAYER_RADIUS + BALL_RADIUS + 6;
  for (const p of state.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    best.hasBall = true;
    ball.owner = best;
    ball.loose = false;
    ball.lastTouch = best.team;
  }
}

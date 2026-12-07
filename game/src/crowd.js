// crowd.js — the stands: hundreds of fans who sway, and roar when the ball
// crosses the line. One job: crowd state and reaction.

import { CANVAS_H, CANVAS_W, CROWD_COLS, CROWD_ROWS_BOTTOM, CROWD_ROWS_TOP, PITCH } from './config.js';

const SHIRT_COLORS = [
  '#e8b64c', '#c8102e', '#1d3f9e', '#f2f2f2', '#2e7d32', '#ef6c00',
  '#6a1b9a', '#00838f', '#ffd54f', '#37474f', '#d81b60', '#7cb342',
];

export function buildCrowd(state) {
  const fans = [];
  const topY = 74;
  const bottomY = CANVAS_H - 56;
  for (let row = 0; row < CROWD_ROWS_TOP; row++) {
    for (let i = 0; i < CROWD_COLS; i++) {
      fans.push(makeFan(PITCH.x + 8 + (i / (CROWD_COLS - 1)) * (PITCH.w - 16), topY + row * 16, row));
    }
  }
  for (let row = 0; row < CROWD_ROWS_BOTTOM; row++) {
    for (let i = 0; i < CROWD_COLS; i++) {
      fans.push(makeFan(PITCH.x + 8 + (i / (CROWD_COLS - 1)) * (PITCH.w - 16), bottomY + row * 16, row));
    }
  }
  state.crowd.fans = fans;
}

function makeFan(x, y, row) {
  return {
    x: x + (Math.random() - 0.5) * 6,
    y,
    color: SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
    phase: Math.random() * Math.PI * 2,
    jump: 0, // 0..1 excitement bounce, set when the crowd erupts
    row,
  };
}

// The crowd reacts to the ball crossing the line: full roar, jumping fans.
export function crowdGoal(state) {
  state.crowd.excitement = 1;
  for (const f of state.crowd.fans) f.jump = 0.6 + Math.random() * 0.4;
}

// A near miss gets a smaller ripple: half the stand gasps.
export function crowdNearMiss(state) {
  state.crowd.excitement = Math.max(state.crowd.excitement, 0.45);
}

// Ease excitement back to the base hum; fans settle one by one.
export function updateCrowd(state, dt) {
  const c = state.crowd;
  const target = c.base;
  c.excitement += (target - c.excitement) * Math.min(1, dt * 0.55);
  for (const f of c.fans) {
    if (f.jump > 0) f.jump = Math.max(0, f.jump - dt * 0.7);
  }
}

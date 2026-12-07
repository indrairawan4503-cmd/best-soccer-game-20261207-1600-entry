// render.js — everything drawn: stands, pitch with marked areas, goals,
// players in readable kits, the ball, scoreboard, banners and screens.
// One job: draw the current state.

import {
  BALL_RADIUS, CANVAS_H, CANVAS_W, GOAL_DEPTH, GOAL_HALF, PITCH,
  PLAYER_RADIUS, TEAMS,
} from './config.js';
import { clockText, halfText } from './match.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  const c = state.crowd;
  const t = state.time;
  for (const f of c.fans) {
    const sway = Math.sin(t * 2 + f.phase) * (1 + c.excitement * 2);
    const bounce = f.jump > 0 ? -Math.abs(Math.sin(t * 9 + f.phase)) * 7 * f.jump : 0;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x + sway * 0.6, f.y + bounce, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath();
    ctx.arc(f.x + sway * 0.6, f.y + bounce - 5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 66, CANVAS_W, 4);
  ctx.fillRect(0, CANVAS_H - 62, CANVAS_W, 4);
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379144';
    ctx.fillRect(
      PITCH.x + (i * PITCH.w) / stripes, PITCH.y,
      PITCH.w / stripes, PITCH.h,
    );
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty + six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.y + PITCH.h / 2 - 110, 150 * dir, 220);
    ctx.strokeRect(x0, PITCH.y + PITCH.h / 2 - 62, 64 * dir, 124);
    // Penalty spot + arc.
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(
      x0 + 108 * dir, PITCH.y + PITCH.h / 2, 58,
      side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3,
      side === 0 ? Math.PI / 3 : Math.PI * 4 / 3,
    );
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const outward = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(
      Math.min(x0, x0 + outward * GOAL_DEPTH), cy - GOAL_HALF,
      GOAL_DEPTH, GOAL_HALF * 2,
    );
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, cy - GOAL_HALF);
    ctx.lineTo(x0 + outward * GOAL_DEPTH, cy - GOAL_HALF);
    ctx.lineTo(x0 + outward * GOAL_DEPTH, cy + GOAL_HALF);
    ctx.lineTo(x0, cy + GOAL_HALF);
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = cy - GOAL_HALF + (i * GOAL_HALF * 2) / 4;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + outward * GOAL_DEPTH, y);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, state) {
  const controlled = state.players[state.controlled];
  for (const p of state.players) {
    const team = TEAMS[p.team];
    const tired = p.stamina < 25;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (p === controlled && state.match.phase !== 'title') {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Kit circle + trim.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    // Shirt number, readable at a glance.
    ctx.fillStyle = team.id === 0 ? '#ffffff' : '#c8102e';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Tired marker: a small sweat drop above exhausted players.
    if (tired) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = '11px sans-serif';
      ctx.fillText('…', p.x, p.y - PLAYER_RADIUS - 8);
    }
    // Stamina bar under the controlled player.
    if (p === controlled && state.match.phase !== 'title') {
      const w = 34;
      const x = p.x - w / 2;
      const y = p.y + PLAYER_RADIUS + 7;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = p.stamina > 50 ? '#7ed957' : p.stamina > 25 ? '#ffb703' : '#e63946';
      ctx.fillRect(x, y, w * (p.stamina / 100), 4);
    }
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Shadow on the turf, shrinking as the ball rises.
  const shrink = Math.max(0.4, 1 - b.z / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, BALL_RADIUS * shrink, BALL_RADIUS * 0.45 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height so a rising shot reads.
  const by = b.y - b.z * 0.45;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x - 1.5, by - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Speed trail while the ball flies.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x, by);
    ctx.lineTo(b.x - (b.vx / speed) * 26, by - (b.vy / speed) * 26);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, state) {
  const m = state.match;
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, CANVAS_W, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('NORTHBANK ROVERS', 52, 24);
  ctx.textAlign = 'right';
  ctx.fillText('REDCLIFFE ATHLETIC', CANVAS_W - 52, 24);
  // Score, big in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${m.score[0]}  –  ${m.score[1]}`, CANVAS_W / 2, 26);
  // Clock + half, under the score.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(`${clockText(state)}  •  ${halfText(state)}`, CANVAS_W / 2, 52);
  // Kit chips beside each name (outside the text, not on top of it).
  ctx.fillStyle = TEAMS[0].kit;
  ctx.beginPath();
  ctx.arc(30, 24, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = TEAMS[1].kit;
  ctx.beginPath();
  ctx.arc(CANVAS_W - 30, 24, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8102e';
  ctx.stroke();
  // Controls hint, bottom right of the bar.
  ctx.fillStyle = '#9aa5b1';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move • SPACE pass • J shoot • SHIFT sprint • TAB switch • X tackle', CANVAS_W - 24, 52);
}

function drawMessage(ctx, state) {
  const m = state.match;
  if (m.messageTimer <= 0 || !m.message) return;
  const alpha = Math.min(1, m.messageTimer);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = CANVAS_W / 2;
  const cy = PITCH.y + PITCH.h / 2 - 120;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const w = ctx.measureText(m.message).width + 48;
  roundRect(ctx, cx - w / 2, cy - 30, w, 60, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(m.message, cx, cy);
  ctx.restore();
}

function drawAim(ctx, state) {
  const m = state.match;
  if (m.phase !== 'setpiece' || !m.setPiece) return;
  // Aim line from ball to the mouse/arrow target, with a target ring.
  ctx.strokeStyle = 'rgba(255,213,79,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(state.ball.x, state.ball.y);
  ctx.lineTo(m.aimX, m.aimY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(m.aimX, m.aimY, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(m.aimX, m.aimY, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd54f';
  ctx.fill();
}

function drawOverlay(ctx, state, title, lines, footnote) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(title, CANVAS_W / 2, 190);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#d7dee8';
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_W / 2, 268 + i * 38);
  });
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(footnote, CANVAS_W / 2, 268 + lines.length * 38 + 44);
}

export function render(ctx, state, input) {
  const m = state.match;
  // Backdrop.
  ctx.fillStyle = '#0b3d1e';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawAim(ctx, state);
  drawScoreboard(ctx, state);
  drawMessage(ctx, state);

  if (m.phase === 'title') {
    drawOverlay(ctx, state, 'SUNDAY LEAGUE TACTICS', [
      '7v7 Sunday league soccer — formations, through balls, pressing,',
      'set pieces and stamina across two 2-minute halves.',
      'Northbank Rovers (navy, you) vs Redcliffe Athletic (white/red).',
      'Pass to shape a move, sprint wisely — tired legs are slow legs.',
    ], 'Press ENTER or click to kick off');
  } else if (m.phase === 'halftime') {
    drawOverlay(ctx, state, 'HALF TIME — TEAM TALK', [
      `${TEAMS[0].short} ${m.score[0]} – ${m.score[1]} ${TEAMS[1].short}`,
      'Legs back up +25 stamina. Second half: press in pairs,',
      'pass into space, and shoot when the keeper is off his line.',
    ], 'Press ENTER for the second half');
  } else if (m.phase === 'fulltime') {
    const winner = m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : -1;
    const title = winner === -1 ? 'FULL TIME — A DRAW' : `FULL TIME — ${TEAMS[winner].name.toUpperCase()} WIN`;
    drawOverlay(ctx, state, title, [
      `${TEAMS[0].short} ${m.score[0]} – ${m.score[1]} ${TEAMS[1].short}`,
      `Shots ${m.stats.shots[0]}–${m.stats.shots[1]}   •   Passes ${m.stats.passes[0]}–${m.stats.passes[1]}   •   Fouls ${m.stats.fouls[0]}–${m.stats.fouls[1]}`,
      winner === 0 ? 'The Rovers take the Sunday league bragging rights!' : winner === 1 ? 'Redcliffe steal it at the death!' : 'Honours even — a replay next Sunday.',
    ], 'Press R to play again');
  }
  void input;
}

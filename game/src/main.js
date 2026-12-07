// main.js — the game loop: input, phases, and the glue between modules.
// One job: run the match. Screenshot staging via ?shot=kickoff|goal|fulltime|halftime.

import { CANVAS_H, CANVAS_W, GOAL_HALF, PITCH, TACKLE_RANGE, TEAMS } from './config.js';
import { createState, resetPositions } from './state.js';
import { createInput, takeClick, takePressed } from './input.js';
import { createAudio } from './audio.js';
import { buildCrowd, crowdNearMiss, updateCrowd } from './crowd.js';
import { contestLooseBall, kickBall, passBall, shootBall, updateBall } from './ball.js';
import {
  attemptTackle, bestPassTarget, switchControl, updateAiPlayer, updateControlled,
} from './players.js';
import {
  clockText, kickoff, onFoul, onGoal, onGoalLineOut, onTouchlineOut,
  updateClock, updateGoalTimer,
} from './match.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();

let state = createState();
buildCrowd(state);

// ---- screenshot staging: ?shot= picks a real state of the same code ----
function stageShot(shot) {
  const m = state.match;
  if (shot === 'goal') {
    m.score = [2, 1];
    m.phase = 'goal';
    m.goalTimer = 2.6;
    m.scorer = 0;
    m.timeLeft = 54; // 00:54 left in the 2nd half
    m.half = 2;
    m.message = 'GOAL! Northbank Rovers score!';
    m.messageTimer = 2.6;
    state.crowd.excitement = 1;
    for (const f of state.crowd.fans) f.jump = 0.6 + Math.random() * 0.4;
    // Ball in the back of the away net, scorer wheeling away.
    state.ball.owner = null;
    state.ball.loose = true;
    state.ball.x = PITCH.x + PITCH.w + 4;
    state.ball.y = PITCH.y + PITCH.h / 2 - 10;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    const scorer = state.players[5];
    scorer.x = PITCH.x + PITCH.w - 120;
    scorer.y = PITCH.y + PITCH.h / 2 - 60;
  } else if (shot === 'fulltime') {
    m.score = [3, 2];
    m.phase = 'fulltime';
    m.half = 2;
    m.timeLeft = 0;
    m.stats.shots = [9, 7];
    m.stats.passes = [41, 36];
    m.stats.fouls = [2, 3];
  } else if (shot === 'halftime') {
    m.score = [1, 0];
    m.phase = 'halftime';
    m.half = 2;
    m.timeLeft = 120;
    m.message = 'HALF TIME — team talk: rest your legs, press Enter';
    m.messageTimer = 999;
  } else {
    // kickoff / default: a match in progress, ball loose at centre.
    resetPositions(state, 0);
    m.phase = 'playing';
    m.timeLeft = 97;
    m.message = '';
    m.messageTimer = 0;
    const mid = state.players[3];
    mid.x = PITCH.x + PITCH.w / 2 - 60;
    mid.y = PITCH.y + PITCH.h / 2 + 40;
    state.ball.owner = null;
    state.ball.loose = true;
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Staged screenshots start straight in the match (no title screen).
  stageShot(shot);
}

// Exposed for the headless play test: window.__sundayLeague.state
window.__sundayLeague = { state, clockText };

let lastOwnerTeam = -1;
let setPieceTimer = 0;

function startMatch() {
  state = createState();
  buildCrowd(state);
  window.__sundayLeague.state = state;
  lastOwnerTeam = -1;
  kickoff(state, 0);
  audio.unlock();
  audio.whistle();
}

function takeSetPiece() {
  const m = state.match;
  const sp = m.setPiece;
  if (!sp) return;
  const taker = state.ball.owner;
  const power = sp.kind === 'goalkick' ? 560 : sp.kind === 'corner' ? 520 : 640;
  const rise = sp.kind === 'freekick' ? 300 : sp.kind === 'corner' ? 340 : 120;
  // Aim: the mouse (or the goal, for a kick the AI takes).
  const tx = sp.team === 0 ? input.mouseX : m.aimX;
  const ty = sp.team === 0 ? input.mouseY : m.aimY;
  if (taker) {
    taker.hasBall = false;
    kickBall(state.ball, state.ball.x, state.ball.y, tx, ty, power, rise);
    state.ball.lastTouch = sp.team;
    audio.kick(1);
  }
  m.setPiece = null;
  m.phase = 'playing';
  setPieceTimer = 0;
}

function aiTakeSetPiece(dt) {
  const m = state.match;
  if (!m.setPiece || m.setPiece.team !== 1) return;
  setPieceTimer += dt;
  if (setPieceTimer < 1.2) return;
  // The away taker aims at the near post or clears upfield.
  const goal = { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
  if (m.setPiece.kind === 'goalkick') {
    m.aimX = PITCH.x + PITCH.w * 0.6;
    m.aimY = PITCH.y + PITCH.h * 0.3;
  } else if (m.setPiece.kind === 'corner') {
    m.aimX = goal.x + 120;
    m.aimY = goal.y - GOAL_HALF + 20;
  } else {
    m.aimX = goal.x + 40;
    m.aimY = goal.y + (Math.random() - 0.5) * 60;
  }
  takeSetPiece();
}

function handleBallEvent(result) {
  const m = state.match;
  if (result === 'goal-home') {
    onGoal(state, 0, audio);
  } else if (result === 'goal-away') {
    onGoal(state, 1, audio);
  } else if (result === 'out-goal-line') {
    onGoalLineOut(state, audio);
  } else if (result === 'out-touchline') {
    onTouchlineOut(state);
  }
}

function update(dt) {
  const m = state.match;
  state.time += dt;
  if (m.messageTimer > 0) m.messageTimer -= dt;
  updateCrowd(state, dt);
  audio.setCrowd(state.crowd.excitement);

  const pressed = takePressed(input);
  const clicked = takeClick(input);

  if (pressed.has('mute')) audio.toggleMute();
  if (pressed.has('confirm')) audio.unlock();

  if (m.phase === 'title') {
    if (pressed.has('confirm') || clicked) startMatch();
    return;
  }
  if (m.phase === 'fulltime') {
    if (pressed.has('restart') || pressed.has('confirm')) startMatch();
    return;
  }
  if (m.phase === 'halftime') {
    if (pressed.has('confirm') || clicked) {
      kickoff(state, 1);
      audio.whistle();
    }
    return;
  }
  if (m.phase === 'goal') {
    updateGoalTimer(state, dt);
    updateClock(state, dt, audio);
    updateBall(state, dt);
    return;
  }
  if (m.phase === 'setpiece') {
    // Aim follows the mouse for the user's set piece.
    if (m.setPiece && m.setPiece.team === 0) {
      m.aimX = input.mouseX;
      m.aimY = input.mouseY;
    }
    if (pressed.has('pass') || pressed.has('shoot') || clicked) takeSetPiece();
    aiTakeSetPiece(dt);
    return;
  }

  // ---- playing ----
  const controlled = state.players[state.controlled];

  if (pressed.has('switch')) switchControl(state);

  // Passing, shooting, through balls, tackling — only with the ball at feet.
  if (state.ball.owner === controlled) {
    if (pressed.has('pass')) {
      const target = bestPassTarget(state, controlled);
      if (target) {
        controlled.hasBall = false;
        passBall(state, controlled, target);
        audio.kick(0.8);
      }
    } else if (pressed.has('through')) {
      // Through ball: the furthest forward teammate, led into space.
      const forwards = state.players
        .filter((p) => p.team === 0 && p.role === 'FWD')
        .sort((a, b) => b.x - a.x);
      const target = forwards[0];
      if (target) {
        controlled.hasBall = false;
        passBall(state, controlled, target);
        audio.kick(0.9);
      }
    } else if (pressed.has('shoot') || clicked) {
      controlled.hasBall = false;
      shootBall(state, controlled);
      audio.kick(1);
    }
  } else if (pressed.has('tackle') && state.ball.owner && state.ball.owner.team === 1) {
    const carrier = state.ball.owner;
    const d = Math.hypot(controlled.x - carrier.x, controlled.y - carrier.y);
    if (d < TACKLE_RANGE + 14) {
      const result = attemptTackle(state, controlled, carrier);
      if (result === 'won') {
        state.controlled = state.players.indexOf(controlled);
      } else if (result === 'foul') {
        onFoul(state, 1, carrier.x, carrier.y, audio);
      }
    }
  }

  updateControlled(state, controlled, input, dt);

  // Everyone else plays their AI.
  for (const p of state.players) {
    if (p === controlled) continue;
    updateAiPlayer(state, p, dt);
  }

  // A tackle by an AI defender can foul the user's carrier.
  // (attemptTackle returns 'foul' inside pressCarrier's path; the foul is
  // raised where the tackle happens — see players.js pressCarrier.)
  const result = updateBall(state, dt);
  if (result) handleBallEvent(result);
  contestLooseBall(state);

  // Auto-switch control to the home player nearest the ball when the
  // other team takes it.
  const ownerTeam = state.ball.owner ? state.ball.owner.team : -1;
  if (ownerTeam === 1 && lastOwnerTeam !== 1) switchControl(state);
  if (ownerTeam === 0 && state.ball.owner && state.controlled !== state.players.indexOf(state.ball.owner)) {
    // Keep control on the carrier when our own AI wins it back.
    if (lastOwnerTeam === 1) state.controlled = state.players.indexOf(state.ball.owner);
  }
  lastOwnerTeam = ownerTeam;

  updateClock(state, dt, audio);

  // Near miss: a shot flying just wide makes the crowd gasp.
  if (state.ball.vx !== 0 && Math.abs(state.ball.vx) > 500) {
    const nearPost = Math.abs(state.ball.y - (PITCH.y + PITCH.h / 2)) > GOAL_HALF
      && Math.abs(state.ball.y - (PITCH.y + PITCH.h / 2)) < GOAL_HALF + 60;
    if (nearPost && (state.ball.x < PITCH.x + 40 || state.ball.x > PITCH.x + PITCH.w - 40)) {
      crowdNearMiss(state);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, state, input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

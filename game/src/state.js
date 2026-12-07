// state.js — the single mutable match state every module reads and writes.
// One job: build and reset the world. No logic lives here, only shape.

import {
  BALL_RADIUS, FORMATION, HALF_SECONDS, NUMBERS, PITCH, TEAM_SIZE, TEAMS,
} from './config.js';

function pitchPoint(team, frac) {
  // Formation fractions run along the attacking direction; the away team
  // attacks left, so its x fraction is mirrored.
  const fx = team.attacksRight ? frac.x : 1 - frac.x;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + frac.y * PITCH.h,
  };
}

export function makePlayer(team, index) {
  const frac = FORMATION[index];
  const home = pitchPoint(team, frac);
  return {
    team: team.id,
    index,
    role: frac.role,
    number: NUMBERS[index],
    home,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    stamina: 100,
    hasBall: false,
    tackleCooldown: 0,
    targetX: home.x,
    targetY: home.y,
    faceX: team.attacksRight ? 1 : -1,
    faceY: 0,
  };
}

export function createState() {
  const players = [];
  for (const team of TEAMS) {
    for (let i = 0; i < TEAM_SIZE; i++) players.push(makePlayer(team, i));
  }
  return {
    players,
    ball: {
      x: PITCH.x + PITCH.w / 2,
      y: PITCH.y + PITCH.h / 2,
      z: 0, // height above the turf; shots rise, the shadow stays on the ground
      vx: 0,
      vy: 0,
      vz: 0,
      owner: null, // player object dribbling, or null when loose
      lastTouch: 0, // team id that last touched the ball (for corners / goal kicks)
      loose: true,
    },
    match: {
      phase: 'title', // title | playing | goal | setpiece | halftime | fulltime
      half: 1,
      timeLeft: HALF_SECONDS,
      score: [0, 0],
      scorer: null,
      goalTimer: 0,
      message: '',
      messageTimer: 0,
      setPiece: null, // { kind: 'corner'|'freekick'|'goalkick'|'kickoff', team, x, y }
      aimX: 0,
      aimY: 0,
      stats: { shots: [0, 0], passes: [0, 0], fouls: [0, 0] },
    },
    crowd: {
      excitement: 0, // 0 calm .. 1 roaring; decays back to a base hum
      base: 0.12,
      fans: [],
    },
    controlled: 3, // index into players[]: the navy midfielder (#4) the user drives
    time: 0, // total seconds since load (drives crowd sway, banners)
  };
}

// Put every player back on their formation spot for a kickoff.
export function resetPositions(state, kickoffTeam) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.tackleCooldown = 0;
    p.targetX = p.home.x;
    p.targetY = p.home.y;
    p.faceX = team.attacksRight ? 1 : -1;
    p.faceY = 0;
  }
  const b = state.ball;
  b.x = PITCH.x + PITCH.w / 2;
  b.y = PITCH.y + PITCH.h / 2;
  b.z = 0;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.loose = true;
  b.owner = null;
  const taker = state.players.find(
    (p) => p.team === kickoffTeam && p.role === 'FWD',
  );
  if (taker) {
    taker.x = b.x - (TEAMS[kickoffTeam].attacksRight ? 16 : -16);
    taker.y = b.y;
    taker.hasBall = true;
    b.owner = taker;
    b.loose = false;
    b.lastTouch = kickoffTeam;
  }
}

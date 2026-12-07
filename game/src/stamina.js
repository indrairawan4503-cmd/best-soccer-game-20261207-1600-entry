// stamina.js — the stamina model. One job: drain, recover, and turn the
// number into a speed factor, so sprinting is a real decision.

import {
  HALFTIME_RECOVERY, JOG_DRAIN, RECOVER_RATE, SPRINT_DRAIN, SPRINT_SPEED,
  TIRED_SPEED_FACTOR, WALK_SPEED,
} from './config.js';

// Update one player's stamina for a frame. `sprinting` is true while the
// player runs at sprint speed; `moving` while they move at all.
export function updateStamina(player, dt, sprinting, moving) {
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
  } else if (moving) {
    player.stamina = Math.max(0, player.stamina - JOG_DRAIN * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + RECOVER_RATE * dt);
  }
  // Standing still is the only real recovery; jogging slowly drains.
  if (!moving && !sprinting) {
    player.stamina = Math.min(100, player.stamina + RECOVER_RATE * 0.5 * dt);
  }
}

// Speed factor from stamina: fresh legs run full speed, tired legs sag.
export function speedFactor(player) {
  if (player.stamina <= 0) return TIRED_SPEED_FACTOR * 0.85;
  if (player.stamina < 25) {
    const t = player.stamina / 25; // 0..1 across the tired band
    return TIRED_SPEED_FACTOR + (1 - TIRED_SPEED_FACTOR) * t;
  }
  return 1;
}

export function maxSpeed(player, sprinting) {
  const base = sprinting ? SPRINT_SPEED : WALK_SPEED;
  return base * speedFactor(player);
}

// Half-time team talk: everyone gets some legs back.
export function halftimeRecovery(players) {
  for (const p of players) {
    p.stamina = Math.min(100, p.stamina + HALFTIME_RECOVERY);
  }
}

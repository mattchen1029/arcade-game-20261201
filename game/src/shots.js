// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (dodge the nearest threat, sit under the lowest star shard, fire constantly), so the frame
// is what a short game really looks like and the same seed always gives the same frame.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const BATTLE_SECONDS = 8;
const END_LIMIT_SECONDS = 300;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the ship and a threat. */
const MARGIN = 12;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.2;

/** Seconds until moving in `direction` (-1, 0, 1) runs the ship into an enemy or an orb. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let index = 0; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (!enemy.active) continue;
      const y = enemy.y + enemy.vy * t;
      if (y + enemy.height > player.y && y < player.y + player.height
        && enemy.x < x + player.width + MARGIN && enemy.x + enemy.width > x - MARGIN) return t;
    }
    for (let index = 0; index < state.orbs.length; index += 1) {
      const orb = state.orbs[index];
      if (!orb.active) continue;
      const ox = orb.x + orb.vx * t;
      const oy = orb.y + orb.vy * t;
      if (oy + orb.height > player.y && oy < player.y + player.height
        && ox < x + player.width + MARGIN && ox + orb.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest star shard (or the lowest enemy, so the
 * shots land); else the one that is hit last. */
function autopilot(state, horizon) {
  const player = state.player;
  let lowestEnemy = null;
  for (let index = 0; index < state.enemies.length; index += 1) {
    const enemy = state.enemies[index];
    if (enemy.active && (lowestEnemy === null || enemy.y > lowestEnemy.y)) lowestEnemy = enemy;
  }
  let shard = null;
  for (let index = 0; index < state.shards.length; index += 1) {
    const item = state.shards[index];
    if (item.active && (shard === null || item.y > shard.y)) shard = item;
  }
  // A low shard is worth the detour; otherwise line up under the lowest enemy.
  const target = shard !== null && shard.y > 420 ? shard.x + shard.width / 2
    : lowestEnemy !== null ? lowestEnemy.x + lowestEnemy.width / 2 : FIELD.width / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play, battle or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    world.reset();
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, null, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'battle') {
    world.stageWave(5, true, true);
    for (let index = 0; index < BATTLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: autopilot(world.state, HORIZON_PLAY), y: 0 }, null, true, false);
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    world.stageWave(4, false, false);
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, { x: 0, y: 0 }, null, false, false) & EVENT_OVER) break;
    }
    if (world.state.lives > 0) world.killPlayer();
    // Let the death flash and shake settle, so the panel reads clean.
    world.state.flash = 0;
    world.state.shake = 0;
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  world.reset();
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    world.step(STEP, { x: autopilot(world.state, HORIZON_PLAY), y: 0 }, null, true, false);
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}

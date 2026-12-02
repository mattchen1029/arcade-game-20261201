// The game's rules and state, with no drawing and no browser in it: the player's ship, its
// bullets, the waves of void enemies, their aimed orbs, the star shards and power-ups they drop,
// the combo chain, score, lives, bombs and waves. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns.

import {
  BULLET, COMBO_MAX, COMBO_STEP, COMBO_WINDOW, ENEMY, FIELD, LIVES, MAX_BOMBS,
  ORB, PLAYER, POOL_SIZE, POWERUP, SHARD, STARS, WAVE,
} from './config.js';
import { randomPick } from './random.js';

export const KIND_SHARD = 'shard';
export const KIND_WEAVER = 'weaver';
export const KIND_SPLITTER = 'splitter';
export const KIND_MINI = 'mini';
export const KIND_GUNNER = 'gunner';
export const KIND_METEOR = 'meteor';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWER = 16;
export const EVENT_BOMB = 32;
export const EVENT_KILL = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function enemySize(kind) {
  if (kind === KIND_MINI) return 22;
  if (kind === KIND_GUNNER) return 52;
  if (kind === KIND_METEOR) return 44;
  if (kind === KIND_SPLITTER) return 48;
  if (kind === KIND_WEAVER) return 40;
  return 36;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0, fireTimer: 0, rapidTimer: 0, spreadTimer: 0, shield: false,
  };
  const bullets = [];
  const enemies = [];
  const orbs = [];
  const shards = [];
  const powerups = [];
  const particles = [];
  const stars = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, width: BULLET.width, height: BULLET.height });
    enemies.push({ active: false, kind: KIND_SHARD, x: 0, y: 0, vx: 0, vy: 0, width: 0, height: 0, hp: 1, phase: 0, fireTimer: 0, spin: 0 });
    orbs.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, width: ORB.size, height: ORB.size });
    shards.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, width: SHARD.size, height: SHARD.size, life: 0 });
    powerups.push({ active: false, kind: 'rapid', x: 0, y: 0, width: POWERUP.size, height: POWERUP.size });
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' });
  }
  for (const layer of STARS) {
    for (let index = 0; index < layer.count; index += 1) {
      stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, speed: layer.speed, size: layer.size });
    }
  }
  const state = {
    player, bullets, enemies, orbs, shards, powerups, particles, stars,
    score: 0, lives: LIVES, bombs: 1, wave: 1, waveState: 'fight',
    restTimer: 0, spawnTimer: 0, spawnQueue: 0, elapsed: 0,
    comboChain: 0, comboTimer: 0, comboMult: 1,
    shake: 0, flash: 0,
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.y = FIELD.height - PLAYER.floorGap - player.height;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.rapidTimer = 0;
    player.spreadTimer = 0;
    player.shield = false;
    for (const list of [bullets, enemies, orbs, shards, powerups, particles]) {
      for (const item of list) item.active = false;
    }
    state.score = 0;
    state.lives = LIVES;
    state.bombs = 1;
    state.wave = 1;
    state.waveState = 'fight';
    state.restTimer = 0;
    state.spawnTimer = 0.6;
    state.spawnQueue = waveSize(1);
    state.elapsed = 0;
    state.comboChain = 0;
    state.comboTimer = 0;
    state.comboMult = 1;
    state.shake = 0;
    state.flash = 0;
  }

  function waveSize(wave) {
    return 8 + wave * 2;
  }

  function kindsFor(wave) {
    const kinds = [KIND_SHARD];
    if (wave >= ENEMY.firstWave.weaver) kinds.push(KIND_WEAVER, KIND_WEAVER);
    if (wave >= ENEMY.firstWave.splitter) kinds.push(KIND_SPLITTER);
    if (wave >= ENEMY.firstWave.gunner) kinds.push(KIND_GUNNER);
    if (wave >= ENEMY.firstWave.meteor) kinds.push(KIND_METEOR, KIND_METEOR);
    return kinds;
  }

  function freeItem(list) {
    for (let index = 0; index < list.length; index += 1) if (!list[index].active) return list[index];
    return null;
  }

  function spawnParticle(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeItem(particles);
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const velocity = speed * (0.3 + random() * 0.7);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * velocity;
      particle.vy = Math.sin(angle) * velocity;
      particle.maxLife = 0.4 + random() * 0.5;
      particle.life = particle.maxLife;
      particle.size = 2 + random() * 4;
      particle.color = color;
    }
  }

  function spawnEnemy(kind, x, y) {
    const enemy = freeItem(enemies);
    if (enemy === null) return;
    const size = enemySize(kind);
    enemy.active = true;
    enemy.kind = kind;
    enemy.width = size;
    enemy.height = size;
    enemy.x = x === undefined ? random() * (FIELD.width - size) : x;
    enemy.y = y === undefined ? -size : y;
    enemy.hp = ENEMY.hp[kind];
    enemy.phase = random() * Math.PI * 2;
    enemy.spin = random() * Math.PI * 2;
    const speed = ENEMY.speed + ENEMY.speedPerWave * (state.wave - 1);
    enemy.vy = kind === KIND_GUNNER ? speed * 0.45 : kind === KIND_METEOR ? speed * 1.9 : speed * (0.85 + random() * 0.3);
    enemy.vx = kind === KIND_MINI ? (random() < 0.5 ? -90 : 90) : 0;
    enemy.fireTimer = ENEMY.gunnerInterval * (0.5 + random() * 0.5);
  }

  function spawnWaveEnemy() {
    const kind = randomPick(random, kindsFor(state.wave));
    // A formation now and then: three of a kind in a row, instead of one.
    if (random() < 0.22 && (kind === KIND_SHARD || kind === KIND_WEAVER)) {
      const size = enemySize(kind);
      const centre = size + random() * (FIELD.width - size * 5);
      for (let offset = -1; offset <= 1; offset += 1) spawnEnemy(kind, centre + offset * (size + 14), -size - Math.abs(offset) * 24);
    } else {
      spawnEnemy(kind);
    }
  }

  function dropShard(x, y) {
    const shard = freeItem(shards);
    if (shard === null) return;
    shard.active = true;
    shard.x = x;
    shard.y = y;
    shard.vx = (random() - 0.5) * 60;
    shard.vy = SHARD.speed;
    shard.life = SHARD.life;
  }

  function dropPowerup(x, y) {
    const powerup = freeItem(powerups);
    if (powerup === null) return;
    powerup.active = true;
    powerup.kind = randomPick(random, POWERUP.kinds);
    powerup.x = x;
    powerup.y = y;
  }

  function addScore(base) {
    state.score += base * state.comboMult;
  }

  function refreshCombo() {
    state.comboChain += 1;
    state.comboTimer = COMBO_WINDOW;
    state.comboMult = Math.min(COMBO_MAX, 1 + Math.floor(state.comboChain / COMBO_STEP));
  }

  function killEnemy(enemy, award) {
    enemy.active = false;
    spawnParticle(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#ff7a9e', 14, 260);
    if (enemy.kind === KIND_SPLITTER) {
      spawnEnemy(KIND_MINI, enemy.x - 10, enemy.y);
      spawnEnemy(KIND_MINI, enemy.x + enemy.width - 12, enemy.y);
    }
    if (award) {
      refreshCombo();
      addScore(ENEMY.points[enemy.kind]);
      if (random() < 0.55) dropShard(enemy.x + enemy.width / 2 - SHARD.size / 2, enemy.y + enemy.height / 2);
      else if (state.wave >= 2 && random() < 0.09) dropPowerup(enemy.x, enemy.y);
    }
  }

  function fireBullet() {
    const interval = player.rapidTimer > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
    player.fireTimer = interval;
    const centreX = player.x + player.width / 2;
    const topY = player.y - BULLET.height;
    const angles = player.spreadTimer > 0 ? [-0.22, 0, 0.22] : [0];
    for (const angle of angles) {
      const bullet = freeItem(bullets);
      if (bullet === null) return;
      bullet.active = true;
      bullet.x = centreX - BULLET.width / 2;
      bullet.y = topY;
      bullet.vx = Math.sin(angle) * BULLET.speed;
      bullet.vy = -Math.cos(angle) * BULLET.speed;
    }
  }

  function fireOrb(enemy) {
    const orb = freeItem(orbs);
    if (orb === null) return;
    const fromX = enemy.x + enemy.width / 2;
    const fromY = enemy.y + enemy.height;
    const toX = player.x + player.width / 2;
    const toY = player.y + player.height / 2;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const length = Math.hypot(dx, dy) || 1;
    orb.active = true;
    orb.x = fromX - ORB.size / 2;
    orb.y = fromY;
    orb.vx = (dx / length) * ORB.speed;
    orb.vy = (dy / length) * ORB.speed;
  }

  /** Spend a bomb: every enemy on screen bursts for full points, orbs vanish. */
  function useBomb() {
    if (state.bombs <= 0) return 0;
    state.bombs -= 1;
    state.flash = 0.5;
    state.shake = 14;
    for (const enemy of enemies) {
      if (enemy.active) killEnemy(enemy, true);
    }
    for (const orb of orbs) orb.active = false;
    return EVENT_BOMB;
  }

  /** Stage a wave for a screenshot: fill the field with that wave's enemies at once. */
  function stageWave(wave, spread, shield) {
    reset();
    state.wave = wave;
    state.waveState = 'fight';
    state.spawnQueue = 0;
    state.score = wave * 1370 + 480;
    state.comboChain = 7;
    state.comboMult = 2;
    state.comboTimer = COMBO_WINDOW;
    if (spread) player.spreadTimer = POWERUP.duration;
    if (shield) player.shield = true;
    for (let index = 0; index < 9 + wave; index += 1) {
      const kind = randomPick(random, kindsFor(wave));
      spawnEnemy(kind, undefined, 40 + random() * 320);
    }
    for (let index = 0; index < 4; index += 1) {
      dropShard(200 + index * 240 + random() * 60, 300 + random() * 120);
    }
  }

  /** End the game at once, for the game-over screenshot scene. */
  function killPlayer() {
    state.lives = 0;
  }

  /**
   * One fixed step. `steer` is -1, 0 or 1 on each axis; `pointer` is a field position to ease
   * toward, or null. `firing` holds the trigger. With `harmless` set (the title screen's
   * backdrop) enemies drift but nothing collides and nothing scores.
   */
  function step(dt, steer, pointer, firing, harmless) {
    let events = 0;
    state.elapsed += dt;

    for (const star of stars) {
      star.y += star.speed * dt;
      if (star.y > FIELD.height) {
        star.y = -2;
        star.x = random() * FIELD.width;
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.comboChain = 0;
        state.comboMult = 1;
      }
    }
    if (player.rapidTimer > 0) player.rapidTimer -= dt;
    if (player.spreadTimer > 0) player.spreadTimer -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // The ship: keys steer, the pointer pulls it toward itself.
    if (pointer !== null) {
      const targetX = pointer.x - player.width / 2;
      const targetY = pointer.y - player.height / 2;
      const dx = targetX - player.x;
      const dy = targetY - player.y;
      const distance = Math.hypot(dx, dy);
      const maxMove = PLAYER.speed * 1.25 * dt;
      if (distance > 2) {
        const move = Math.min(distance, maxMove);
        player.x += (dx / distance) * move;
        player.y += (dy / distance) * move;
      }
    } else {
      player.x += steer.x * PLAYER.speed * dt;
      player.y += steer.y * PLAYER.speed * dt;
    }
    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x));
    player.y = Math.min(FIELD.height - player.height, Math.max(PLAYER.minY, player.y));

    // Bullets fly.
    for (const bullet of bullets) {
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y < -40 || bullet.x < -40 || bullet.x > FIELD.width + 40) bullet.active = false;
    }

    if (harmless) {
      // Title backdrop: a slow drift of enemies, nothing to hit, nothing to score.
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy(randomPick(random, [KIND_SHARD, KIND_WEAVER, KIND_SPLITTER]));
        state.spawnTimer = 0.9;
      }
      for (const enemy of enemies) {
        if (!enemy.active) continue;
        enemy.y += enemy.vy * dt;
        if (enemy.y > FIELD.height + 60) enemy.active = false;
      }
      return events;
    }

    // Firing.
    player.fireTimer -= dt;
    if (firing && player.fireTimer <= 0) fireBullet();

    // Wave flow: spawn until the queue is empty, then rest, then the next wave.
    if (state.waveState === 'fight') {
      if (state.spawnQueue > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnWaveEnemy();
          state.spawnQueue -= 1;
          const interval = Math.max(
            ENEMY.minSpawnInterval,
            ENEMY.spawnInterval * ENEMY.spawnScale ** (state.wave - 1),
          );
          state.spawnTimer = interval;
        }
      } else {
        let anyEnemy = false;
        for (const enemy of enemies) if (enemy.active) { anyEnemy = true; break; }
        if (!anyEnemy) {
          addScore(WAVE.clearBonus * state.wave);
          events |= EVENT_WAVE;
          state.waveState = 'rest';
          state.restTimer = WAVE.rest;
        }
      }
    } else {
      state.restTimer -= dt;
      if (state.restTimer <= 0) {
        state.wave = Math.min(WAVE.max, state.wave + 1);
        state.waveState = 'fight';
        state.spawnQueue = waveSize(state.wave);
        state.spawnTimer = 0.4;
      }
    }

    // Enemies move, sway, hover and shoot.
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      enemy.phase += dt * 2;
      enemy.spin += dt * 3;
      if (enemy.kind === KIND_WEAVER) {
        enemy.x += Math.sin(enemy.phase) * 130 * dt;
        enemy.y += enemy.vy * dt;
      } else if (enemy.kind === KIND_GUNNER) {
        enemy.y += enemy.vy * dt;
        if (enemy.y > 200) enemy.y = 200;
        enemy.fireTimer -= dt;
        if (enemy.fireTimer <= 0) {
          fireOrb(enemy);
          const interval = Math.max(
            ENEMY.minGunnerInterval,
            ENEMY.gunnerInterval * ENEMY.gunnerScale ** (state.wave - 1),
          );
          enemy.fireTimer = interval;
        }
      } else if (enemy.kind === KIND_METEOR) {
        enemy.x += enemy.vx * dt + Math.sin(enemy.phase) * 40 * dt;
        enemy.y += enemy.vy * dt;
      } else {
        enemy.x += Math.sin(enemy.phase) * 26 * dt;
        enemy.y += enemy.vy * dt;
      }
      enemy.x = Math.min(FIELD.width - enemy.width, Math.max(0, enemy.x));
      if (enemy.y > FIELD.height + 60) enemy.active = false;
    }

    // Enemy orbs fly.
    for (const orb of orbs) {
      if (!orb.active) continue;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.y > FIELD.height + 20 || orb.x < -20 || orb.x > FIELD.width + 20 || orb.y < -20) orb.active = false;
    }

    // Shards and power-ups drift down and fade.
    for (const shard of shards) {
      if (!shard.active) continue;
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.life -= dt;
      if (shard.life <= 0 || shard.y > FIELD.height + 20) shard.active = false;
    }
    for (const powerup of powerups) {
      if (!powerup.active) continue;
      powerup.y += POWERUP.speed * dt;
      if (powerup.y > FIELD.height + 30) powerup.active = false;
    }

    // Particles fade.
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
      if (particle.life <= 0) particle.active = false;
    }

    // Bullets meet enemies.
    for (const bullet of bullets) {
      if (!bullet.active) continue;
      for (const enemy of enemies) {
        if (!enemy.active || !overlaps(bullet, enemy)) continue;
        bullet.active = false;
        enemy.hp -= 1;
        spawnParticle(bullet.x, bullet.y, '#aef4ff', 3, 140);
        if (enemy.hp <= 0) {
          killEnemy(enemy, true);
          events |= EVENT_KILL;
        } else {
          events |= EVENT_HIT;
        }
        break;
      }
    }

    // The ship meets enemies, orbs, shards and power-ups.
    if (player.invulnerable === 0) {
      for (const enemy of enemies) {
        if (!enemy.active || !overlaps(player, enemy)) continue;
        if (player.shield) {
          player.shield = false;
          killEnemy(enemy, false);
          spawnParticle(player.x + player.width / 2, player.y, '#6ab8ff', 16, 300);
          events |= EVENT_HIT;
          break;
        }
        killEnemy(enemy, false);
        state.lives -= 1;
        state.shake = 12;
        state.flash = 0.35;
        state.comboChain = 0;
        state.comboMult = 1;
        player.invulnerable = PLAYER.invulnerable;
        for (const orb of orbs) orb.active = false;
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          events |= EVENT_OVER;
          return events;
        }
        break;
      }
    }
    if (!(events & EVENT_OVER) && player.invulnerable === 0) {
      for (const orb of orbs) {
        if (!orb.active || !overlaps(player, orb)) continue;
        orb.active = false;
        if (player.shield) {
          player.shield = false;
          spawnParticle(player.x + player.width / 2, player.y, '#6ab8ff', 16, 300);
          events |= EVENT_HIT;
          break;
        }
        state.lives -= 1;
        state.shake = 12;
        state.flash = 0.35;
        state.comboChain = 0;
        state.comboMult = 1;
        player.invulnerable = PLAYER.invulnerable;
        for (const other of orbs) other.active = false;
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          events |= EVENT_OVER;
          return events;
        }
        break;
      }
    }
    for (const shard of shards) {
      if (!shard.active || !overlaps(player, shard)) continue;
      shard.active = false;
      refreshCombo();
      addScore(SHARD.points);
      spawnParticle(shard.x + shard.width / 2, shard.y + shard.height / 2, '#ffd75e', 6, 160);
      events |= EVENT_PICKUP;
    }
    for (const powerup of powerups) {
      if (!powerup.active || !overlaps(player, powerup)) continue;
      powerup.active = false;
      if (powerup.kind === 'rapid') player.rapidTimer = POWERUP.duration;
      else if (powerup.kind === 'spread') player.spreadTimer = POWERUP.duration;
      else if (powerup.kind === 'shield') player.shield = true;
      else if (powerup.kind === 'bomb') state.bombs = Math.min(MAX_BOMBS, state.bombs + 1);
      events |= EVENT_POWER;
    }
    return events;
  }

  reset();
  return { state, reset, step, useBomb, stageWave, killPlayer };
}

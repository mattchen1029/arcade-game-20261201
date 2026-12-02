// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Vector sprites drawn with canvas paths, a parallax starfield, a nebula wash, and
// canvas text for the HUD and the panels. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.

import { FIELD, FONT, LIVES, MAX_BOMBS, PALETTE } from './config.js';
import {
  KIND_GUNNER, KIND_METEOR, KIND_MINI, KIND_SHARD, KIND_SPLITTER, KIND_WEAVER,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 132, line: 34, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function cachedText(value) {
  let last = null;
  let text = '';
  return function label(next) {
    if (next !== last) {
      last = next;
      text = String(next);
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedText('');
  const bombsLabel = cachedLabel('BOMBS ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert a pointer position over the canvas (CSS pixels) to playfield coordinates. */
  function fieldFromScreen(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two soft nebula washes, fixed in the field so they never shimmer.
    const nebulaA = context.createRadialGradient(260, 150, 40, 260, 150, 420);
    nebulaA.addColorStop(0, PALETTE.nebulaA);
    nebulaA.addColorStop(1, 'rgba(27,20,64,0)');
    context.fillStyle = nebulaA;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const nebulaB = context.createRadialGradient(1020, 560, 40, 1020, 560, 460);
    nebulaB.addColorStop(0, PALETTE.nebulaB);
    nebulaB.addColorStop(1, 'rgba(58,15,61,0)');
    context.fillStyle = nebulaB;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The starfield, three layers of drifting points.
    for (const star of state.stars) {
      context.globalAlpha = 0.35 + (star.size / 3) * 0.6;
      context.fillStyle = '#dfe6ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawShip(player) {
    const cx = player.x + player.width / 2;
    const cy = player.y + player.height / 2;
    // Engine flame, flickering with the frame's own time.
    const flicker = 10 + Math.random() * 8;
    context.fillStyle = PALETTE.flame;
    context.beginPath();
    context.moveTo(cx - 7, player.y + player.height - 2);
    context.lineTo(cx + 7, player.y + player.height - 2);
    context.lineTo(cx, player.y + player.height + flicker);
    context.closePath();
    context.fill();
    // The hull: a swept dart with swept-back wings.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(cx, player.y);
    context.lineTo(cx + 12, player.y + 22);
    context.lineTo(cx + 22, player.y + player.height);
    context.lineTo(cx + 7, player.y + player.height - 6);
    context.lineTo(cx - 7, player.y + player.height - 6);
    context.lineTo(cx - 22, player.y + player.height);
    context.lineTo(cx - 12, player.y + 22);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipDark;
    context.beginPath();
    context.arc(cx, cy - 2, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(cx, cy - 3, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawEnemy(enemy) {
    const cx = enemy.x + enemy.width / 2;
    const cy = enemy.y + enemy.height / 2;
    const half = enemy.width / 2;
    if (enemy.kind === KIND_SHARD) {
      context.fillStyle = PALETTE.shardEnemy;
      context.beginPath();
      context.moveTo(cx, enemy.y);
      context.lineTo(enemy.x + enemy.width, cy);
      context.lineTo(cx, enemy.y + enemy.height);
      context.lineTo(enemy.x, cy);
      context.closePath();
      context.fill();
      context.fillStyle = '#ffd3e2';
      context.beginPath();
      context.arc(cx, cy, 4, 0, Math.PI * 2);
      context.fill();
    } else if (enemy.kind === KIND_WEAVER) {
      context.fillStyle = PALETTE.weaver;
      context.beginPath();
      for (let point = 0; point < 6; point += 1) {
        const angle = (point / 6) * Math.PI * 2 - Math.PI / 2;
        const px = cx + Math.cos(angle) * half;
        const py = cy + Math.sin(angle) * half;
        if (point === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.fillStyle = '#e9d4ff';
      context.beginPath();
      context.arc(cx, cy, 5, 0, Math.PI * 2);
      context.fill();
    } else if (enemy.kind === KIND_SPLITTER) {
      context.fillStyle = PALETTE.splitter;
      context.beginPath();
      context.moveTo(cx, enemy.y);
      context.lineTo(enemy.x + enemy.width, enemy.y + enemy.height);
      context.lineTo(enemy.x, enemy.y + enemy.height);
      context.closePath();
      context.fill();
      context.fillStyle = '#ffe1d6';
      context.beginPath();
      context.arc(cx, cy + 4, 4, 0, Math.PI * 2);
      context.fill();
    } else if (enemy.kind === KIND_MINI) {
      context.fillStyle = PALETTE.mini;
      context.beginPath();
      context.moveTo(cx, enemy.y);
      context.lineTo(enemy.x + enemy.width, cy);
      context.lineTo(cx, enemy.y + enemy.height);
      context.lineTo(enemy.x, cy);
      context.closePath();
      context.fill();
    } else if (enemy.kind === KIND_GUNNER) {
      context.fillStyle = PALETTE.gunner;
      context.beginPath();
      for (let point = 0; point < 8; point += 1) {
        const angle = (point / 8) * Math.PI * 2 + enemy.spin * 0.2;
        const px = cx + Math.cos(angle) * half;
        const py = cy + Math.sin(angle) * half;
        if (point === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.fillStyle = '#2a0a12';
      context.beginPath();
      context.arc(cx, cy, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.orb;
      context.beginPath();
      context.arc(cx, cy, 4, 0, Math.PI * 2);
      context.fill();
    } else if (enemy.kind === KIND_METEOR) {
      context.save();
      context.translate(cx, cy);
      context.rotate(enemy.spin);
      context.fillStyle = PALETTE.meteor;
      context.beginPath();
      context.moveTo(0, -half);
      context.lineTo(half * 0.7, -half * 0.3);
      context.lineTo(half, half * 0.5);
      context.lineTo(0, half);
      context.lineTo(-half, half * 0.4);
      context.lineTo(-half * 0.6, -half * 0.5);
      context.closePath();
      context.fill();
      context.fillStyle = '#fff3d6';
      context.beginPath();
      context.arc(0, 0, 5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawField(state, screen) {
    drawBackground(state);
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      context.save();
      context.translate(bullet.x + bullet.width / 2, bullet.y + bullet.height / 2);
      context.rotate(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2);
      context.fillStyle = PALETTE.bullet;
      context.fillRect(-3, -9, 6, 18);
      context.fillStyle = '#ffffff';
      context.fillRect(-1, -9, 2, 18);
      context.restore();
    }
    for (const enemy of state.enemies) {
      if (enemy.active) drawEnemy(enemy);
    }
    for (const orb of state.orbs) {
      if (!orb.active) continue;
      context.fillStyle = PALETTE.orb;
      context.beginPath();
      context.arc(orb.x + orb.width / 2, orb.y + orb.height / 2, orb.width / 2, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(orb.x + orb.width / 2, orb.y + orb.height / 2, 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const shard of state.shards) {
      if (!shard.active) continue;
      const blink = shard.life < 1.5 ? (Math.floor(shard.life * 8) % 2 === 0 ? 1 : 0.25) : 1;
      context.globalAlpha = blink;
      const cx = shard.x + shard.width / 2;
      const cy = shard.y + shard.height / 2;
      context.fillStyle = PALETTE.starShard;
      context.beginPath();
      context.moveTo(cx, shard.y);
      context.lineTo(cx + 4, cy - 4);
      context.lineTo(shard.x + shard.width, cy);
      context.lineTo(cx + 4, cy + 4);
      context.lineTo(cx, shard.y + shard.height);
      context.lineTo(cx - 4, cy + 4);
      context.lineTo(shard.x, cy);
      context.lineTo(cx - 4, cy - 4);
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
    }
    for (const powerup of state.powerups) {
      if (!powerup.active) continue;
      const color = powerup.kind === 'rapid' ? PALETTE.powerRapid
        : powerup.kind === 'spread' ? PALETTE.powerSpread
        : powerup.kind === 'shield' ? PALETTE.powerShield : PALETTE.powerBomb;
      const cx = powerup.x + powerup.width / 2;
      const cy = powerup.y + powerup.height / 2;
      context.fillStyle = '#0b0e22';
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(cx, cy, 13, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      text(powerup.kind === 'rapid' ? 'R' : powerup.kind === 'spread' ? 'S' : powerup.kind === 'shield' ? 'H' : 'B', cx, cy + 6, 15, color, 'center');
    }
    for (const particle of state.particles) {
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    context.globalAlpha = 1;

    const player = state.player;
    if (screen !== SCREEN_TITLE) {
      // Blink while invulnerable after a hit: hidden on every other tenth of a second.
      if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) drawShip(player);
      if (player.shield) {
        context.strokeStyle = PALETTE.powerShield;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(player.x + player.width / 2, player.y + player.height / 2, 34, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(waveLabel(state.wave), 24, 18, 26, PALETTE.text, 'left');
    text(scoreLabel(state.score), FIELD.width / 2, 18, 28, PALETTE.text, 'center');
    if (state.comboMult > 1) {
      text(comboLabel(`COMBO x${state.comboMult}`), FIELD.width / 2, 50, 18, PALETTE.gold, 'center');
    }
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LIVES', firstLife - 12, 18, 22, PALETTE.muted, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      if (life < state.lives) {
        context.fillStyle = PALETTE.ship;
        context.beginPath();
        context.moveTo(x + LIFE_SIZE / 2, 24);
        context.lineTo(x + LIFE_SIZE, 24 + LIFE_SIZE);
        context.lineTo(x, 24 + LIFE_SIZE);
        context.closePath();
        context.fill();
      } else {
        context.strokeStyle = PALETTE.panelEdge;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x + LIFE_SIZE / 2, 24);
        context.lineTo(x + LIFE_SIZE, 24 + LIFE_SIZE);
        context.lineTo(x, 24 + LIFE_SIZE);
        context.closePath();
        context.stroke();
      }
    }
    text(bombsLabel(state.bombs), FIELD.width - 24, 56, 18, PALETTE.muted, 'right');
    if (state.waveState === 'rest') {
      text(`WAVE ${state.wave + 1} INCOMING`, FIELD.width / 2, 96, 26, PALETTE.gold, 'center');
    }
    const power = [];
    if (state.player.rapidTimer > 0) power.push(`RAPID ${Math.ceil(state.player.rapidTimer)}s`);
    if (state.player.spreadTimer > 0) power.push(`SPREAD ${Math.ceil(state.player.spreadTimer)}s`);
    if (power.length > 0) text(power.join('   '), 24, 56, 18, PALETTE.gold, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Blast the void swarm. Catch the falling star shards.',
    'Chains raise your multiplier. A hit breaks the chain.',
    'X drops a bomb. P pauses. Hold Space to fire.',
    'Move with arrows or WASD, or steer with the mouse.',
    '',
  ];
  const PAUSED_LINES = ['The swarm will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state, screen);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('STARFORGE', TITLE_LINES, 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (state.flash > 0) {
      context.globalAlpha = Math.min(0.5, state.flash);
      context.fillStyle = '#ff5c7a';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.globalAlpha = 1;
    }
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `WAVES CLEARED ${Math.max(0, state.wave - 1)}`;
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to forge again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, fieldFromScreen };
}
